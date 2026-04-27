import { createContext, useContext, useEffect, useReducer } from "react";
import type { Dispatch, ReactNode } from "react";
import { createInitialState } from "./seedData";
import { appReducer, type AppAction } from "./appReducer";
import { isSupportedStudyLanguageCode } from "../../domain/study/languages";
import { loadAppSnapshot, saveAppSnapshot } from "../../infrastructure/storage/localStore";
import type { AppState, CardFace, StudySet } from "../../domain/study/models";

const StateContext = createContext<AppState | undefined>(undefined);
const DispatchContext = createContext<Dispatch<AppAction> | undefined>(undefined);

function isValidLearnSession(snapshot: AppState | null, studySetIds: Set<string>) {
  const learnSession = snapshot?.learnSession;

  if (!learnSession || typeof learnSession !== "object") {
    return false;
  }

  return (
    studySetIds.has(learnSession.setId) &&
    (learnSession.mode === "series" || learnSession.mode === "flashcard") &&
    Array.isArray(learnSession.currentSeriesCardIds) &&
    Array.isArray(learnSession.baseSeriesCardIds) &&
    Array.isArray(learnSession.flashcardNextQueue) &&
    typeof learnSession.cardStates === "object" &&
    learnSession.cardStates !== null &&
    typeof learnSession.scheduledReviewCardIds === "object" &&
    learnSession.scheduledReviewCardIds !== null &&
    typeof learnSession.correctCount === "number" &&
    typeof learnSession.totalAnswered === "number"
  );
}

function isValidTestSession(snapshot: AppState | null, studySetIds: Set<string>) {
  const testSession = snapshot?.testSession;

  if (!testSession || typeof testSession !== "object") {
    return false;
  }

  return (
    studySetIds.has(testSession.setId) &&
    typeof testSession.config === "object" &&
    testSession.config !== null &&
    Array.isArray(testSession.questions) &&
    typeof testSession.startedAt === "number"
  );
}

function hydrateCardFace(face: CardFace): CardFace {
  return {
    ...face,
    languageCode: isSupportedStudyLanguageCode(face.languageCode) ? face.languageCode : undefined
  };
}

function hydrateStudySet(studySet: StudySet): StudySet {
  const cards = Array.isArray(studySet.cards)
    ? studySet.cards.map((card) => ({
        ...card,
        term: hydrateCardFace(card.term),
        definition: hydrateCardFace(card.definition)
      }))
    : [];
  const termLanguageCode =
    isSupportedStudyLanguageCode(studySet.termLanguageCode)
      ? studySet.termLanguageCode
      : cards.find((card) => isSupportedStudyLanguageCode(card.term.languageCode))?.term.languageCode;
  const definitionLanguageCode =
    isSupportedStudyLanguageCode(studySet.definitionLanguageCode)
      ? studySet.definitionLanguageCode
      : cards.find((card) => isSupportedStudyLanguageCode(card.definition.languageCode))?.definition.languageCode;

  return {
    ...studySet,
    termLanguageCode,
    definitionLanguageCode,
    cards
  };
}

function hydrateSnapshot(snapshot: AppState | null): AppState {
  const initialState = createInitialState();

  if (!snapshot) {
    return initialState;
  }

  const studySets = Array.isArray(snapshot.studySets) ? snapshot.studySets.map(hydrateStudySet) : initialState.studySets;
  const folders = Array.isArray(snapshot.folders) ? snapshot.folders : initialState.folders;
  const studySetIds = new Set(studySets.map((studySet) => studySet.id));
  const selectedSetId =
    studySets.length === 0
      ? ""
      : studySets.some((studySet) => studySet.id === snapshot.selectedSetId)
        ? snapshot.selectedSetId
        : studySets[0]?.id ?? "";
  const selectedFolderId = folders.some((folder) => folder.id === snapshot.selectedFolderId)
    ? snapshot.selectedFolderId
    : folders[0]?.id ?? null;
  const flashcardsSetId =
    studySets.length === 0
      ? null
      : studySets.some((studySet) => studySet.id === snapshot.flashcards?.setId)
        ? snapshot.flashcards?.setId ?? null
        : selectedSetId || null;
  const flashcardsStudySet = studySets.find((studySet) => studySet.id === flashcardsSetId);

  return {
    ...initialState,
    ...snapshot,
    selectedSetId,
    selectedFolderId,
    searchQuery: typeof snapshot.searchQuery === "string" ? snapshot.searchQuery : "",
    folders,
    studySets,
    editorState:
      snapshot.editorState?.mode === "browse" || snapshot.editorState?.mode === "edit"
        ? {
            ...snapshot.editorState,
            target:
              snapshot.editorState?.target === "draft" || snapshot.editorState?.target === "saved"
                ? snapshot.editorState.target
                : undefined
          }
        : initialState.editorState,
    editorDraft: snapshot.editorDraft ? hydrateStudySet(snapshot.editorDraft) : null,
    editorSavedDraft: snapshot.editorSavedDraft ? hydrateStudySet(snapshot.editorSavedDraft) : null,
    progressBySet: snapshot.progressBySet ?? {},
    progressByMode: snapshot.progressByMode ?? {},
    history: Array.isArray(snapshot.history) ? snapshot.history : [],
    flashcards: {
      ...initialState.flashcards,
      ...snapshot.flashcards,
      setId: flashcardsSetId,
      sessionCardStatusById:
        snapshot.flashcards?.sessionCardStatusById && typeof snapshot.flashcards.sessionCardStatusById === "object"
          ? snapshot.flashcards.sessionCardStatusById
          : initialState.flashcards.sessionCardStatusById,
      cardOrder:
        Array.isArray(snapshot.flashcards?.cardOrder) && snapshot.flashcards.cardOrder.length > 0
          ? snapshot.flashcards.cardOrder
          : flashcardsStudySet?.cards.map((card) => card.id) ?? initialState.flashcards.cardOrder
    },
    learnSession: isValidLearnSession(snapshot, studySetIds) ? snapshot.learnSession : null,
    testSession: isValidTestSession(snapshot, studySetIds) ? snapshot.testSession : null
  };
}

function initializeState(): AppState {
  return hydrateSnapshot(loadAppSnapshot());
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(appReducer, undefined, initializeState);

  useEffect(() => {
    saveAppSnapshot(state);
  }, [state]);

  return (
    <StateContext.Provider value={state}>
      <DispatchContext.Provider value={dispatch}>{children}</DispatchContext.Provider>
    </StateContext.Provider>
  );
}

export function useAppState(): AppState {
  const context = useContext(StateContext);

  if (!context) {
    throw new Error("useAppState must be used within AppProvider");
  }

  return context;
}

export function useAppDispatch(): Dispatch<AppAction> {
  const context = useContext(DispatchContext);

  if (!context) {
    throw new Error("useAppDispatch must be used within AppProvider");
  }

  return context;
}
