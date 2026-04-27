import type { SupportedStudyLanguageCode } from "./languages";

export type ProgressStatus = "not_studied" | "still_learning" | "mastered";
export type SortStatus = "know" | "still_learning" | null;
export type StudyDirection = "term_to_definition" | "definition_to_term";
export type LearnAnswerWith = "term" | "definition" | "both";
export type CorrectionLevel = "flexible" | "moderate" | "strict";
export type LearnQuestionType =
  | "multiple_choice"
  | "true_false"
  | "written"
  | "flashcard";
export type TestQuestionType = LearnQuestionType | "matching";
export type StudyView = "dashboard" | "library" | "folder_detail" | "set_detail" | "editor" | "flashcards" | "learn" | "test" | "stats" | "ai";

export interface CardFace {
  text: string;
  languageCode?: SupportedStudyLanguageCode;
  imageUrl?: string;
  audioUrl?: string;
}

export interface StudyCard {
  id: string;
  rank: number;
  term: CardFace;
  definition: CardFace;
  isStarred: boolean;
  note?: string;
}

export interface StudySet {
  id: string;
  title: string;
  description: string;
  tags: string[];
  folderIds: string[];
  termLanguageCode?: SupportedStudyLanguageCode;
  definitionLanguageCode?: SupportedStudyLanguageCode;
  createdAt: number;
  updatedAt: number;
  cards: StudyCard[];
}

export interface Folder {
  id: string;
  name: string;
  description: string;
  setIds: string[];
  createdAt: number;
}

export interface AnswerEvent {
  at: number;
  correct: boolean;
  questionType: LearnQuestionType | "matching";
  direction: StudyDirection;
  responseMs: number;
  responseText?: string;
}

export interface CardProgress {
  status: ProgressStatus;
  recallProbability: number;
  answerHistory: AnswerEvent[];
  streak: number;
  timesSeen: number;
  lastStudiedAt?: number;
  sortStatus: SortStatus;
}

export type ProgressByCard = Record<string, CardProgress>;
export type ProgressBySet = Record<string, ProgressByCard>;
export type StudyProgressMode = "flashcards" | "learn" | "test";
export type ProgressByMode = Partial<Record<StudyProgressMode, ProgressBySet>>;

export interface SessionRecord {
  id: string;
  setId: string;
  kind: "flashcards" | "learn" | "test";
  startedAt: number;
  endedAt: number;
  correctCount: number;
  totalCount: number;
  score?: number;
  note?: string;
}

export interface FlashcardsSessionState {
  setId: string | null;
  currentIndex: number;
  cardOrder: string[];
  sessionCardStatusById: Record<string, SortStatus>;
  flipped: boolean;
  showBothSides: boolean;
  shuffled: boolean;
  studyStarredOnly: boolean;
}

export interface EditorState {
  mode: "browse" | "edit";
  target?: "saved" | "draft";
}

export interface LearnSessionConfig {
  goal: "basic_familiarity" | "solid_understanding" | "complete_mastery";
  answerWith: LearnAnswerWith;
  questionTypes: LearnQuestionType[];
  studyStarredOnly: boolean;
  shuffle: boolean;
  gradingMode: "standard" | "smart";
  correctionLevel: CorrectionLevel;
  ttsEnabled: boolean;
  retypeCorrectAnswers: boolean;
}

interface BaseQuestion {
  id: string;
  cardId: string;
  direction: StudyDirection;
  prompt: string;
  expectedAnswer: string;
}

export interface MultipleChoiceQuestion extends BaseQuestion {
  type: "multiple_choice";
  options: Array<{ id: string; label: string }>;
  correctOptionId: string;
}

export interface TrueFalseQuestion extends BaseQuestion {
  type: "true_false";
  statement: string;
  isTrue: boolean;
}

export interface WrittenQuestion extends BaseQuestion {
  type: "written";
}

export interface FlashcardPromptQuestion extends BaseQuestion {
  type: "flashcard";
}

export type LearnQuestion =
  | MultipleChoiceQuestion
  | TrueFalseQuestion
  | WrittenQuestion
  | FlashcardPromptQuestion;

export interface LearnCardSessionState {
  mastered: boolean;
  pendingSuccesses: number;
}

export interface LearnSeriesSummary {
  seriesIndex: number;
  masteredCardIds: string[];
  reviewCardIds: string[];
}

export interface LearnSessionState {
  setId: string;
  config: LearnSessionConfig;
  mode: "series" | "flashcard";
  startedAt: number;
  seriesSize: number;
  currentSeriesIndex: number;
  currentSeriesCardIds: string[];
  currentSeriesPosition: number;
  baseSeriesCardIds: string[][];
  scheduledReviewCardIds: Record<number, string[]>;
  flashcardNextQueue: string[];
  cardStates: Record<string, LearnCardSessionState>;
  currentQuestion: LearnQuestion | null;
  pendingSeriesSummary?: LearnSeriesSummary | null;
  correctCount: number;
  totalAnswered: number;
  completed: boolean;
}

export interface TestConfig {
  numQuestions: number;
  questionTypes: TestQuestionType[];
  answerWith: "term" | "definition";
  studyStarredOnly: boolean;
  timerEnabled: boolean;
}

interface BaseTestQuestion {
  id: string;
  cardId: string;
  prompt: string;
  expectedAnswer: string;
}

export interface TestMultipleChoiceQuestion extends BaseTestQuestion {
  type: "multiple_choice";
  options: Array<{ id: string; label: string }>;
  correctOptionId: string;
  userAnswerId?: string;
}

export interface TestTrueFalseQuestion extends BaseTestQuestion {
  type: "true_false";
  statement: string;
  isTrue: boolean;
  userAnswer?: boolean;
}

export interface TestWrittenQuestion extends BaseTestQuestion {
  type: "written";
  userAnswer?: string;
}

export interface TestMatchingPair {
  id: string;
  leftLabel: string;
  rightLabel: string;
}

export interface TestMatchingQuestion extends BaseTestQuestion {
  type: "matching";
  pairs: TestMatchingPair[];
  options: Array<{ id: string; label: string }>;
  userMatches: Record<string, string>;
}

export type TestQuestion =
  | TestMultipleChoiceQuestion
  | TestTrueFalseQuestion
  | TestWrittenQuestion
  | TestMatchingQuestion;

export interface TestSessionResult {
  score: number;
  correctCount: number;
  totalCount: number;
  detail: Array<{
    questionId: string;
    correct: boolean;
    expectedAnswer: string;
    givenAnswer: string;
  }>;
}

export interface TestSessionState {
  setId: string;
  config: TestConfig;
  startedAt: number;
  questions: TestQuestion[];
  submittedAt?: number;
  result?: TestSessionResult;
}

export interface AppState {
  view: StudyView;
  selectedSetId: string;
  selectedFolderId: string | null;
  searchQuery: string;
  folders: Folder[];
  studySets: StudySet[];
  editorState: EditorState;
  editorDraft: StudySet | null;
  editorSavedDraft: StudySet | null;
  progressBySet: ProgressBySet;
  progressByMode: ProgressByMode;
  history: SessionRecord[];
  flashcards: FlashcardsSessionState;
  learnSession: LearnSessionState | null;
  testSession: TestSessionState | null;
}
