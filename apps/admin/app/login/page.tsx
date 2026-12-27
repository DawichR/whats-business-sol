import { redirect } from 'next/navigation';
import { adminPassword, isSignedIn } from '../../lib/auth.ts';
import { Hero } from './hero.tsx';
import { LoginForm } from './login-form.tsx';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  if (await isSignedIn()) redirect('/');
  const business = process.env.BUSINESS_NAME || 'Back-office';
  return (
    <main className="login">
      <section className="login-side">
        <span className="brand">{business}</span>
        <div>
          <h1>Panel de atención</h1>
          <p>Conversaciones de WhatsApp, casos, pólizas y recordatorios en un solo lugar.</p>
        </div>
        <LoginForm configured={Boolean(adminPassword())} />
      </section>
      <section className="login-stage" aria-hidden="true">
        <Hero />
        <p className="caption">Arrastre para girar · Su tranquilidad, protegida 24/7</p>
      </section>
    </main>
  );
}
