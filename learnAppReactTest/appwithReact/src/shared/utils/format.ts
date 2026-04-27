export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function formatDateTime(timestamp: number): string {
  return new Intl.DateTimeFormat("fr-BE", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  }).format(timestamp);
}

export function formatDateLabel(timestamp: number): string {
  return new Intl.DateTimeFormat("fr-BE", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  }).format(timestamp);
}

export function formatMonthYear(timestamp: number): string {
  return new Intl.DateTimeFormat("fr-BE", {
    month: "long",
    year: "numeric"
  }).format(timestamp);
}

export function formatDuration(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  const minutesPart = Math.floor(seconds / 60);
  const secondsPart = seconds % 60;
  return `${minutesPart}:${secondsPart.toString().padStart(2, "0")}`;
}
