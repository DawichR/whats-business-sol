'use client';

import dynamic from 'next/dynamic';

// WebGL only runs in the browser.
const ShieldScene = dynamic(() => import('./shield-scene.tsx'), { ssr: false });

export function Hero() {
  return <ShieldScene />;
}
