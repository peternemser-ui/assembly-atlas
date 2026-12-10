interface MeterProps {
  /** 0..1 */
  value: number;
  /** The current UI language's row reads in accent; the rest stay quiet. */
  emphasized?: boolean;
}

/** A hairline progress meter. */
export function Meter({ value, emphasized }: MeterProps) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <span className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-rule">
      <span
        className={`block h-full ${emphasized ? 'bg-accent' : 'bg-ink-faint'}`}
        style={{ width: `${pct}%` }}
      />
    </span>
  );
}
