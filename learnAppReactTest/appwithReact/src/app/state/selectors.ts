import { filterStudySets } from "../../domain/study/search";
import { createEmptyCardProgress } from "../../domain/study/learnEngine";
import type { AppState, CardProgress, Folder, StudyProgressMode, StudySet } from "../../domain/study/models";
import { containsText } from "../../shared/utils/text";

export function selectCurrentSet(state: AppState): StudySet | undefined {
  return state.studySets.find((studySet) => studySet.id === state.selectedSetId) ?? state.studySets[0];
}

export function selectEditorSet(state: AppState): StudySet | undefined {
  if (state.editorState.mode === "edit" && state.editorState.target === "draft" && state.editorDraft) {
    return state.editorDraft;
  }

  if (state.editorState.mode === "edit" && state.editorState.target === "saved" && state.editorSavedDraft) {
    return state.editorSavedDraft;
  }

  return selectCurrentSet(state);
}

export function selectCurrentFolder(state: AppState): Folder | undefined {
  return state.folders.find((folder) => folder.id === state.selectedFolderId);
}

export function selectMostRecentlyStudiedSet(state: AppState): StudySet | undefined {
  return state.studySets.reduce<{ studySet?: StudySet; lastStudiedAt?: number }>((latest, studySet) => {
    const lastStudiedAt = selectLastStudiedAt(state, studySet.id);

    if (!lastStudiedAt) {
      return latest;
    }

    if (!latest.lastStudiedAt || lastStudiedAt > latest.lastStudiedAt) {
      return {
        studySet,
        lastStudiedAt
      };
    }

    return latest;
  }, {}).studySet;
}

export function selectProgressForSet(
  state: AppState,
  setId: string,
  mode?: StudyProgressMode
): Record<string, CardProgress> {
  if (mode) {
    return state.progressByMode[mode]?.[setId] ?? {};
  }

  return state.progressBySet[setId] ?? {};
}

export function selectSetSummary(state: AppState, setId: string): {
  mastered: number;
  stillLearning: number;
  notStudied: number;
};
export function selectSetSummary(state: AppState, setId: string, mode: StudyProgressMode): {
  mastered: number;
  stillLearning: number;
  notStudied: number;
};
export function selectSetSummary(state: AppState, setId: string, mode?: StudyProgressMode): {
  mastered: number;
  stillLearning: number;
  notStudied: number;
} {
  const studySet = state.studySets.find((entry) => entry.id === setId);

  if (!studySet) {
    return {
      mastered: 0,
      stillLearning: 0,
      notStudied: 0
    };
  }

  const progressByCard = selectProgressForSet(state, setId, mode);

  return studySet.cards.reduce(
    (summary, card) => {
      const progress = progressByCard[card.id] ?? createEmptyCardProgress();

      if (progress.status === "mastered") {
        summary.mastered += 1;
      } else if (progress.status === "still_learning") {
        summary.stillLearning += 1;
      } else {
        summary.notStudied += 1;
      }

      return summary;
    },
    {
      mastered: 0,
      stillLearning: 0,
      notStudied: 0
    }
  );
}

export function selectFilteredSets(
  state: AppState,
  statusFilter: "all" | "not_studied" | "still_learning" | "mastered",
  starredOnly = false
): StudySet[] {
  const masteredCardIds = new Set<string>();
  const stillLearningCardIds = new Set<string>();

  const progressSources = [
    ...Object.values(state.progressBySet),
    ...Object.values(state.progressByMode).flatMap((progressBySet) => Object.values(progressBySet ?? {}))
  ];

  progressSources.forEach((progressByCard) => {
    Object.entries(progressByCard).forEach(([cardId, progress]) => {
      if (progress.status === "mastered") {
        masteredCardIds.add(cardId);
      }

      if (progress.status === "still_learning") {
        stillLearningCardIds.add(cardId);
      }
    });
  });

  return filterStudySets(state.studySets, {
    query: state.searchQuery,
    starredOnly,
    statusFilter,
    masteredCardIds,
    stillLearningCardIds
  });
}

export function selectLastStudiedAt(state: AppState, setId: string): number | undefined {
  const fromHistory = state.history
    .filter((entry) => entry.setId === setId)
    .reduce<number | undefined>((latest, entry) => {
      if (!latest) {
        return entry.endedAt;
      }

      return Math.max(latest, entry.endedAt);
    }, undefined);

  const modeProgressEntries = Object.values(state.progressByMode).flatMap((progressBySet) =>
    Object.values(progressBySet?.[setId] ?? {})
  );
  const legacyProgressEntries = Object.values(selectProgressForSet(state, setId));
  const fromCardProgress = [...legacyProgressEntries, ...modeProgressEntries].reduce<number | undefined>((latest, progress) => {
    if (!progress.lastStudiedAt) {
      return latest;
    }

    if (!latest) {
      return progress.lastStudiedAt;
    }

    return Math.max(latest, progress.lastStudiedAt);
  }, undefined);

  if (!fromHistory) {
    return fromCardProgress;
  }

  if (!fromCardProgress) {
    return fromHistory;
  }

  return Math.max(fromHistory, fromCardProgress);
}

export function selectLibrarySetItems(state: AppState, nameQuery: string): Array<{
  studySet: StudySet;
  summary: ReturnType<typeof selectSetSummary>;
  lastStudiedAt?: number;
}> {
  return state.studySets
    .filter((studySet) => !nameQuery.trim() || containsText(studySet.title, nameQuery))
    .map((studySet) => ({
      studySet,
      summary: selectSetSummary(state, studySet.id),
      lastStudiedAt: selectLastStudiedAt(state, studySet.id)
    }));
}

export function selectFolderSetItems(
  state: AppState,
  folderId: string
): Array<{
  studySet: StudySet;
  summary: ReturnType<typeof selectSetSummary>;
  lastStudiedAt?: number;
}> {
  const folder = state.folders.find((entry) => entry.id === folderId);

  if (!folder) {
    return [];
  }

  return state.studySets
    .filter((studySet) => folder.setIds.includes(studySet.id))
    .map((studySet) => ({
      studySet,
      summary: selectSetSummary(state, studySet.id),
      lastStudiedAt: selectLastStudiedAt(state, studySet.id)
    }));
}
