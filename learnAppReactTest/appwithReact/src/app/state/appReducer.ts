import {
  applyLearnAnswerToSession,
  buildLearnAnswerEvent,
  continueLearnSessionAfterSeriesSummary,
  createEmptyCardProgress,
  getCardProgress,
  initializeLearnSession,
  isLearnAnswerCorrect,
  registerStudyAnswer
} from "../../domain/study/learnEngine";
import type { SupportedStudyLanguageCode } from "../../domain/study/languages";
import { parseImportText, type ImportOptions } from "../../domain/study/importer";
import type {
  AppState,
  CardProgress,
  FlashcardsSessionState,
  Folder,
  LearnSessionConfig,
  ProgressBySet,
  StudyProgressMode,
  StudySet,
  StudyCard,
  TestConfig
} from "../../domain/study/models";
import { createTestSession, gradeTestSession, updateTestAnswer } from "../../domain/study/testEngine";
import { clamp, shuffleArray } from "../../shared/utils/collections";
import { createId } from "../../shared/utils/id";

export type AppAction =
  | { type: "set_view"; view: AppState["view"] }
  | { type: "set_selected_set"; setId: string }
  | { type: "set_selected_folder"; folderId: string | null }
  | { type: "open_folder_details"; folderId: string }
  | { type: "open_set_details"; setId: string }
  | { type: "open_editor_browser" }
  | { type: "open_editor_set"; setId: string }
  | { type: "set_search_query"; value: string }
  | { type: "create_set" }
  | { type: "duplicate_set"; setId: string }
  | { type: "save_editor_draft" }
  | { type: "save_editor_changes" }
  | { type: "update_set_title"; setId: string; value: string }
  | { type: "update_set_description"; setId: string; value: string }
  | { type: "update_set_tags"; setId: string; value: string }
  | { type: "update_set_term_language"; setId: string; languageCode?: SupportedStudyLanguageCode }
  | { type: "update_set_definition_language"; setId: string; languageCode?: SupportedStudyLanguageCode }
  | { type: "add_card"; setId: string }
  | { type: "insert_card_after"; setId: string; cardId: string }
  | { type: "move_card"; setId: string; cardId: string; toIndex: number }
  | { type: "update_card_term"; setId: string; cardId: string; value: string }
  | { type: "update_card_definition"; setId: string; cardId: string; value: string }
  | { type: "delete_card"; setId: string; cardId: string }
  | { type: "toggle_card_star"; setId: string; cardId: string }
  | { type: "import_cards"; setId: string; rawText: string; options?: ImportOptions }
  | { type: "append_cards"; setId: string; cards: StudyCard[] }
  | { type: "create_folder"; name: string; description: string }
  | { type: "set_set_folder"; setId: string; folderId: string | null }
  | { type: "delete_sets"; setIds: string[] }
  | { type: "start_flashcards"; setId: string }
  | { type: "continue_flashcards_review" }
  | { type: "set_flashcards_options"; patch: Partial<FlashcardsSessionState> }
  | { type: "flip_flashcard" }
  | { type: "next_flashcard" }
  | { type: "previous_flashcard" }
  | { type: "mark_flashcard"; sortStatus: CardProgress["sortStatus"] }
  | { type: "start_learn"; config: LearnSessionConfig; resetSessionProgress?: boolean }
  | { type: "answer_learn"; value: string | boolean; responseMs: number; overrideCorrect?: boolean }
  | { type: "continue_learn_series" }
  | { type: "start_test"; config: TestConfig }
  | { type: "answer_test"; questionId: string; value: string | boolean }
  | { type: "submit_test" }
  | { type: "reset_set_stats"; setId: string };

function buildFlashcardOrder(state: AppState, patch?: Partial<FlashcardsSessionState>): string[] {
  const nextFlashcards = { ...state.flashcards, ...patch };
  const studySet = state.studySets.find((entry) => entry.id === nextFlashcards.setId);

  if (!studySet) {
    return [];
  }

  const eligibleCards = nextFlashcards.studyStarredOnly ? studySet.cards.filter((card) => card.isStarred) : studySet.cards;
  const ordered = nextFlashcards.shuffled ? shuffleArray(eligibleCards) : eligibleCards;
  return ordered.map((card) => card.id);
}

function touchSet<T extends { updatedAt: number }>(value: T): T {
  return {
    ...value,
    updatedAt: Date.now()
  };
}

function appendHistory(state: AppState, entry: AppState["history"][number]): AppState["history"] {
  return [entry, ...state.history].slice(0, 40);
}

function ensureModeProgress(state: AppState, mode: StudyProgressMode, setId: string, cardId: string): CardProgress {
  return state.progressByMode[mode]?.[setId]?.[cardId] ?? createEmptyCardProgress();
}

function upsertModeProgress(
  state: AppState,
  mode: StudyProgressMode,
  setId: string,
  cardId: string,
  progress: CardProgress
): AppState["progressByMode"] {
  const progressBySetForMode: ProgressBySet = state.progressByMode[mode] ?? {};

  return {
    ...state.progressByMode,
    [mode]: {
      ...progressBySetForMode,
      [setId]: {
        ...(progressBySetForMode[setId] ?? {}),
        [cardId]: progress
      }
    }
  };
}

function removeSetFromProgressByMode(state: AppState, deletedSetIds: Set<string>): AppState["progressByMode"] {
  return Object.fromEntries(
    Object.entries(state.progressByMode).map(([mode, progressBySet]) => [
      mode,
      Object.fromEntries(Object.entries(progressBySet ?? {}).filter(([setId]) => !deletedSetIds.has(setId)))
    ])
  ) as AppState["progressByMode"];
}

function clampFlashcardIndex(cardOrder: string[], currentIndex: number): number {
  return clamp(currentIndex, 0, Math.max(cardOrder.length - 1, 0));
}

function createNewCard(rank: number): StudyCard {
  return {
    id: createId("card"),
    rank,
    term: { text: "" },
    definition: { text: "" },
    isStarred: false
  };
}

function cloneStudySet(studySet: StudySet): StudySet {
  return {
    ...studySet,
    tags: [...studySet.tags],
    folderIds: [...studySet.folderIds],
    cards: studySet.cards.map((card) => ({
      ...card,
      term: { ...card.term },
      definition: { ...card.definition }
    }))
  };
}

function buildDuplicateSetTitle(studySets: StudySet[], title: string): string {
  const baseTitle = title.trim() || "Nouveau deck";
  const baseCopyTitle = `${baseTitle} copie`;

  if (!studySets.some((studySet) => studySet.title === baseCopyTitle)) {
    return baseCopyTitle;
  }

  let copyIndex = 2;

  while (studySets.some((studySet) => studySet.title === `${baseCopyTitle} ${copyIndex}`)) {
    copyIndex += 1;
  }

  return `${baseCopyTitle} ${copyIndex}`;
}

function normalizeRanks(cards: StudyCard[]): StudyCard[] {
  return cards.map((card, index) => ({
    ...card,
    rank: index + 1
  }));
}

function insertCardAt(cards: StudyCard[], index: number): StudyCard[] {
  const nextCards = [...cards];
  nextCards.splice(index, 0, createNewCard(cards.length + 1));
  return normalizeRanks(nextCards);
}

function moveCardToIndex(cards: StudyCard[], cardId: string, toIndex: number): StudyCard[] {
  const currentIndex = cards.findIndex((card) => card.id === cardId);

  if (currentIndex < 0) {
    return cards;
  }

  const boundedIndex = clamp(toIndex, 0, cards.length);

  if (boundedIndex === currentIndex || boundedIndex === currentIndex + 1) {
    return cards;
  }

  const nextCards = [...cards];
  const [movedCard] = nextCards.splice(currentIndex, 1);
  const insertionIndex = boundedIndex > currentIndex ? boundedIndex - 1 : boundedIndex;

  nextCards.splice(insertionIndex, 0, movedCard);
  return normalizeRanks(nextCards);
}

function updateStudySetById(
  state: AppState,
  setId: string,
  updater: (studySet: AppState["studySets"][number]) => AppState["studySets"][number]
): AppState {
  return {
    ...state,
    studySets: state.studySets.map((studySet) => (studySet.id === setId ? updater(studySet) : studySet))
  };
}

function updateEditableSetById(
  state: AppState,
  setId: string,
  updater: (studySet: AppState["studySets"][number]) => AppState["studySets"][number]
): AppState {
  if (state.editorDraft?.id === setId) {
    return {
      ...state,
      editorDraft: updater(state.editorDraft)
    };
  }

  if (state.editorSavedDraft?.id === setId) {
    return {
      ...state,
      editorSavedDraft: updater(state.editorSavedDraft)
    };
  }

  return updateStudySetById(state, setId, updater);
}

function syncSetFolderMembership(folders: Folder[], setId: string, nextFolderId: string | null): Folder[] {
  return folders.map((folder) => {
    const withoutSet = folder.setIds.filter((entryId) => entryId !== setId);

    if (folder.id === nextFolderId) {
      return {
        ...folder,
        setIds: [...withoutSet, setId]
      };
    }

    if (withoutSet.length !== folder.setIds.length) {
      return {
        ...folder,
        setIds: withoutSet
      };
    }

    return folder;
  });
}

function buildNextFlashcardsState(
  state: AppState,
  remainingStudySets: AppState["studySets"],
  deletedSetIds: Set<string>,
  nextSelectedSetId: string
): AppState["flashcards"] {
  const fallbackSetId = remainingStudySets[0]?.id ?? null;
  const nextSetId =
    state.flashcards.setId && !deletedSetIds.has(state.flashcards.setId)
      ? state.flashcards.setId
      : nextSelectedSetId || fallbackSetId;
  const studySet = remainingStudySets.find((entry) => entry.id === nextSetId);
  const nextCardOrder = studySet
    ? nextSetId === state.flashcards.setId
      ? state.flashcards.cardOrder.filter((cardId) => studySet.cards.some((card) => card.id === cardId))
      : studySet.cards.map((card) => card.id)
    : [];
  const validCardIds = new Set(nextCardOrder);
  const nextSessionCardStatusById = Object.fromEntries(
    Object.entries(state.flashcards.sessionCardStatusById).filter(([cardId]) => validCardIds.has(cardId))
  );

  return {
    ...state.flashcards,
    setId: nextSetId ?? null,
    cardOrder: nextCardOrder,
    sessionCardStatusById: nextSessionCardStatusById,
    currentIndex: clampFlashcardIndex(nextCardOrder, state.flashcards.currentIndex),
    flipped: false
  };
}

export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case "set_view":
      return {
        ...state,
        view: action.view
      };
    case "set_selected_set":
      return {
        ...state,
        selectedSetId: action.setId
      };
    case "set_selected_folder":
      return {
        ...state,
        selectedFolderId: action.folderId
      };
    case "open_folder_details":
      return {
        ...state,
        view: "folder_detail",
        selectedFolderId: action.folderId
      };
    case "open_set_details":
      return {
        ...state,
        view: "set_detail",
        selectedSetId: action.setId
      };
    case "open_editor_browser":
      return {
        ...state,
        view: "editor",
        editorState: {
          mode: "browse"
        }
      };
    case "open_editor_set": {
      const savedStudySet = state.studySets.find((studySet) => studySet.id === action.setId);

      if (!savedStudySet) {
        return state;
      }

      return {
        ...state,
        view: "editor",
        selectedSetId: action.setId,
        editorState: {
          mode: "edit",
          target: "saved"
        },
        editorSavedDraft:
          state.editorSavedDraft?.id === action.setId ? state.editorSavedDraft : cloneStudySet(savedStudySet)
      };
    }
    case "set_search_query":
      return {
        ...state,
        searchQuery: action.value
      };
    case "create_set": {
      if (state.editorDraft) {
        return {
          ...state,
          view: "editor",
          editorState: {
            mode: "edit",
            target: "draft"
          }
        };
      }

      const now = Date.now();
      const nextDraft = {
        id: createId("draft"),
        title: "",
        description: "",
        tags: [],
        folderIds: [],
        termLanguageCode: undefined,
        definitionLanguageCode: undefined,
        createdAt: now,
        updatedAt: now,
        cards: [createNewCard(1), createNewCard(2)]
      };

      return {
        ...state,
        view: "editor",
        editorState: {
          mode: "edit",
          target: "draft"
        },
        editorDraft: nextDraft
      };
    }
    case "duplicate_set": {
      const sourceSet = state.studySets.find((studySet) => studySet.id === action.setId);

      if (!sourceSet) {
        return state;
      }

      const now = Date.now();
      const nextSetId = createId("set");
      const duplicatedSet: StudySet = {
        ...cloneStudySet(sourceSet),
        id: nextSetId,
        title: buildDuplicateSetTitle(state.studySets, sourceSet.title),
        createdAt: now,
        updatedAt: now,
        cards: normalizeRanks(
          sourceSet.cards.map((card) => ({
            ...card,
            id: createId("card"),
            term: { ...card.term },
            definition: { ...card.definition }
          }))
        )
      };

      return {
        ...state,
        selectedSetId: nextSetId,
        studySets: [duplicatedSet, ...state.studySets],
        folders: syncSetFolderMembership(state.folders, nextSetId, duplicatedSet.folderIds[0] ?? null)
      };
    }
    case "save_editor_draft": {
      if (!state.editorDraft) {
        return state;
      }

      if (!state.editorDraft.title.trim() || state.editorDraft.cards.length === 0) {
        return state;
      }

      const now = Date.now();
      const nextSetId = createId("set");
      const nextSet = {
        ...state.editorDraft,
        id: nextSetId,
        title: state.editorDraft.title.trim() || "Nouveau deck",
        description: state.editorDraft.description.trim(),
        createdAt: now,
        updatedAt: now,
        cards: normalizeRanks(state.editorDraft.cards)
      };

      return {
        ...state,
        studySets: [nextSet, ...state.studySets],
        selectedSetId: nextSetId,
        folders: syncSetFolderMembership(state.folders, nextSetId, nextSet.folderIds[0] ?? null),
        editorState: {
          mode: "edit",
          target: "saved"
        },
        editorDraft: null,
        editorSavedDraft: cloneStudySet(nextSet)
      };
    }
    case "save_editor_changes": {
      if (!state.editorSavedDraft) {
        return state;
      }

      if (!state.editorSavedDraft.title.trim() || state.editorSavedDraft.cards.length === 0) {
        return state;
      }

      const nextSet = {
        ...state.editorSavedDraft,
        title: state.editorSavedDraft.title.trim(),
        description: state.editorSavedDraft.description.trim(),
        updatedAt: Date.now(),
        cards: normalizeRanks(state.editorSavedDraft.cards)
      };

      return {
        ...state,
        studySets: state.studySets.map((studySet) => (studySet.id === nextSet.id ? nextSet : studySet)),
        folders: syncSetFolderMembership(state.folders, nextSet.id, nextSet.folderIds[0] ?? null),
        editorSavedDraft: cloneStudySet(nextSet)
      };
    }
    case "update_set_title":
      return updateEditableSetById(state, action.setId, (studySet) => touchSet({ ...studySet, title: action.value }));
    case "update_set_description":
      return updateEditableSetById(state, action.setId, (studySet) => touchSet({ ...studySet, description: action.value }));
    case "update_set_tags":
      return updateEditableSetById(state, action.setId, (studySet) =>
        touchSet({
          ...studySet,
          tags: action.value
            .split(",")
            .map((tag) => tag.trim())
            .filter(Boolean)
        })
      );
    case "update_set_term_language":
      return updateEditableSetById(state, action.setId, (studySet) =>
        touchSet({
          ...studySet,
          termLanguageCode: action.languageCode
        })
      );
    case "update_set_definition_language":
      return updateEditableSetById(state, action.setId, (studySet) =>
        touchSet({
          ...studySet,
          definitionLanguageCode: action.languageCode
        })
      );
    case "add_card":
      return updateEditableSetById(state, action.setId, (studySet) =>
        touchSet({
          ...studySet,
          cards: insertCardAt(studySet.cards, studySet.cards.length)
        })
      );
    case "insert_card_after":
      return updateEditableSetById(state, action.setId, (studySet) => {
        const cardIndex = studySet.cards.findIndex((card) => card.id === action.cardId);
        const nextIndex = cardIndex >= 0 ? cardIndex + 1 : studySet.cards.length;

        return touchSet({
          ...studySet,
          cards: insertCardAt(studySet.cards, nextIndex)
        })
      });
    case "move_card":
      return updateEditableSetById(state, action.setId, (studySet) => {
        const nextCards = moveCardToIndex(studySet.cards, action.cardId, action.toIndex);

        if (nextCards === studySet.cards) {
          return studySet;
        }

        return touchSet({
          ...studySet,
          cards: nextCards
        });
      });
    case "update_card_term":
      return updateEditableSetById(state, action.setId, (studySet) =>
        touchSet({
          ...studySet,
          cards: studySet.cards.map((card) =>
            card.id === action.cardId
              ? {
                  ...card,
                  term: {
                    ...card.term,
                    text: action.value
                  }
                }
              : card
          )
        })
      );
    case "update_card_definition":
      return updateEditableSetById(state, action.setId, (studySet) =>
        touchSet({
          ...studySet,
          cards: studySet.cards.map((card) =>
            card.id === action.cardId
              ? {
                  ...card,
                  definition: {
                    ...card.definition,
                    text: action.value
                  }
                }
              : card
          )
        })
      );
    case "delete_card":
      return updateEditableSetById(state, action.setId, (studySet) =>
        touchSet({
          ...studySet,
          cards: normalizeRanks(studySet.cards.filter((card) => card.id !== action.cardId))
        })
      );
    case "toggle_card_star":
      return updateEditableSetById(state, action.setId, (studySet) =>
        touchSet({
          ...studySet,
          cards: studySet.cards.map((card) =>
            card.id === action.cardId
              ? {
                  ...card,
                  isStarred: !card.isStarred
                }
              : card
          )
        })
      );
    case "import_cards":
      return updateEditableSetById(state, action.setId, (studySet) => {
        const importedCards = parseImportText(action.rawText, action.options).map((card, index) => ({
          ...card,
          rank: studySet.cards.length + index + 1
        }));

        return touchSet({
          ...studySet,
          cards: [...studySet.cards, ...importedCards]
        });
      });
    case "append_cards":
      return updateEditableSetById(state, action.setId, (studySet) =>
        touchSet({
          ...studySet,
          cards: normalizeRanks([...studySet.cards, ...action.cards])
        })
      );
    case "create_folder": {
      const nextFolder: Folder = {
        id: createId("folder"),
        name: action.name,
        description: action.description,
        setIds: [],
        createdAt: Date.now()
      };

      return {
        ...state,
        folders: [nextFolder, ...state.folders]
      };
    }
    case "set_set_folder": {
      const isTemporaryEditorSet = state.editorDraft?.id === action.setId || state.editorSavedDraft?.id === action.setId;
      const nextFolderId = action.folderId;
      const folders = isTemporaryEditorSet ? state.folders : syncSetFolderMembership(state.folders, action.setId, nextFolderId);

      return updateEditableSetById(
        {
          ...state,
          folders
        },
        action.setId,
        (studySet) => {
          return touchSet({
            ...studySet,
            folderIds: nextFolderId ? [nextFolderId] : []
          });
        }
      );
    }
    case "delete_sets": {
      const deletedSetIds = new Set(action.setIds);

      if (deletedSetIds.size === 0) {
        return state;
      }

      const remainingStudySets = state.studySets.filter((studySet) => !deletedSetIds.has(studySet.id));
      const nextSelectedSetId = deletedSetIds.has(state.selectedSetId) ? remainingStudySets[0]?.id ?? "" : state.selectedSetId;

      return {
        ...state,
        selectedSetId: nextSelectedSetId,
        studySets: remainingStudySets,
        folders: state.folders.map((folder) => ({
          ...folder,
          setIds: folder.setIds.filter((setId) => !deletedSetIds.has(setId))
        })),
        editorSavedDraft: state.editorSavedDraft && deletedSetIds.has(state.editorSavedDraft.id) ? null : state.editorSavedDraft,
        progressBySet: Object.fromEntries(
          Object.entries(state.progressBySet).filter(([setId]) => !deletedSetIds.has(setId))
        ),
        progressByMode: removeSetFromProgressByMode(state, deletedSetIds),
        history: state.history.filter((entry) => !deletedSetIds.has(entry.setId)),
        flashcards: buildNextFlashcardsState(state, remainingStudySets, deletedSetIds, nextSelectedSetId),
        learnSession: state.learnSession && deletedSetIds.has(state.learnSession.setId) ? null : state.learnSession,
        testSession: state.testSession && deletedSetIds.has(state.testSession.setId) ? null : state.testSession
      };
    }
    case "start_flashcards": {
      const nextFlashcards = {
        ...state.flashcards,
        setId: action.setId,
        currentIndex: 0,
        sessionCardStatusById: {},
        flipped: false
      };
      const cardOrder = buildFlashcardOrder(state, nextFlashcards);

      return {
        ...state,
        selectedSetId: action.setId,
        view: "flashcards",
        flashcards: {
          ...nextFlashcards,
          cardOrder
        }
      };
    }
    case "continue_flashcards_review": {
      const reviewCardIds = state.flashcards.cardOrder.filter(
        (cardId) => state.flashcards.sessionCardStatusById[cardId] === "still_learning"
      );

      if (reviewCardIds.length === 0) {
        return state;
      }

      return {
        ...state,
        flashcards: {
          ...state.flashcards,
          cardOrder: reviewCardIds,
          sessionCardStatusById: {},
          currentIndex: 0,
          flipped: false
        }
      };
    }
    case "set_flashcards_options": {
      const cardOrder = buildFlashcardOrder(state, action.patch);
      const validCardIds = new Set(cardOrder);
      const sessionCardStatusById = Object.fromEntries(
        Object.entries(state.flashcards.sessionCardStatusById).filter(([cardId]) => validCardIds.has(cardId))
      );
      return {
        ...state,
        flashcards: {
          ...state.flashcards,
          ...action.patch,
          cardOrder,
          sessionCardStatusById,
          currentIndex: clampFlashcardIndex(cardOrder, state.flashcards.currentIndex),
          flipped: false
        }
      };
    }
    case "flip_flashcard":
      return {
        ...state,
        flashcards: {
          ...state.flashcards,
          flipped: !state.flashcards.flipped
        }
      };
    case "next_flashcard":
      return {
        ...state,
        flashcards: {
          ...state.flashcards,
          currentIndex: clampFlashcardIndex(state.flashcards.cardOrder, state.flashcards.currentIndex + 1),
          flipped: false
        }
      };
    case "previous_flashcard":
      return {
        ...state,
        flashcards: {
          ...state.flashcards,
          currentIndex: clampFlashcardIndex(state.flashcards.cardOrder, state.flashcards.currentIndex - 1),
          flipped: false
        }
      };
    case "mark_flashcard": {
      const studySet = state.studySets.find((entry) => entry.id === state.flashcards.setId);
      const cardId = state.flashcards.cardOrder[state.flashcards.currentIndex];

      if (!studySet || !cardId) {
        return state;
      }

      const event = {
        at: Date.now(),
        correct: action.sortStatus === "know",
        questionType: "flashcard" as const,
        direction: "term_to_definition" as const,
        responseMs: 0
      };
      const currentProgress = ensureModeProgress(state, "flashcards", studySet.id, cardId);
      const nextProgress = registerStudyAnswer(currentProgress, event, action.sortStatus);

      return {
        ...state,
        progressByMode: upsertModeProgress(state, "flashcards", studySet.id, cardId, nextProgress),
        flashcards: {
          ...state.flashcards,
          sessionCardStatusById: {
            ...state.flashcards.sessionCardStatusById,
            [cardId]: action.sortStatus
          },
          currentIndex: clampFlashcardIndex(state.flashcards.cardOrder, state.flashcards.currentIndex + 1),
          flipped: false
        }
      };
    }
    case "start_learn": {
      const studySet = state.studySets.find((entry) => entry.id === state.selectedSetId);

      if (!studySet) {
        return state;
      }

      const progressForSession = action.resetSessionProgress === false ? state.progressByMode.learn?.[studySet.id] ?? {} : {};
      const session = initializeLearnSession(studySet, progressForSession, action.config);

      return {
        ...state,
        view: "learn",
        learnSession: session
      };
    }
    case "answer_learn": {
      const session = state.learnSession;

      if (!session?.currentQuestion) {
        return state;
      }

      const studySet = state.studySets.find((entry) => entry.id === session.setId);

      if (!studySet) {
        return state;
      }

      const currentQuestion = session.currentQuestion;
      const now = Date.now();
      const nextCorrect = action.overrideCorrect ?? isLearnAnswerCorrect(currentQuestion, action.value, session.config);
      const adjustedEvent = buildLearnAnswerEvent(currentQuestion, action.value, action.responseMs, now, nextCorrect);
      const currentProgress = getCardProgress(state.progressByMode.learn?.[studySet.id] ?? {}, currentQuestion.cardId);
      const nextSession = applyLearnAnswerToSession(session, studySet, nextCorrect);
      const nextCardState = nextSession.cardStates[currentQuestion.cardId];
      const registeredProgress = registerStudyAnswer(currentProgress, adjustedEvent);
      const nextProgress = {
        ...registeredProgress,
        status: nextCardState?.mastered ? "mastered" : "still_learning",
        recallProbability: nextCardState?.mastered ? Math.max(registeredProgress.recallProbability, 0.95) : registeredProgress.recallProbability
      } satisfies CardProgress;
      const nextProgressByMode = upsertModeProgress(state, "learn", studySet.id, currentQuestion.cardId, nextProgress);
      const nextState = {
        ...state,
        progressByMode: nextProgressByMode,
        learnSession: nextSession
      };

      if (!nextSession.completed) {
        return nextState;
      }

      return {
        ...nextState,
        history: appendHistory(nextState, {
          id: createId("history"),
          setId: studySet.id,
          kind: "learn",
          startedAt: session.startedAt,
          endedAt: now,
          correctCount: nextSession.correctCount,
          totalCount: nextSession.totalAnswered,
          score: nextSession.totalAnswered === 0 ? 0 : nextSession.correctCount / nextSession.totalAnswered
        })
      };
    }
    case "continue_learn_series": {
      const session = state.learnSession;

      if (!session?.pendingSeriesSummary) {
        return state;
      }

      const studySet = state.studySets.find((entry) => entry.id === session.setId);

      if (!studySet) {
        return state;
      }

      const nextSession = continueLearnSessionAfterSeriesSummary(session, studySet);
      const nextState = {
        ...state,
        learnSession: nextSession
      };

      if (!nextSession.completed) {
        return nextState;
      }

      const now = Date.now();
      return {
        ...nextState,
        history: appendHistory(nextState, {
          id: createId("history"),
          setId: studySet.id,
          kind: "learn",
          startedAt: session.startedAt,
          endedAt: now,
          correctCount: nextSession.correctCount,
          totalCount: nextSession.totalAnswered,
          score: nextSession.totalAnswered === 0 ? 0 : nextSession.correctCount / nextSession.totalAnswered
        })
      };
    }
    case "start_test": {
      const studySet = state.studySets.find((entry) => entry.id === state.selectedSetId);

      if (!studySet) {
        return state;
      }

      return {
        ...state,
        view: "test",
        testSession: createTestSession(studySet, action.config)
      };
    }
    case "answer_test":
      return state.testSession
        ? {
            ...state,
            testSession: updateTestAnswer(state.testSession, action.questionId, action.value)
          }
        : state;
    case "submit_test": {
      if (!state.testSession) {
        return state;
      }

      const result = gradeTestSession(state.testSession);
      const now = Date.now();

      return {
        ...state,
        testSession: {
          ...state.testSession,
          submittedAt: now,
          result
        },
        history: appendHistory(state, {
          id: createId("history"),
          setId: state.testSession.setId,
          kind: "test",
          startedAt: state.testSession.startedAt,
          endedAt: now,
          correctCount: result.correctCount,
          totalCount: result.totalCount,
          score: result.score
        })
      };
    }
    case "reset_set_stats": {
      const nextProgressBySet = { ...state.progressBySet };
      const deletedSetIds = new Set([action.setId]);
      delete nextProgressBySet[action.setId];

      return {
        ...state,
        progressBySet: nextProgressBySet,
        progressByMode: removeSetFromProgressByMode(state, deletedSetIds),
        history: state.history.filter((entry) => entry.setId !== action.setId),
        flashcards:
          state.flashcards.setId === action.setId
            ? {
                ...state.flashcards,
                sessionCardStatusById: {}
              }
            : state.flashcards,
        learnSession: state.learnSession?.setId === action.setId ? null : state.learnSession,
        testSession: state.testSession?.setId === action.setId ? null : state.testSession
      };
    }
    default:
      return state;
  }
}
