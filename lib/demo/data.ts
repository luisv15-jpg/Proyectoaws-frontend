// Datos de ejemplo para el modo demo. Sin acceso a window: también se usa al compilar.
import type { Order, Product, User } from '@/types';
import { asset, DEMO_ADMIN_EMAIL, DEMO_CLIENT_EMAIL } from './config';

export type DemoUser = User & { createdAt: string; deletedAt: string | null };
export type DemoProduct = Product & { deletedAt: string | null };
export type DemoOrder = Order & { userId: string };
export interface DemoCartRow { id: string; productId: string; talla: string; color: string; cantidad: number }

export interface DemoDB {
  version: number;
  products: DemoProduct[];
  users: DemoUser[];
  orders: DemoOrder[];
  carts: Record<string, DemoCartRow[]>;
  seq: number;
}

export const DB_VERSION = 1;

/** Total con envío, igual que en el checkout: S/ 15, gratis desde S/ 200. */
export const withShipping = (subtotal: number) => +(subtotal + (subtotal > 200 ? 0 : 15)).toFixed(2);

type Semilla = {
  id: string; nombre: string; foto: string; categoria: string; subcategoria: string;
  precio: number; oferta?: number; colores: string[]; tallas?: string[]; descripcion: string;
};

const PRODUCTOS: Semilla[] = [
  { id: 'vestido-scarlet', nombre: 'Vestido Scarlet de manga larga', foto: 'vestido-rojo-fiesta', categoria: 'vestidos', subcategoria: 'fiesta', precio: 189.9, oferta: 159.9, colores: ['Rojo'], descripcion: 'Vestido de fiesta en crepé con cuello alto, manga larga y caída drapeada. Ideal para cenas y eventos de noche.' },
  { id: 'vestido-azure', nombre: 'Vestido midi Azure con vuelos', foto: 'vestido-midi-celeste', categoria: 'vestidos', subcategoria: 'casual', precio: 149.9, colores: ['Azul'], descripcion: 'Vestido midi de hombros descubiertos con vuelos en el escote y en la falda. Tela ligera y fresca.' },
  { id: 'blusa-champagne', nombre: 'Blusa satinada Champagne', foto: 'blusa-satinada', categoria: 'blusas', subcategoria: 'satinadas', precio: 89.9, oferta: 69.9, colores: ['Beige'], descripcion: 'Blusa de satén con manga amplia y botones forrados. Combina con falda, pantalón de vestir o jean.' },
  { id: 'camisa-lino-mao', nombre: 'Camisa de lino cuello mao', foto: 'camisa-lino-blanca', categoria: 'camisas', subcategoria: 'lino', precio: 99.9, colores: ['Blanco'], descripcion: 'Camisa de manga corta en lino lavado con cuello mao. Fresca y fácil de combinar.' },
  { id: 'casaca-denim', nombre: 'Casaca denim clásica', foto: 'casaca-denim', categoria: 'casacas', subcategoria: 'denim', precio: 169.9, colores: ['Azul'], descripcion: 'Casaca de jean con lavado medio, bolsillos de parche y botones metálicos.' },
  { id: 'polera-noir', nombre: 'Polera oversize Noir', foto: 'polera-negra', categoria: 'poleras', subcategoria: 'oversize', precio: 119.9, colores: ['Negro'], descripcion: 'Polera de algodón perchado con corte oversize y estampado tono sobre tono.' },
  { id: 'polera-blush', nombre: 'Polera Blush con capucha', foto: 'polera-rosa', categoria: 'poleras', subcategoria: 'capucha', precio: 109.9, oferta: 89.9, colores: ['Rojo', 'Blanco'], descripcion: 'Polera con capucha y bolsillo canguro, en algodón suave por dentro.' },
  { id: 'polo-basico-blanco', nombre: 'Polo básico blanco', foto: 'polo-blanco', categoria: 'polos', subcategoria: 'básicos', precio: 39.9, colores: ['Blanco'], descripcion: 'Polo de algodón peinado, cuello redondo y corte regular. El básico de todos los días.' },
  { id: 'polo-basico-negro', nombre: 'Polo básico negro', foto: 'polo-negro', categoria: 'polos', subcategoria: 'básicos', precio: 39.9, colores: ['Negro'], descripcion: 'Polo de algodón peinado con pequeño estampado en el pecho.' },
  { id: 'polo-tejido-marino', nombre: 'Polo tejido azul marino', foto: 'polo-tejido-azul', categoria: 'polos', subcategoria: 'tejidos', precio: 79.9, colores: ['Azul'], descripcion: 'Polo de punto con cuello camisero y botones, en azul marino.' },
  { id: 'jean-recto', nombre: 'Jean recto clásico', foto: 'jean-clasico', categoria: 'pantalones', subcategoria: 'jeans', precio: 129.9, colores: ['Azul'], descripcion: 'Jean de corte recto y tiro medio, en denim con un toque de elasticidad.' },
  { id: 'jean-mom', nombre: 'Jean mom tiro alto', foto: 'jean-mom', categoria: 'pantalones', subcategoria: 'jeans', precio: 139.9, oferta: 119.9, colores: ['Azul'], descripcion: 'Jean mom de tiro alto con cinturón de tela y bota recta.' },
  { id: 'short-chino', nombre: 'Short chino beige', foto: 'short-lino-beige', categoria: 'pantalones', subcategoria: 'shorts', precio: 79.9, colores: ['Beige'], descripcion: 'Short chino con pinzas y bolsillos laterales, en algodón y lino.' },
  { id: 'set-gorro-chalina', nombre: 'Set gorro y chalina tejidos', foto: 'gorro-chalina', categoria: 'accesorios', subcategoria: 'tejidos', precio: 69.9, colores: ['Beige', 'Gris'], tallas: ['Única'], descripcion: 'Gorro y chalina de punto grueso para los días fríos.' },
  { id: 'duo-polos', nombre: 'Dúo de polos básicos', foto: 'duo-polos', categoria: 'polos', subcategoria: 'packs', precio: 69.9, colores: ['Negro', 'Verde'], descripcion: 'Dos polos de algodón de corte regular: uno negro y uno verde menta.' },
  { id: 'pack-polos', nombre: 'Pack x6 polos de colores', foto: 'pack-polos', categoria: 'polos', subcategoria: 'packs', precio: 179.9, oferta: 149.9, colores: ['Rojo', 'Negro', 'Blanco', 'Azul', 'Amarillo'], descripcion: 'Seis polos básicos de algodón en colores surtidos.' },
];

/** IDs con página propia en la exportación estática: los productos de ejemplo y huecos para los que cree el admin. */
export const DEMO_PRODUCT_IDS = [
  ...PRODUCTOS.map((p) => p.id),
  ...Array.from({ length: 20 }, (_, i) => `nuevo-${i + 1}`),
];

const CLIENTES = [
  ['Valeria Quispe', 'valeria.quispe'], ['Diego Ramírez', 'diego.ramirez'], ['Camila Torres', 'camila.torres'],
  ['Mateo Huamán', 'mateo.huaman'], ['Lucía Flores', 'lucia.flores'], ['Sebastián Rojas', 'sebastian.rojas'],
  ['Andrea Castillo', 'andrea.castillo'], ['Renzo Paredes', 'renzo.paredes'], ['Daniela Chávez', 'daniela.chavez'],
];

const DIRECCIONES = [
  'Av. Arequipa 1450, Lince, Lima', 'Jr. Junín 320, Miraflores, Lima', 'Av. Brasil 2100, Pueblo Libre, Lima',
  'Calle Los Pinos 145, Surco, Lima', 'Av. La Marina 980, San Miguel, Lima', 'Av. Larco 640, Miraflores, Lima',
];

/** Generador pseudoaleatorio con semilla: los mismos datos en cada navegador. */
function prng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function uuid(rand: () => number) {
  const hex = () => Math.floor(rand() * 16).toString(16);
  const part = (n: number) => Array.from({ length: n }, hex).join('');
  return `${part(8)}-${part(4)}-4${part(3)}-a${part(3)}-${part(12)}`;
}

export function seedDB(now = Date.now()): DemoDB {
  const rand = prng(20261127);
  const day = 86_400_000;
  const iso = (t: number) => new Date(t).toISOString();

  const products: DemoProduct[] = PRODUCTOS.map((p, i) => ({
    id: p.id,
    nombre: p.nombre,
    descripcion: p.descripcion,
    categoria: p.categoria,
    subcategoria: p.subcategoria,
    precio: p.precio,
    precio_oferta: p.oferta ?? null,
    imagen_principal: asset(`/demo/productos/${p.foto}.webp`),
    imagenes: [],
    tallas: p.tallas ?? ['S', 'M', 'L', 'XL'],
    colores: p.colores,
    stock: 8 + Math.floor(rand() * 40),
    vendidos: 0,
    activo: true,
    createdAt: iso(now - (60 - i * 3) * day),
    deletedAt: null,
  }));

  const users: DemoUser[] = [
    { id: 'u-admin', nombre: 'Administrador Velvet', email: DEMO_ADMIN_EMAIL, role: 'admin', telefono: '987 654 321', createdAt: iso(now - 200 * day), deletedAt: null },
    { id: 'u-cliente', nombre: 'Cliente de Prueba', email: DEMO_CLIENT_EMAIL, role: 'user', dni: '12345678', telefono: '912 345 678', direccion: DIRECCIONES[0], createdAt: iso(now - 120 * day), deletedAt: null },
    ...CLIENTES.map(([nombre, usuario], i) => ({
      id: `u-${i + 1}`, nombre, email: `${usuario}@example.com`, role: 'user' as const,
      createdAt: iso(now - (170 - i * 17) * day), deletedAt: i === 8 ? iso(now - 5 * day) : null,
    })),
  ];

  // Pedidos de los últimos seis meses, más frecuentes en las últimas semanas.
  const estados: Order['estado'][] = ['delivered', 'delivered', 'delivered', 'shipped', 'processing', 'pending', 'cancelled'];
  const metodos = ['yape', 'plin', 'tarjeta', 'transferencia'];
  const compradores = users.filter((u) => u.role === 'user' && !u.deletedAt);
  const orders: DemoOrder[] = [];
  for (let n = 0; n < 46; n++) {
    const diasAtras = n < 12 ? Math.floor(rand() * 7) : Math.floor(rand() * 175);
    const fecha = now - diasAtras * day - Math.floor(rand() * day);
    const buyer = compradores[Math.floor(rand() * compradores.length)];
    const items = Array.from({ length: 1 + Math.floor(rand() * 3) }, () => {
      const p = products[Math.floor(rand() * products.length)];
      const cantidad = 1 + Math.floor(rand() * 2);
      const precio = p.precio_oferta ?? p.precio;
      return {
        id: uuid(rand), productName: p.nombre, productImage: p.imagen_principal,
        talla: p.tallas[Math.floor(rand() * p.tallas.length)], color: p.colores[0],
        cantidad, precio_unitario: precio, subtotal: +(precio * cantidad).toFixed(2), productId: p.id,
      };
    });
    // Los pedidos recientes todavía no se entregan.
    const estado = diasAtras < 2 ? (rand() < 0.5 ? 'pending' : 'processing') : diasAtras < 5 ? estados[3 + Math.floor(rand() * 3)] : estados[Math.floor(rand() * estados.length)];
    if (estado !== 'cancelled') {
      for (const it of items) {
        const p = products.find((x) => x.id === it.productId)!;
        p.vendidos += it.cantidad;
      }
    }
    orders.push({
      id: uuid(rand), userId: buyer.id, estado, metodo_pago: metodos[Math.floor(rand() * metodos.length)],
      direccion_entrega: buyer.direccion ?? DIRECCIONES[Math.floor(rand() * DIRECCIONES.length)],
      createdAt: iso(fecha), total: withShipping(items.reduce((s, it) => s + it.subtotal, 0)),
      items: items.map((it) => {
        const { productId, ...rest } = it;
        void productId;
        return rest;
      }),
    });
  }
  orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  // Un producto ya en la papelera para mostrar la función de restaurar.
  products.push({
    id: 'gorra-velvet', nombre: 'Gorra bordada Velvet', descripcion: 'Gorra de drill con logo bordado.',
    categoria: 'accesorios', subcategoria: 'gorras', precio: 49.9, precio_oferta: null,
    imagen_principal: asset('/demo/productos/gorro-chalina.webp'), imagenes: [], tallas: ['Única'], colores: ['Negro'],
    stock: 0, vendidos: 3, activo: false, createdAt: iso(now - 90 * day), deletedAt: iso(now - 10 * day),
  });

  return { version: DB_VERSION, products, users, orders, carts: {}, seq: 1 };
}
