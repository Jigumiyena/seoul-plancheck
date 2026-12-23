import qrcode from 'qrcode-generator';

/**
 * Client-side QR matrix (v3.2).
 *
 * Built entirely in the browser from the bundled `qrcode-generator` library
 * (MIT, Kazuhiko Arase) — no CDN, no image API, no network request.
 */

export interface QrMatrix {
  count: number;
  /** Row-major booleans: true = dark module. */
  modules: boolean[][];
}

export function buildQrMatrix(text: string): QrMatrix {
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  const count = qr.getModuleCount();
  const modules: boolean[][] = [];
  for (let row = 0; row < count; row += 1) {
    const line: boolean[] = [];
    for (let col = 0; col < count; col += 1) {
      line.push(qr.isDark(row, col));
    }
    modules.push(line);
  }
  return { count, modules };
}

/** SVG path data for every dark module (1×1 squares) — one <path> instead of hundreds of <rect>. */
export function qrPathData({ count, modules }: QrMatrix): string {
  let d = '';
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (modules[row][col]) d += `M${col} ${row}h1v1h-1z`;
    }
  }
  return d;
}
