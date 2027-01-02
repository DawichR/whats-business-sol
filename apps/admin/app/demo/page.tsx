import type { Metadata } from 'next';
import { botConfigured } from '../../lib/bot-api.ts';
import { simulatorOn } from '../../lib/simulator.ts';
import { Simulator } from './simulator.tsx';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: `${process.env.BUSINESS_NAME || 'WhatsApp'} · Simulador`,
  robots: { index: false, follow: false },
};

export default function DemoPage() {
  const business = process.env.BUSINESS_NAME || 'Asistente';
  if (!simulatorOn() || !botConfigured()) {
    return (
      <main className="sim-page">
        <p className="msg error">El simulador no está disponible (falta BOT_URL / BOT_API_TOKEN o está desactivado).</p>
      </main>
    );
  }
  return (
    <main className="sim-page">
      <Simulator business={business} />
    </main>
  );
}
