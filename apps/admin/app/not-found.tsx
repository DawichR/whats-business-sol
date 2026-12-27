import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="main">
      <h1>No encontrado</h1>
      <p>
        <Link href="/">Volver al inicio</Link>
      </p>
    </main>
  );
}
