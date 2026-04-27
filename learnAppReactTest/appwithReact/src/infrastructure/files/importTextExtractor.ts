import type { TextItem } from "pdfjs-dist/types/src/display/api";

function ensureReadableStreamAsyncSupport() {
  if (typeof ReadableStream === "undefined") {
    return;
  }

  const streamPrototype = ReadableStream.prototype as ReadableStream & {
    values?: () => AsyncIterableIterator<unknown>;
    [Symbol.asyncIterator]?: () => AsyncIterableIterator<unknown>;
  };

  if (!streamPrototype[Symbol.asyncIterator]) {
    streamPrototype[Symbol.asyncIterator] = async function* () {
      const reader = this.getReader();

      try {
        while (true) {
          const { done, value } = await reader.read();

          if (done) {
            return;
          }

          yield value;
        }
      } finally {
        reader.releaseLock();
      }
    };
  }

  if (!streamPrototype.values) {
    streamPrototype.values = function values() {
      return this[Symbol.asyncIterator]!();
    };
  }
}

function normalizePdfPageText(items: TextItem[]): string {
  const rows = items.reduce<Array<{ y: number; items: TextItem[] }>>((groups, item) => {
    const y = Math.round(item.transform[5] ?? 0);
    const existing = groups.find((group) => Math.abs(group.y - y) <= 3);

    if (existing) {
      existing.items.push(item);
      return groups;
    }

    groups.push({
      y,
      items: [item]
    });

    return groups;
  }, []);

  return rows
    .sort((left, right) => right.y - left.y)
    .map((row) => {
      const rtlCount = row.items.filter((item) => item.dir === "rtl").length;
      const isRtlRow = rtlCount > row.items.length / 2;
      const sortedItems = [...row.items].sort((left, right) =>
        isRtlRow ? (right.transform[4] ?? 0) - (left.transform[4] ?? 0) : (left.transform[4] ?? 0) - (right.transform[4] ?? 0)
      );

      return sortedItems
        .map((item) => item.str)
        .join(" ")
        .replace(/\s+/g, " ")
        .replace(/\s+([،؛:.!?])/g, "$1")
        .replace(/([(\[{])\s+/g, "$1")
        .replace(/\s+([)\]}])/g, "$1")
        .trim();
    })
    .filter(Boolean)
    .join("\n");
}

async function extractTextFromPdf(file: File): Promise<string> {
  ensureReadableStreamAsyncSupport();
  const [{ getDocument, GlobalWorkerOptions }, workerModule] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url")
  ]);

  GlobalWorkerOptions.workerSrc = workerModule.default;
  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await getDocument({ data }).promise;
  const pages: string[] = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const items = textContent.items.filter((item): item is TextItem => "str" in item);
    const pageText = normalizePdfPageText(items);

    if (pageText) {
      pages.push(pageText);
    }
  }

  return pages.join("\n");
}

async function extractTextFromTxt(file: File): Promise<string> {
  return file.text();
}

export async function extractImportTextFromFile(file: File): Promise<string> {
  const extension = file.name.split(".").pop()?.toLowerCase();

  if (file.type === "application/pdf" || extension === "pdf") {
    return extractTextFromPdf(file);
  }

  if (file.type.startsWith("text/") || extension === "txt") {
    return extractTextFromTxt(file);
  }

  throw new Error("Formats acceptes: .txt et .pdf");
}
