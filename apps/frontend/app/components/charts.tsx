export function LineChart({
  title,
  unit,
  color,
  values,
  hint
}: {
  title: string;
  unit: string;
  color: string;
  values: Array<number | null | undefined>;
  hint?: string;
}) {
  const points = values.filter((value): value is number => typeof value === "number");
  const last = points.at(-1);
  const width = 360;
  const height = 120;
  const pad = 10;
  const min = points.length ? Math.min(...points) : 0;
  const max = points.length ? Math.max(...points) : 1;
  const mid = (min + max) / 2;
  const visualSpan = Math.max(max - min, Math.max(Math.abs(max) * 0.08, 1));
  const low = mid - visualSpan / 2;
  const high = mid + visualSpan / 2;
  const coords = points.map((value, index) => {
    const x = pad + (index / Math.max(points.length - 1, 1)) * (width - pad * 2);
    const y = pad + (1 - (value - low) / (high - low)) * (height - pad * 2);
    return { x, y };
  });
  const line = coords.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" ");
  const area =
    coords.length > 1
      ? `${line} L${coords[coords.length - 1].x.toFixed(1)} ${height - pad} L${coords[0].x.toFixed(1)} ${height - pad} Z`
      : "";

  return (
    <article className="mg-crest rounded border border-[#d8dee4] bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6b7a84]">{title}</p>
          <p className="mt-2 text-3xl font-semibold text-[#172026]">
            {last ?? "N/D"}
            {last !== undefined ? <span className="ml-1 text-sm font-medium text-[#52616b]">{unit}</span> : null}
          </p>
        </div>
        <div className="text-right text-xs text-[#6b7a84]">
          <p>{points.length} lecturas</p>
          {points.length > 0 ? (
            <p>
              {min}–{max} {unit}
            </p>
          ) : null}
        </div>
      </div>
      <svg className="mt-3 h-28 w-full" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title}>
        <line x1={pad} y1={height - pad} x2={width - pad} y2={height - pad} stroke="#e5e9ed" />
        {area ? <path d={area} fill={color} opacity="0.12" /> : null}
        {line ? <path d={line} fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" /> : null}
        {coords.at(-1) ? <circle cx={coords.at(-1)?.x} cy={coords.at(-1)?.y} r="4.5" fill={color} /> : null}
      </svg>
      {hint ? <p className="text-xs text-[#52616b]">{hint}</p> : null}
    </article>
  );
}

export function BarChart({
  title,
  items,
  onSelect
}: {
  title: string;
  items: Array<{ label: string; value: number; color: string }>;
  onSelect?: (label: string) => void;
}) {
  const max = Math.max(...items.map((item) => item.value), 1);

  return (
    <article className="mg-crest rounded border border-[#d8dee4] bg-white p-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      <div className="mt-4 space-y-3">
        {items.map((item) => {
          const body = (
            <>
              <div className="mb-1 flex items-center justify-between text-xs text-[#52616b]">
                <span>{item.label}</span>
                <span className="font-semibold text-[#172026]">{item.value}</span>
              </div>
              <div className="h-2 overflow-hidden rounded bg-[#eef2f4]">
                <div className="h-full rounded" style={{ width: `${Math.max(item.value > 0 ? 4 : 0, (item.value / max) * 100)}%`, background: item.color }} />
              </div>
            </>
          );
          if (!onSelect) return <div key={item.label}>{body}</div>;
          return (
            <button key={item.label} type="button" onClick={() => onSelect(item.label)} className="block w-full rounded text-left hover:bg-[#f3f7f8]">
              {body}
            </button>
          );
        })}
      </div>
    </article>
  );
}

export function DonutChart({
  title,
  items,
  onSelect
}: {
  title: string;
  items: Array<{ key: string; label: string; value: number; color: string }>;
  onSelect?: (key: string) => void;
}) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  let cursor = 0;
  const slices = items.map((item) => {
    const length = total === 0 ? 0 : (item.value / total) * circumference;
    const slice = { ...item, length, offset: cursor };
    cursor += length;
    return slice;
  });

  return (
    <article className="mg-crest rounded border border-[#d8dee4] bg-white p-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      <div className="mt-4 flex items-center gap-4">
        <svg viewBox="0 0 120 120" className="h-28 w-28 shrink-0" role="img" aria-label={title}>
          <circle cx="60" cy="60" r={radius} fill="none" stroke="#eef2f4" strokeWidth="12" />
          {slices.map((slice) =>
            slice.length > 0 ? (
              <circle
                key={slice.key}
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke={slice.color}
                strokeWidth="12"
                strokeDasharray={`${slice.length} ${circumference - slice.length}`}
                strokeDashoffset={-slice.offset}
                transform="rotate(-90 60 60)"
              />
            ) : null
          )}
          <text x="60" y="58" textAnchor="middle" fill="#172026" fontSize="18" fontWeight="700">
            {total}
          </text>
          <text x="60" y="72" textAnchor="middle" fill="#6b7a84" fontSize="8">
            alertas
          </text>
        </svg>
        <div className="grid flex-1 gap-1">
          {items.map((item) => {
            const body = (
              <>
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: item.color }} />
                <span className="flex-1 text-left">{item.label}</span>
                <span className="font-semibold text-[#172026]">{item.value}</span>
              </>
            );
            const className = "flex items-center gap-2 rounded px-1 py-1 text-xs text-[#52616b]";
            if (!onSelect) {
              return (
                <div key={item.key} className={className}>
                  {body}
                </div>
              );
            }
            return (
              <button key={item.key} type="button" onClick={() => onSelect(item.key)} className={`${className} hover:bg-[#f3f7f8]`}>
                {body}
              </button>
            );
          })}
        </div>
      </div>
    </article>
  );
}
