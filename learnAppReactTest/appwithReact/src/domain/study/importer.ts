import { createId } from "../../shared/utils/id";
import type { StudyCard } from "./models";

export type PairSeparatorPreset = "dash" | "comma" | "colon" | "tab" | "custom";

export interface ImportOptions {
  pairSeparatorPreset: PairSeparatorPreset;
  customPairSeparator?: string;
  cardSeparator: string;
}

export const defaultImportOptions: ImportOptions = {
  pairSeparatorPreset: "dash",
  cardSeparator: "\n"
};

function findRegexSeparator(row: string, pattern: RegExp): { index: number; length: number } | null {
  const match = row.match(pattern);

  if (!match || typeof match.index !== "number") {
    return null;
  }

  return {
    index: match.index,
    length: match[0].length
  };
}

function findSeparator(row: string, options: ImportOptions): { index: number; length: number } | null {
  switch (options.pairSeparatorPreset) {
    case "dash":
      return findRegexSeparator(row, /\s*[-–—]\s*/);
    case "comma":
      return findRegexSeparator(row, /\s*[,،]\s*/);
    case "colon":
      return findRegexSeparator(row, /\s*[:：]\s*/);
    case "tab":
      return findRegexSeparator(row, /\t+/);
    case "custom": {
      if (!options.customPairSeparator) {
        return null;
      }

      const index = row.indexOf(options.customPairSeparator);
      return index >= 0
        ? {
            index,
            length: options.customPairSeparator.length
          }
        : null;
    }
    default:
      return null;
  }
}

export function parseImportText(rawText: string, options: ImportOptions = defaultImportOptions): StudyCard[] {
  const rows = rawText
    .split(options.cardSeparator)
    .map((row) => row.trim())
    .filter(Boolean);

  return rows.reduce<StudyCard[]>((cards, row, index) => {
    const separator = findSeparator(row, options);

    if (!separator) {
      return cards;
    }

    const term = row.slice(0, separator.index).trim();
    const definition = row.slice(separator.index + separator.length).trim();

    if (!term.trim() || !definition.trim()) {
      return cards;
    }

    cards.push({
      id: createId("card"),
      rank: index + 1,
      term: { text: term.trim() },
      definition: { text: definition },
      isStarred: false
    });

    return cards;
  }, []);
}
