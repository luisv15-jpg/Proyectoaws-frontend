// Adaptador de axios para el modo demo: responde las mismas rutas que Proyectoaws-backend
// usando los datos de ejemplo guardados en localStorage. No hace ninguna llamada de red.
import { AxiosError, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import type { Order } from '@/types';
import { DB_VERSION, seedDB, withShipping, type DemoDB, type DemoOrder, type DemoProduct, type DemoUser } from './data';
import { DEMO_ADMIN_EMAIL } from './config';

const STORAGE_KEY = 'velvet-demo-db';
let cache: DemoDB | null = null;

function load(): DemoDB {
  if (cache) return cache;
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as DemoDB | null;
    if (saved?.version === DB_VERSION) return (cache = saved);
  } catch { /* datos dañados: se vuelven a generar */ }
  cache = seedDB();
  save();
  return cache;
}

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cache)); } catch { /* sin espacio: queda en memoria */ }
}

/** Borra los cambios hechos en la demo y vuelve a los datos de ejemplo. */
export function resetDemo() {
  cache = null;
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
}

class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const nextId = (db: DemoDB, prefix: string) => `${prefix}-${Date.now().toString(36)}-${db.seq++}`;
const effectivePrice = (p: DemoProduct) => p.precio_oferta ?? p.precio;
const publicUser = (user: DemoUser): Omit<DemoUser, 'deletedAt'> => {
  const { deletedAt, ...rest } = user;
  void deletedAt;
  return rest;
};
const nombreDesdeCorreo = (email: string) =>
  email.split('@')[0].split(/[._-]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') || 'Cliente';

function currentUser(db: DemoDB, config: InternalAxiosRequestConfig): DemoUser | null {
  const header = String(config.headers?.Authorization ?? config.headers?.get?.('Authorization') ?? '');
  const id = header.replace(/^Bearer demo\./, '');
  if (!header || id === header) return null;
  return db.users.find((u) => u.id === id && !u.deletedAt) ?? null;
}

function requireUser(db: DemoDB, config: InternalAxiosRequestConfig) {
  const user = currentUser(db, config);
  if (!user) throw new HttpError(401, 'No autorizado');
  return user;
}

function requireAdmin(db: DemoDB, config: InternalAxiosRequestConfig) {
  const user = requireUser(db, config);
  if (user.role !== 'admin') throw new HttpError(403, 'Solo para administradores');
  return user;
}

function tokens(user: DemoUser) {
  return { accessToken: `demo.${user.id}`, refreshToken: `demo.${user.id}` };
}

function cartItems(db: DemoDB, userId: string) {
  return (db.carts[userId] ?? []).flatMap((row) => {
    const product = db.products.find((p) => p.id === row.productId && !p.deletedAt);
    if (!product) return [];
    const precio = effectivePrice(product);
    return [{ ...row, product, precio_unitario: precio, item_total: +(precio * row.cantidad).toFixed(2) }];
  });
}

function withUser(db: DemoDB, o: DemoOrder) {
  const u = db.users.find((x) => x.id === o.userId);
  return { ...o, user: u ? { id: u.id, nombre: u.nombre, email: u.email } : null };
}

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

// El cuerpo llega tal cual lo manda cada página, igual que en el backend real.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Body = any;
type Handler = (ctx: { db: DemoDB; config: InternalAxiosRequestConfig; params: Record<string, string>; q: URLSearchParams; body: Body }) => unknown;
const routes: [string, RegExp, Handler][] = [];
const on = (method: string, path: string, handler: Handler) => {
  const pattern = new RegExp('^' + path.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$');
  routes.push([method, pattern, handler]);
};

// ---------- Autenticación ----------
on('post', '/auth/login', ({ db, body }) => {
  const email = String(body?.email ?? '').trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Ingresa un correo válido');
  let user = db.users.find((u) => u.email === email);
  if (user?.deletedAt) throw new HttpError(401, 'Esta cuenta fue eliminada');
  if (!user) {
    // En la demo cualquier correo entra como cliente nuevo.
    user = { id: nextId(db, 'u'), nombre: nombreDesdeCorreo(email), email, role: 'user', createdAt: new Date().toISOString(), deletedAt: null };
    db.users.push(user);
  }
  return { ...tokens(user), user: publicUser(user) };
});
on('post', '/auth/register', ({ db, body }) => {
  const email = String(body?.email ?? '').trim().toLowerCase();
  if (db.users.some((u) => u.email === email)) throw new HttpError(409, 'Ese correo ya está registrado');
  db.users.push({
    id: nextId(db, 'u'), nombre: body?.nombre || nombreDesdeCorreo(email), email, role: 'user',
    telefono: body?.telefono, dni: body?.dni, direccion: body?.direccion,
    createdAt: new Date().toISOString(), deletedAt: null,
  });
  return { message: 'Cuenta creada. Ya puedes iniciar sesión.' };
});
on('post', '/auth/refresh', ({ db, body }) => {
  const id = String(body?.refresh_token ?? '').replace(/^demo\./, '');
  const user = db.users.find((u) => u.id === id && !u.deletedAt);
  if (!user) throw new HttpError(401, 'Sesión vencida');
  return { accessToken: tokens(user).accessToken };
});
on('post', '/auth/logout', () => ({ message: 'Sesión cerrada' }));
on('post', '/auth/forgot-password', () => ({ message: 'En la demo no se envían correos.' }));
on('post', '/auth/reset-password', () => ({ message: 'Contraseña actualizada (demo).' }));
on('post', '/auth/change-password', ({ db, config }) => { requireUser(db, config); return { message: 'Contraseña actualizada (demo).' }; });

// ---------- Productos ----------
on('get', '/products', ({ db, q }) => {
  let list = db.products.filter((p) => !p.deletedAt && p.activo);
  const search = q.get('search')?.toLowerCase();
  if (search) list = list.filter((p) => `${p.nombre} ${p.descripcion} ${p.categoria}`.toLowerCase().includes(search));
  if (q.get('categoria')) list = list.filter((p) => p.categoria === q.get('categoria'));
  if (q.get('talla')) list = list.filter((p) => p.tallas.includes(q.get('talla')!));
  if (q.get('color')) list = list.filter((p) => p.colores.includes(q.get('color')!));
  if (q.get('precioMin')) list = list.filter((p) => effectivePrice(p) >= Number(q.get('precioMin')));
  if (q.get('precioMax')) list = list.filter((p) => effectivePrice(p) <= Number(q.get('precioMax')));
  const sortBy = q.get('sortBy') ?? 'createdAt';
  const dir = q.get('sortOrder') === 'ASC' ? 1 : -1;
  const key = (p: DemoProduct) => (sortBy === 'precio' ? effectivePrice(p) : sortBy === 'vendidos' ? p.vendidos : sortBy === 'nombre' ? p.nombre : String(p.createdAt));
  list = [...list].sort((a, b) => (key(a) > key(b) ? dir : key(a) < key(b) ? -dir : 0));
  const page = Number(q.get('page') ?? 1), limit = Number(q.get('limit') ?? 12);
  return { products: list.slice((page - 1) * limit, page * limit), total: list.length, page, limit };
});
on('get', '/products/categories', ({ db }) => [...new Set(db.products.filter((p) => !p.deletedAt && p.activo).map((p) => p.categoria))]);
on('get', '/products/admin/all', ({ db, config }) => {
  requireAdmin(db, config);
  const products = db.products.filter((p) => !p.deletedAt);
  return { products, total: products.length };
});
on('get', '/products/admin/deleted', ({ db, config }) => { requireAdmin(db, config); return db.products.filter((p) => p.deletedAt); });
on('get', '/products/:id', ({ db, params }) => {
  const p = db.products.find((x) => x.id === params.id && !x.deletedAt);
  if (!p) throw new HttpError(404, 'Producto no encontrado');
  return p;
});
const productFields = (body: Body) => ({
  ...(body.nombre !== undefined && { nombre: String(body.nombre) }),
  ...(body.descripcion !== undefined && { descripcion: body.descripcion ?? '' }),
  ...(body.categoria !== undefined && { categoria: body.categoria }),
  ...(body.subcategoria !== undefined && { subcategoria: body.subcategoria ?? '' }),
  ...(body.precio !== undefined && { precio: Number(body.precio) }),
  ...(body.precio_oferta !== undefined && { precio_oferta: body.precio_oferta === null ? null : Number(body.precio_oferta) }),
  ...(body.stock !== undefined && { stock: Number(body.stock) }),
  ...(body.tallas !== undefined && { tallas: body.tallas }),
  ...(body.colores !== undefined && { colores: body.colores }),
  ...(body.activo !== undefined && { activo: Boolean(body.activo) }),
  ...(body.imagen_principal !== undefined && { imagen_principal: body.imagen_principal ?? '' }),
  ...(body.imagenes !== undefined && { imagenes: body.imagenes ?? [] }),
});
on('post', '/products', ({ db, config, body }) => {
  requireAdmin(db, config);
  // Los productos nuevos usan IDs reservados, que ya tienen página en la exportación estática.
  const id = Array.from({ length: 20 }, (_, i) => `nuevo-${i + 1}`).find((x) => !db.products.some((p) => p.id === x));
  if (!id) throw new HttpError(400, 'La demo admite hasta 20 productos nuevos. Usa «Reiniciar demo» para empezar de nuevo.');
  const product: DemoProduct = {
    id, nombre: '', descripcion: '', categoria: 'polos', subcategoria: '', precio: 0, precio_oferta: null,
    imagen_principal: '', imagenes: [], tallas: [], colores: [], stock: 0, vendidos: 0, activo: true,
    createdAt: new Date().toISOString(), deletedAt: null, ...productFields(body),
  };
  db.products.push(product);
  return product;
});
on('put', '/products/:id', ({ db, config, params, body }) => {
  requireAdmin(db, config);
  const p = db.products.find((x) => x.id === params.id);
  if (!p) throw new HttpError(404, 'Producto no encontrado');
  Object.assign(p, productFields(body));
  return p;
});
on('patch', '/products/:id/soft-delete', ({ db, config, params }) => {
  requireAdmin(db, config);
  const p = db.products.find((x) => x.id === params.id);
  if (p) p.deletedAt = new Date().toISOString();
  return { message: 'Producto enviado a la papelera' };
});
on('patch', '/products/:id/restore', ({ db, config, params }) => {
  requireAdmin(db, config);
  const p = db.products.find((x) => x.id === params.id);
  if (p) p.deletedAt = null;
  return { message: 'Producto restaurado' };
});

// ---------- Recomendaciones (Amazon Personalize en producción) ----------
on('get', '/ai/recommendations', ({ db, q }) =>
  db.products.filter((p) => !p.deletedAt && p.activo).sort((a, b) => b.vendidos - a.vendidos).slice(0, Number(q.get('limit') ?? 6)));

// ---------- Carrito ----------
on('get', '/cart', ({ db, config }) => {
  const user = currentUser(db, config);
  const items = user ? cartItems(db, user.id) : [];
  return { items, total: +items.reduce((s, it) => s + it.item_total, 0).toFixed(2) };
});
on('post', '/cart', ({ db, config, body }) => {
  const user = requireUser(db, config);
  const rows = (db.carts[user.id] ??= []);
  const same = rows.find((r) => r.productId === body.productId && r.talla === body.talla && r.color === body.color);
  if (same) same.cantidad += Number(body.cantidad ?? 1);
  else rows.push({ id: nextId(db, 'c'), productId: body.productId, talla: body.talla, color: body.color, cantidad: Number(body.cantidad ?? 1) });
  return { message: 'Agregado al carrito' };
});
on('put', '/cart', ({ db, config, body }) => {
  const user = requireUser(db, config);
  const row = db.carts[user.id]?.find((r) => r.id === body.cartItemId);
  if (row) row.cantidad = Math.max(1, Number(body.cantidad));
  return { message: 'Carrito actualizado' };
});
on('delete', '/cart/:id', ({ db, config, params }) => {
  const user = requireUser(db, config);
  db.carts[user.id] = (db.carts[user.id] ?? []).filter((r) => r.id !== params.id);
  return { message: 'Producto quitado' };
});
on('delete', '/cart', ({ db, config }) => { const user = requireUser(db, config); db.carts[user.id] = []; return { message: 'Carrito vacío' }; });

// ---------- Pedidos ----------
on('post', '/orders', ({ db, config, body }) => {
  const user = requireUser(db, config);
  const items = (body.items ?? []).map((it: Body) => {
    const p = db.products.find((x) => x.id === it.productId);
    if (!p) throw new HttpError(400, 'Un producto ya no está disponible');
    const precio = effectivePrice(p);
    p.vendidos += it.cantidad;
    p.stock = Math.max(0, p.stock - it.cantidad);
    return { id: nextId(db, 'i'), productName: p.nombre, productImage: p.imagen_principal, talla: it.talla, color: it.color, cantidad: it.cantidad, precio_unitario: precio, subtotal: +(precio * it.cantidad).toFixed(2) };
  });
  if (!items.length) throw new HttpError(400, 'El carrito está vacío');
  const order: DemoOrder = {
    id: crypto.randomUUID(), userId: user.id, estado: 'pending', metodo_pago: body.metodo_pago,
    direccion_entrega: body.direccion_entrega, createdAt: new Date().toISOString(),
    total: withShipping(items.reduce((s: number, it: { subtotal: number }) => s + it.subtotal, 0)), items,
  };
  db.orders.unshift(order);
  return { order: withUser(db, order) };
});
on('get', '/orders/my-orders', ({ db, config, q }) => {
  const user = requireUser(db, config);
  const orders = db.orders.filter((o) => o.userId === user.id);
  return { orders: orders.slice(0, Number(q.get('limit') ?? 10)), total: orders.length };
});
on('get', '/orders', ({ db, config, q }) => {
  requireAdmin(db, config);
  const orders = db.orders.filter((o) => !q.get('estado') || o.estado === q.get('estado'));
  return { orders: orders.slice(0, Number(q.get('limit') ?? 50)).map((o) => withUser(db, o)), total: orders.length };
});
on('put', '/orders/:id/status', ({ db, config, params, body }) => {
  requireAdmin(db, config);
  const o = db.orders.find((x) => x.id === params.id);
  if (!o) throw new HttpError(404, 'Pedido no encontrado');
  o.estado = body.estado as Order['estado'];
  return withUser(db, o);
});

// ---------- Usuarios ----------
on('get', '/users/profile/me', ({ db, config }) => publicUser(requireUser(db, config)));
on('put', '/users/profile/me', ({ db, config, body }) => {
  const user = requireUser(db, config);
  const { nombre, telefono, direccion, dni, avatar, altura_cm, peso_kg } = body ?? {};
  Object.assign(user, Object.fromEntries(Object.entries({ nombre, telefono, direccion, dni, avatar, altura_cm, peso_kg }).filter(([, v]) => v !== undefined)));
  return publicUser(user);
});
on('patch', '/users/profile/soft-delete', ({ db, config }) => {
  const user = requireUser(db, config);
  if (user.email === DEMO_ADMIN_EMAIL) throw new HttpError(400, 'La cuenta de administrador de la demo no se puede eliminar');
  user.deletedAt = new Date().toISOString();
  return { message: 'Cuenta eliminada' };
});
on('get', '/users', ({ db, config }) => { requireAdmin(db, config); return db.users.filter((u) => !u.deletedAt).map(publicUser); });
on('get', '/users/deleted', ({ db, config }) => { requireAdmin(db, config); return db.users.filter((u) => u.deletedAt); });
const findUser = (db: DemoDB, id: string) => {
  const u = db.users.find((x) => x.id === id);
  if (!u) throw new HttpError(404, 'Usuario no encontrado');
  return u;
};
const protectAdmin = (u: DemoUser) => {
  if (u.email === DEMO_ADMIN_EMAIL) throw new HttpError(400, 'La cuenta de administrador de la demo no se puede modificar');
};
on('patch', '/users/:id/soft-delete', ({ db, config, params }) => { requireAdmin(db, config); const u = findUser(db, params.id); protectAdmin(u); u.deletedAt = new Date().toISOString(); return { message: 'Usuario enviado a la papelera' }; });
on('patch', '/users/:id/restore', ({ db, config, params }) => { requireAdmin(db, config); findUser(db, params.id).deletedAt = null; return { message: 'Usuario restaurado' }; });
on('delete', '/users/:id', ({ db, config, params }) => { requireAdmin(db, config); const u = findUser(db, params.id); protectAdmin(u); db.users = db.users.filter((x) => x.id !== u.id); return { message: 'Usuario eliminado' }; });
on('put', '/users/:id/role', ({ db, config, params, body }) => { requireAdmin(db, config); const u = findUser(db, params.id); protectAdmin(u); u.role = body.role === 'admin' ? 'admin' : 'user'; return publicUser(u); });
on('put', '/users/:id', ({ db, config, params, body }) => {
  requireAdmin(db, config);
  const u = findUser(db, params.id);
  const { nombre, email, telefono, direccion, dni } = body ?? {};
  Object.assign(u, Object.fromEntries(Object.entries({ nombre, email: u.email === DEMO_ADMIN_EMAIL ? undefined : email, telefono, direccion, dni }).filter(([, v]) => v !== undefined)));
  return publicUser(u);
});

// ---------- Dashboard ----------
const validOrders = (db: DemoDB) => db.orders.filter((o) => o.estado !== 'cancelled');
on('get', '/dashboard/overview', ({ db, config }) => {
  requireAdmin(db, config);
  return {
    stats: {
      total_users: db.users.filter((u) => !u.deletedAt).length,
      total_products: db.products.filter((p) => !p.deletedAt).length,
      total_orders: db.orders.length,
      total_sales: +validOrders(db).reduce((s, o) => s + o.total, 0).toFixed(2),
      pending_orders: db.orders.filter((o) => o.estado === 'pending').length,
      processing_orders: db.orders.filter((o) => o.estado === 'processing').length,
    },
  };
});
on('get', '/dashboard/sales-by-month', ({ db, config }) => {
  requireAdmin(db, config);
  const now = new Date();
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    const orders = validOrders(db).filter((o) => { const t = new Date(o.createdAt); return t.getFullYear() === d.getFullYear() && t.getMonth() === d.getMonth(); });
    return { month: `${MESES[d.getMonth()]} ${d.getFullYear()}`, total: +orders.reduce((s, o) => s + o.total, 0).toFixed(2), count: orders.length };
  });
});
on('get', '/dashboard/top-products', ({ db, config, q }) => {
  requireAdmin(db, config);
  return db.products.filter((p) => !p.deletedAt).sort((a, b) => b.vendidos - a.vendidos).slice(0, Number(q.get('limit') ?? 5))
    .map((p) => ({ id: p.id, nombre: p.nombre, vendidos: p.vendidos, stock: p.stock, precio: effectivePrice(p).toFixed(2) }));
});
on('get', '/dashboard/recent-orders', ({ db, config, q }) => {
  requireAdmin(db, config);
  return db.orders.slice(0, Number(q.get('limit') ?? 10)).map((o) => ({ ...withUser(db, o), total: o.total.toFixed(2) }));
});
on('get', '/dashboard/recent-users', ({ db, config, q }) => {
  requireAdmin(db, config);
  return db.users.filter((u) => !u.deletedAt).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, Number(q.get('limit') ?? 5)).map(publicUser);
});
on('get', '/dashboard/category-distribution', ({ db, config }) => {
  requireAdmin(db, config);
  const cats = [...new Set(db.products.filter((p) => !p.deletedAt).map((p) => p.categoria))];
  return cats.map((categoria) => {
    const ids = new Set(db.products.filter((p) => p.categoria === categoria).map((p) => p.nombre));
    const sales = validOrders(db).flatMap((o) => o.items).filter((it) => ids.has(it.productName)).reduce((s, it) => s + it.subtotal, 0);
    return { categoria, count: db.products.filter((p) => p.categoria === categoria && !p.deletedAt).length, sales: +sales.toFixed(2) };
  });
});
on('get', '/dashboard/order-status-distribution', ({ db, config }) => {
  requireAdmin(db, config);
  const estados: Order['estado'][] = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
  return estados.map((estado) => {
    const orders = db.orders.filter((o) => o.estado === estado);
    return { estado, count: orders.length, total: orders.reduce((s, o) => s + o.total, 0).toFixed(2) };
  }).filter((x) => x.count > 0);
});
on('get', '/dashboard/daily-sales', ({ db, config, q }) => {
  requireAdmin(db, config);
  const days = Number(q.get('days') ?? 7);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Array.from({ length: days }, (_, i) => {
    const start = new Date(today); start.setDate(today.getDate() - (days - 1 - i));
    const end = new Date(start); end.setDate(start.getDate() + 1);
    const orders = validOrders(db).filter((o) => { const t = new Date(o.createdAt); return t >= start && t < end; });
    const date = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}T12:00:00`;
    return { date, total: +orders.reduce((s, o) => s + o.total, 0).toFixed(2), count: orders.length };
  });
});

// ---------- Adaptador ----------
export const demoAdapter: AxiosAdapter = async (config) => {
  await new Promise((r) => setTimeout(r, 120 + Math.random() * 180)); // latencia realista para ver los estados de carga
  const method = (config.method ?? 'get').toLowerCase();
  const url = new URL((config.url ?? '').replace(/^\/?/, '/'), 'http://demo.local');
  const q = url.searchParams;
  for (const [k, v] of Object.entries(config.params ?? {})) if (v !== undefined && v !== null) q.set(k, String(v));
  const path = url.pathname.replace(/^\/api(?=\/)/, '').replace(/\/+$/, '') || '/';
  let body: Body = config.data;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { /* se deja como texto */ } }

  const respond = (status: number, data: unknown): AxiosResponse => ({ data, status, statusText: String(status), headers: {}, config, request: {} });
  const db = load();
  for (const [m, pattern, handler] of routes) {
    const match = m === method ? pattern.exec(path) : null;
    if (!match) continue;
    try {
      const data = handler({ db, config, params: { ...match.groups }, q, body: body ?? {} });
      if (method !== 'get') save();
      return respond(method === 'post' ? 201 : 200, data);
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      const message = e instanceof Error ? e.message : 'Error en la demo';
      throw new AxiosError(message, `ERR_${status}`, config, {}, respond(status, { statusCode: status, message }));
    }
  }
  throw new AxiosError(`La demo no implementa ${method.toUpperCase()} ${path}`, 'ERR_404', config, {}, respond(404, { statusCode: 404, message: 'No disponible en la demo' }));
};
