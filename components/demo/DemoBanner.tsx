'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import toast from 'react-hot-toast';
import { isAxiosError } from 'axios';
import api from '@/lib/api';
import { resetDemo } from '@/lib/demo/adapter';
import { BASE_PATH, DEMO_ADMIN_EMAIL, DEMO_CLIENT_EMAIL } from '@/lib/demo/config';
import styles from './DemoBanner.module.css';

/** Franja visible solo en el modo demo: explica qué es y permite entrar con un clic. */
export default function DemoBanner() {
  const [busy, setBusy] = useState(false);
  const isAdmin = usePathname()?.startsWith('/admin');

  const enter = async (email: string, destino: string) => {
    setBusy(true);
    try {
      const { data } = await api.post('/auth/login', { email, password: 'demo' });
      localStorage.setItem('accessToken', data.accessToken);
      localStorage.setItem('refreshToken', data.refreshToken);
      window.location.assign(`${BASE_PATH}${destino}`);
    } catch (error) {
      const message = isAxiosError(error) ? error.response?.data?.message : undefined;
      toast.error(message || 'No se pudo entrar. Prueba con «Reiniciar demo».');
      setBusy(false);
    }
  };

  const reset = () => {
    resetDemo();
    window.location.assign(`${BASE_PATH}/`);
  };

  return (
    <div className={`${styles.banner} ${isAdmin ? styles.admin : ''}`} role="note">
      <p className={styles.text}>
        <strong>Demo sin backend.</strong> Los productos y pedidos son de ejemplo y tus cambios se guardan solo en este navegador.
      </p>
      <div className={styles.actions}>
        <button type="button" disabled={busy} onClick={() => enter(DEMO_CLIENT_EMAIL, '/products/')}>Entrar como cliente</button>
        <button type="button" disabled={busy} onClick={() => enter(DEMO_ADMIN_EMAIL, '/admin/dashboard/')}>Entrar como admin</button>
        <button type="button" disabled={busy} onClick={reset} className={styles.ghost}>Reiniciar demo</button>
      </div>
    </div>
  );
}
