import { useMemo } from 'react';
import { buildQrMatrix, qrPathData } from '../engine/qr';

/**
 * Client-side QR code (v3.2) — inline SVG from the bundled matrix builder,
 * always on a white card so it scans in dark mode too.
 */

interface QrCodeProps {
  value: string;
  /** Rendered size in CSS pixels. */
  size?: number;
  /** Quiet zone in modules (QR spec recommends 4). */
  margin?: number;
  label?: string;
  testId?: string;
}

export function QrCode({ value, size = 148, margin = 4, label, testId }: QrCodeProps) {
  const matrix = useMemo(() => buildQrMatrix(value), [value]);
  const path = useMemo(() => qrPathData(matrix), [matrix]);
  const extent = matrix.count + margin * 2;

  return (
    <svg
      className="qr-svg"
      role="img"
      aria-label={label ?? 'QR code'}
      data-testid={testId ?? 'qr-code'}
      width={size}
      height={size}
      viewBox={`${-margin} ${-margin} ${extent} ${extent}`}
      shapeRendering="crispEdges"
      focusable="false"
    >
      <rect x={-margin} y={-margin} width={extent} height={extent} fill="#ffffff" />
      <path d={path} fill="#000000" />
    </svg>
  );
}
