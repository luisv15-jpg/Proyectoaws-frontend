// Modo demo: la tienda funciona sin backend, con datos de ejemplo guardados en el navegador.
// Se activa al compilar con NEXT_PUBLIC_DEMO=1 (ver "Demo sin backend" en el README).
export const IS_DEMO = process.env.NEXT_PUBLIC_DEMO === '1';

// Subruta donde se publica la demo (por ejemplo /demos/velvet). Vacía si se sirve en la raíz.
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

/** Ruta a un archivo de /public teniendo en cuenta la subruta. */
export const asset = (path: string) => `${BASE_PATH}${path}`;

export const DEMO_ADMIN_EMAIL = 'admin@velvet.pe';
export const DEMO_CLIENT_EMAIL = 'cliente@velvet.pe';
