import React, { useId } from 'react';

/**
 * Sparkline — Container-responsive mini-trend visualizer.
 * Automatically adapts to 100% of parent container width and height.
 * Employs non-scaling vector strokes and internal boundary padding to prevent SVG overflow or clipping.
 */
export default function Sparkline({
  data = [],
  color = '#687747',
  height = 36,
  width,
  showDot = true,
  showArea = true,
  strokeWidth = 2,
  className = ''
}) {
  const gradientId = useId();

  if (!data || data.length < 2) return null;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min === 0 ? 1 : max - min;

  // Normalized internal coordinate space (100 x 36)
  const viewBoxWidth = 100;
  const viewBoxHeight = 36;
  const padX = 4;
  const padY = 4;
  const usableW = viewBoxWidth - padX * 2;
  const usableH = viewBoxHeight - padY * 2;

  const coords = data.map((val, idx) => {
    const x = padX + (idx / (data.length - 1)) * usableW;
    const y = viewBoxHeight - padY - ((val - min) / range) * usableH;
    return [Number(x.toFixed(2)), Number(y.toFixed(2))];
  });

  const polylinePoints = coords.map(([x, y]) => `${x},${y}`).join(' ');
  const lastPoint = coords[coords.length - 1];

  // Closed area polygon for subtle background gradient fill
  const areaPoints = [
    `${coords[0][0]},${viewBoxHeight}`,
    ...coords.map(([x, y]) => `${x},${y}`),
    `${coords[coords.length - 1][0]},${viewBoxHeight}`
  ].join(' ');

  return (
    <div
      className={`relative w-full h-full min-w-0 flex items-center justify-center overflow-hidden ${className}`}
      style={{
        maxHeight: height,
        maxWidth: width ? (typeof width === 'number' ? `${width}px` : width) : '100%'
      }}
    >
      <svg
        viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
        preserveAspectRatio="none"
        className="w-full h-full overflow-hidden block"
        style={{ display: 'block' }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.22} />
            <stop offset="100%" stopColor={color} stopOpacity={0.0} />
          </linearGradient>
        </defs>

        {showArea && (
          <polygon
            points={areaPoints}
            fill={`url(#${gradientId})`}
          />
        )}

        <polyline
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          points={polylinePoints}
        />

        {showDot && (
          <circle
            cx={lastPoint[0]}
            cy={lastPoint[1]}
            r={2.5}
            fill={color}
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>
    </div>
  );
}
