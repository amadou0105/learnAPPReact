export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

export function containsText(source: string, query: string): boolean {
  return normalizeText(source).includes(normalizeText(query));
}
