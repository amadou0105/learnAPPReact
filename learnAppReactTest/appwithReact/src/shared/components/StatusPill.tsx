import type { ProgressStatus } from "../../domain/study/models";

interface StatusPillProps {
  status: ProgressStatus;
}

export function StatusPill({ status }: StatusPillProps) {
  const label =
    status === "mastered" ? "Mastered" : status === "still_learning" ? "Still learning" : "Not studied";

  return <span className={`status-pill status-pill--${status}`}>{label}</span>;
}
