export interface LineSeries {
  id: string;
  label: string;
  color: string;
  values: number[];
}

interface LineChartProps {
  series: LineSeries[];
  xLabels?: number[];
  height?: number;
  yMin?: number;
  yMax?: number;
  valueFormatter?: (v: number) => string;
  ariaLabel?: string;
}

export function LineChart({
  series,
  xLabels,
  height = 240,
  yMin,
  yMax,
  valueFormatter = (v) => v.toFixed(1),
  ariaLabel = 'Simulation trajectory chart',
}: LineChartProps) {
  const width = 760;
  const pad = { top: 16, right: 20, bottom: 28, left: 52 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allValues = series.flatMap((s) => s.values);
  const maxLen = Math.max(1, ...series.map((s) => s.values.length));
  const computedMin = yMin ?? (allValues.length > 0 ? Math.min(0, ...allValues) : 0);
  const rawMax = yMax ?? (allValues.length > 0 ? Math.max(...allValues) : 1);
  const computedMax = rawMax <= computedMin ? computedMin + 1 : rawMax;

  const xPos = (idx: number) => (maxLen <= 1 ? pad.left : pad.left + (idx / (maxLen - 1)) * plotW);

  const yPos = (val: number) =>
    pad.top + plotH - ((val - computedMin) / (computedMax - computedMin)) * plotH;

  const yTicks = 4;
  const tickValues = Array.from({ length: yTicks + 1 }, (_, i) => {
    const frac = i / yTicks;
    return computedMin + frac * (computedMax - computedMin);
  });

  const xTicksCount = Math.min(5, maxLen);
  const xTickIndices =
    maxLen <= 1
      ? [0]
      : Array.from({ length: xTicksCount }, (_, i) =>
          Math.round((i / Math.max(1, xTicksCount - 1)) * (maxLen - 1)),
        );

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label={ariaLabel}
      >
        {tickValues.map((tv, i) => {
          const y = yPos(tv);
          return (
            <g key={i}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                stroke="#25324d"
                strokeDasharray="3 4"
                strokeWidth={1}
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                fill="#94a3b8"
                fontSize={11}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {valueFormatter(tv)}
              </text>
            </g>
          );
        })}

        {xTickIndices.map((idx, i) => {
          const x = xPos(idx);
          const label = xLabels ? (xLabels[idx] ?? idx) : idx + 1;
          return (
            <text
              key={i}
              x={x}
              y={height - 6}
              textAnchor="middle"
              fill="#94a3b8"
              fontSize={11}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {label}
            </text>
          );
        })}

        {series.map((s) => {
          if (s.values.length === 0) return null;
          const points = s.values.map((v, idx) => `${xPos(idx).toFixed(1)},${yPos(v).toFixed(1)}`);
          return (
            <polyline
              key={s.id}
              fill="none"
              stroke={s.color}
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              points={points.join(' ')}
            />
          );
        })}
      </svg>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.75rem',
          marginTop: '0.4rem',
          fontSize: '0.78rem',
        }}
      >
        {series.map((s) => (
          <div key={s.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 3,
                background: s.color,
                display: 'inline-block',
              }}
            />
            <span style={{ color: '#cbd5e1' }}>{s.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
