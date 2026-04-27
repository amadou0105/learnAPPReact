interface ProgressBarProps {
  value: number;
  max: number;
  label?: string;
}

export function ProgressBar({ value, max, label }: ProgressBarProps) {
  const width = max === 0 ? 0 : Math.min(100, Math.round((value / max) * 100));

  return (
    <div className="progress">
      {label ? <div className="progress__label">{label}</div> : null}
      <div className="progress__track">
        <div className="progress__fill" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}
