import { createRequire } from 'node:module';

interface QrModel {
  addData(text: string): void;
  make(): void;
  getModuleCount(): number;
  isDark(row: number, col: number): boolean;
}

const require = createRequire(import.meta.url);

/**
 * WhatsApp login QR as an SVG string, so the back-office can show it. Uses the QR encoder that
 * ships inside `qrcode-terminal` (already a dependency for the terminal QR). Returns null if it
 * can't be loaded.
 */
export function qrSvg(text: string, cell = 6, margin = 4): string | null {
  try {
    const QRCode = require('qrcode-terminal/vendor/QRCode') as new (type: number, level: number) => QrModel;
    const level = require('qrcode-terminal/vendor/QRCode/QRErrorCorrectLevel') as { L: number };
    const qr = new QRCode(-1, level.L);
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    const size = (n + margin * 2) * cell;
    let path = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) path += `M${(c + margin) * cell} ${(r + margin) * cell}h${cell}v${cell}h-${cell}z`;
      }
    }
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" shape-rendering="crispEdges">` +
      `<rect width="100%" height="100%" fill="#fff"/><path d="${path}" fill="#000"/></svg>`
    );
  } catch {
    return null;
  }
}
