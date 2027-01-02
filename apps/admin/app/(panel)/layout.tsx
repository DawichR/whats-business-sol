import Link from 'next/link';
import type { ReactNode } from 'react';
import { requireAdmin } from '../../lib/auth.ts';
import { logout } from '../actions.ts';

export const dynamic = 'force-dynamic';

const LINKS = [
  { href: '/', label: 'Inicio' },
  { href: '/conversations', label: 'Conversaciones' },
  { href: '/cases', label: 'Casos' },
  { href: '/policies', label: 'Pólizas' },
  { href: '/logs', label: 'Registros' },
  { href: '/whatsapp', label: 'WhatsApp' },
];

export default async function PanelLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return (
    <div className="shell">
      <nav className="nav">
        <span className="brand">{process.env.BUSINESS_NAME || 'Back-office'}</span>
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href}>
            {l.label}
          </Link>
        ))}
        <a href="/demo" target="_blank" rel="noreferrer">
          Simulador ↗
        </a>
        <span className="spacer" />
        <form action={logout}>
          <button type="submit" className="ghost small">
            Salir
          </button>
        </form>
      </nav>
      <main className="main">{children}</main>
    </div>
  );
}
