import { containsText } from "../../shared/utils/text";
import type { ProgressStatus, StudySet } from "./models";

interface SearchOptions {
  query: string;
  starredOnly: boolean;
  statusFilter: ProgressStatus | "all";
  masteredCardIds: Set<string>;
  stillLearningCardIds: Set<string>;
}

export function filterStudySets(studySets: StudySet[], options: SearchOptions): StudySet[] {
  const normalizedQuery = options.query.trim();

  return studySets.filter((studySet) => {
    const matchesQuery =
      !normalizedQuery ||
      containsText(studySet.title, normalizedQuery) ||
      containsText(studySet.description, normalizedQuery) ||
      studySet.tags.some((tag) => containsText(tag, normalizedQuery)) ||
      studySet.cards.some(
        (card) => containsText(card.term.text, normalizedQuery) || containsText(card.definition.text, normalizedQuery)
      );

    if (!matchesQuery) {
      return false;
    }

    if (options.starredOnly && !studySet.cards.some((card) => card.isStarred)) {
      return false;
    }

    if (options.statusFilter === "all") {
      return true;
    }

    if (options.statusFilter === "mastered") {
      return studySet.cards.some((card) => options.masteredCardIds.has(card.id));
    }

    if (options.statusFilter === "still_learning") {
      return studySet.cards.some((card) => options.stillLearningCardIds.has(card.id));
    }

    return studySet.cards.some(
      (card) => !options.masteredCardIds.has(card.id) && !options.stillLearningCardIds.has(card.id)
    );
  });
}
