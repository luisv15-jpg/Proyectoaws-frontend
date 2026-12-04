import ProductDetail from './ProductDetail';
import { DEMO_PRODUCT_IDS } from '@/lib/demo/data';

// En el modo demo (exportación estática) se genera una página por cada producto de ejemplo.
// Con backend, la lista queda vacía y las páginas se generan al pedirlas.
export function generateStaticParams() {
  return process.env.NEXT_PUBLIC_DEMO === '1' ? DEMO_PRODUCT_IDS.map((id) => ({ id })) : [];
}

export default function ProductPage() {
  return <ProductDetail />;
}
