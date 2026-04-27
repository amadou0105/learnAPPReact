import type { CorrectionLevel } from "./models";
import { normalizeText } from "../../shared/utils/text";

export interface TextAnswerEvaluation {
  distance: number;
  isCorrect: boolean;
  normalizedExpected: string;
  normalizedValue: string;
}

export function levenshteinDistance(left: string, right: string): number {
  if (left === right) {
    return 0;
  }

  if (left.length === 0) {
    return right.length;
  }

  if (right.length === 0) {
    return left.length;
  }

  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  const current = Array.from({ length: right.length + 1 }, () => 0);

  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    current[0] = leftIndex;

    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const substitutionCost = left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1;

      current[rightIndex] = Math.min(
        current[rightIndex - 1] + 1,
        previous[rightIndex] + 1,
        previous[rightIndex - 1] + substitutionCost
      );
    }

    for (let column = 0; column <= right.length; column += 1) {
      previous[column] = current[column];
    }
  }

  return previous[right.length];
}

function getAllowedDistance(level: CorrectionLevel, expectedLength: number): number {
  switch (level) {
    case "flexible":
      return Math.max(2, Math.floor(expectedLength * 0.18));
    case "moderate":
      return Math.max(1, Math.floor(expectedLength * 0.08));
    case "strict":
    default:
      return 0;
  }
}

export function evaluateTextAnswer(expected: string, value: string, level: CorrectionLevel): TextAnswerEvaluation {
  const normalizedExpected = normalizeText(expected);
  const normalizedValue = normalizeText(value);

  if (!normalizedExpected || !normalizedValue) {
    return {
      distance: normalizedExpected === normalizedValue ? 0 : Math.max(normalizedExpected.length, normalizedValue.length),
      isCorrect: normalizedExpected === normalizedValue,
      normalizedExpected,
      normalizedValue
    };
  }

  const distance = levenshteinDistance(normalizedExpected, normalizedValue);
  const allowedDistance = getAllowedDistance(level, normalizedExpected.length);

  return {
    distance,
    isCorrect: distance <= allowedDistance,
    normalizedExpected,
    normalizedValue
  };
}
