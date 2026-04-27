import { chunkItems, clamp, pickRandom, shuffleArray } from "../../shared/utils/collections";
import { createId } from "../../shared/utils/id";
import { evaluateTextAnswer } from "./answerValidation";
import type {
  AnswerEvent,
  CardProgress,
  LearnQuestion,
  LearnQuestionType,
  LearnSessionConfig,
  LearnSessionState,
  ProgressByCard,
  ProgressStatus,
  StudyCard,
  StudyDirection,
  StudySet
} from "./models";

const LEARN_SERIES_SIZE = 10;

export function createEmptyCardProgress(): CardProgress {
  return {
    status: "not_studied",
    recallProbability: 0.15,
    answerHistory: [],
    streak: 0,
    timesSeen: 0,
    sortStatus: null
  };
}

export function getCardProgress(progressByCard: ProgressByCard, cardId: string): CardProgress {
  return progressByCard[cardId] ?? createEmptyCardProgress();
}

function sigmoid(value: number): number {
  return 1 / (1 + Math.exp(-value));
}

export function computeRecallProbability(progress: CardProgress, direction: StudyDirection, now: number): number {
  if (progress.answerHistory.length === 0) {
    return 0.15;
  }

  const recentEvents = [...progress.answerHistory].slice(-6).reverse();
  const weightedCorrectness = recentEvents.reduce((total, event, index) => {
    const weight = Math.pow(0.78, index);
    return total + (event.correct ? 1 : -1) * weight;
  }, 0);

  const lastEvent = progress.answerHistory[progress.answerHistory.length - 1];
  const hoursSinceLastAnswer = Math.max(1, (now - lastEvent.at) / (1000 * 60 * 60));
  const freshnessPenalty = clamp(hoursSinceLastAnswer / 72, 0, 1.25);

  const directionEvents = progress.answerHistory.filter((event) => event.direction === direction);
  const oppositeDirectionEvents = progress.answerHistory.filter((event) => event.direction !== direction);
  const directionBalance = clamp(
    (directionEvents.length - oppositeDirectionEvents.length) / Math.max(progress.answerHistory.length, 1),
    -1,
    1
  );

  const spacingGaps = progress.answerHistory
    .slice(1)
    .map((event, index) => event.at - progress.answerHistory[index].at);
  const averageSpacingHours =
    spacingGaps.length === 0
      ? 0
      : spacingGaps.reduce((sum, gap) => sum + gap, 0) / spacingGaps.length / (1000 * 60 * 60);
  const spacingBonus = clamp(averageSpacingHours / 48, 0, 1);

  const score =
    -0.35 +
    weightedCorrectness * 0.75 +
    progress.streak * 0.18 +
    spacingBonus * 0.45 -
    freshnessPenalty * 0.7 -
    directionBalance * 0.12;

  return clamp(sigmoid(score), 0.05, 0.98);
}

export function inferProgressStatus(progress: CardProgress): ProgressStatus {
  if (progress.answerHistory.length === 0) {
    return "not_studied";
  }

  if (progress.recallProbability >= 0.78 && progress.streak >= 2) {
    return "mastered";
  }

  return "still_learning";
}

export function registerStudyAnswer(
  progress: CardProgress,
  event: AnswerEvent,
  sortStatus?: CardProgress["sortStatus"]
): CardProgress {
  const nextHistory = [...progress.answerHistory, event];
  const nextProgress: CardProgress = {
    ...progress,
    answerHistory: nextHistory,
    lastStudiedAt: event.at,
    streak: event.correct ? progress.streak + 1 : 0,
    timesSeen: progress.timesSeen + 1,
    sortStatus: sortStatus ?? progress.sortStatus
  };

  nextProgress.recallProbability = computeRecallProbability(nextProgress, event.direction, event.at);
  nextProgress.status = inferProgressStatus(nextProgress);

  return nextProgress;
}

function buildPrompt(card: StudyCard, direction: StudyDirection): { prompt: string; expectedAnswer: string } {
  if (direction === "term_to_definition") {
    return {
      prompt: card.term.text,
      expectedAnswer: card.definition.text
    };
  }

  return {
    prompt: card.definition.text,
    expectedAnswer: card.term.text
  };
}

function getLearnDirection(config: LearnSessionConfig, totalAnswered: number): StudyDirection {
  if (config.answerWith === "definition") {
    return "term_to_definition";
  }

  if (config.answerWith === "term") {
    return "definition_to_term";
  }

  return totalAnswered % 2 === 0 ? "term_to_definition" : "definition_to_term";
}

function getLearnMode(config: LearnSessionConfig): LearnSessionState["mode"] {
  return config.questionTypes.length === 1 && config.questionTypes[0] === "flashcard" ? "flashcard" : "series";
}

function getEnabledSeriesQuestionTypes(config: LearnSessionConfig): LearnQuestionType[] {
  const enabledTypes = config.questionTypes.filter((questionType) => questionType !== "flashcard");
  return enabledTypes.length > 0 ? enabledTypes : ["written"];
}

function buildMultipleChoiceQuestion(
  studySet: StudySet,
  card: StudyCard,
  direction: StudyDirection
): Extract<LearnQuestion, { type: "multiple_choice" }> {
  const prompt = buildPrompt(card, direction);
  const distractors = shuffleArray(
    Array.from(
      new Set(
        studySet.cards
          .filter((candidate) => candidate.id !== card.id)
          .map((candidate) => (direction === "term_to_definition" ? candidate.definition.text : candidate.term.text))
          .filter((label) => label && label !== prompt.expectedAnswer)
      )
    )
  ).slice(0, 3);

  const options = shuffleArray([prompt.expectedAnswer, ...distractors]).map((label) => ({
    id: createId("option"),
    label
  }));
  const correctOption = options.find((option) => option.label === prompt.expectedAnswer)!;

  return {
    id: createId("learn-question"),
    cardId: card.id,
    type: "multiple_choice",
    direction,
    prompt: prompt.prompt,
    expectedAnswer: prompt.expectedAnswer,
    options,
    correctOptionId: correctOption.id
  };
}

function buildTrueFalseQuestion(
  studySet: StudySet,
  card: StudyCard,
  direction: StudyDirection
): Extract<LearnQuestion, { type: "true_false" }> {
  const prompt = buildPrompt(card, direction);
  const wrongCandidate = pickRandom(studySet.cards.filter((candidate) => candidate.id !== card.id));
  const useCorrectPair = Math.random() > 0.5;
  const displayedAnswer =
    useCorrectPair || !wrongCandidate
      ? prompt.expectedAnswer
      : direction === "term_to_definition"
        ? wrongCandidate.definition.text
        : wrongCandidate.term.text;

  return {
    id: createId("learn-question"),
    cardId: card.id,
    type: "true_false",
    direction,
    prompt: prompt.prompt,
    expectedAnswer: prompt.expectedAnswer,
    statement: `${prompt.prompt} -> ${displayedAnswer}`,
    isTrue: displayedAnswer === prompt.expectedAnswer
  };
}

function buildWrittenQuestion(
  card: StudyCard,
  direction: StudyDirection
): Extract<LearnQuestion, { type: "written" }> {
  const prompt = buildPrompt(card, direction);

  return {
    id: createId("learn-question"),
    cardId: card.id,
    type: "written",
    direction,
    prompt: prompt.prompt,
    expectedAnswer: prompt.expectedAnswer
  };
}

function buildFlashcardQuestion(
  card: StudyCard,
  direction: StudyDirection
): Extract<LearnQuestion, { type: "flashcard" }> {
  const prompt = buildPrompt(card, direction);

  return {
    id: createId("learn-question"),
    cardId: card.id,
    type: "flashcard",
    direction,
    prompt: prompt.prompt,
    expectedAnswer: prompt.expectedAnswer
  };
}

function buildSeriesCardIds(
  baseSeriesCardIds: string[][],
  scheduledReviewCardIds: Record<number, string[]>,
  cardStates: LearnSessionState["cardStates"],
  seriesIndex: number
): string[] {
  const baseCardIds = baseSeriesCardIds[seriesIndex] ?? [];
  const reviewCardIds = scheduledReviewCardIds[seriesIndex] ?? [];

  return Array.from(new Set([...baseCardIds, ...reviewCardIds])).filter((cardId) => !cardStates[cardId]?.mastered);
}

function getLastScheduledSeriesIndex(scheduledReviewCardIds: Record<number, string[]>): number {
  const scheduledIndices = Object.keys(scheduledReviewCardIds).map((value) => Number(value));
  return scheduledIndices.length === 0 ? -1 : Math.max(...scheduledIndices);
}

function findNextSeries(
  baseSeriesCardIds: string[][],
  scheduledReviewCardIds: Record<number, string[]>,
  cardStates: LearnSessionState["cardStates"],
  fromSeriesIndex: number
): { cardIds: string[]; seriesIndex: number } | null {
  const lastSeriesIndex = Math.max(baseSeriesCardIds.length - 1, getLastScheduledSeriesIndex(scheduledReviewCardIds));

  for (let seriesIndex = fromSeriesIndex; seriesIndex <= lastSeriesIndex; seriesIndex += 1) {
    const cardIds = buildSeriesCardIds(baseSeriesCardIds, scheduledReviewCardIds, cardStates, seriesIndex);

    if (cardIds.length > 0) {
      return {
        cardIds,
        seriesIndex
      };
    }
  }

  return null;
}

function removeCardFromFutureSchedule(
  scheduledReviewCardIds: Record<number, string[]>,
  cardId: string,
  fromSeriesIndex: number
): Record<number, string[]> {
  return Object.fromEntries(
    Object.entries(scheduledReviewCardIds)
      .map(([key, cardIds]) => [key, Number(key) >= fromSeriesIndex ? cardIds.filter((value) => value !== cardId) : cardIds] as const)
      .filter(([, cardIds]) => cardIds.length > 0)
  );
}

function scheduleCardForSeries(
  scheduledReviewCardIds: Record<number, string[]>,
  cardId: string,
  seriesIndex: number
): Record<number, string[]> {
  return {
    ...scheduledReviewCardIds,
    [seriesIndex]: Array.from(new Set([...(scheduledReviewCardIds[seriesIndex] ?? []), cardId]))
  };
}

function buildCurrentLearnQuestion(session: LearnSessionState, studySet: StudySet): LearnQuestion | null {
  const currentCardId = session.currentSeriesCardIds[session.currentSeriesPosition];

  if (!currentCardId) {
    return null;
  }

  const card = studySet.cards.find((entry) => entry.id === currentCardId);

  if (!card) {
    return null;
  }

  const direction = getLearnDirection(session.config, session.totalAnswered);

  if (session.mode === "flashcard") {
    return buildFlashcardQuestion(card, direction);
  }

  const enabledTypes = getEnabledSeriesQuestionTypes(session.config);
  const questionType = enabledTypes[session.totalAnswered % enabledTypes.length];

  switch (questionType) {
    case "multiple_choice":
      return buildMultipleChoiceQuestion(studySet, card, direction);
    case "true_false":
      return buildTrueFalseQuestion(studySet, card, direction);
    case "written":
    default:
      return buildWrittenQuestion(card, direction);
  }
}

function finalizeLearnSessionProgress(session: LearnSessionState, studySet: StudySet): LearnSessionState {
  if (session.pendingSeriesSummary) {
    return {
      ...session,
      currentQuestion: null,
      completed: false
    };
  }

  if (session.currentSeriesPosition < session.currentSeriesCardIds.length) {
    const currentQuestion = buildCurrentLearnQuestion(session, studySet);

    return {
      ...session,
      currentQuestion,
      completed: !currentQuestion
    };
  }

  if (session.mode === "flashcard") {
    if (session.flashcardNextQueue.length === 0) {
      return {
        ...session,
        currentQuestion: null,
        completed: true
      };
    }

    const nextSession = {
      ...session,
      currentSeriesIndex: session.currentSeriesIndex + 1,
      currentSeriesCardIds: session.flashcardNextQueue,
      currentSeriesPosition: 0,
      flashcardNextQueue: []
    };
    const currentQuestion = buildCurrentLearnQuestion(nextSession, studySet);

    return {
      ...nextSession,
      currentQuestion,
      completed: !currentQuestion
    };
  }

  const nextSeries = findNextSeries(
    session.baseSeriesCardIds,
    session.scheduledReviewCardIds,
    session.cardStates,
    session.currentSeriesIndex + 1
  );

  if (!nextSeries) {
    return {
      ...session,
      currentQuestion: null,
      completed: true
    };
  }

  const nextSession = {
    ...session,
    currentSeriesIndex: nextSeries.seriesIndex,
    currentSeriesCardIds: nextSeries.cardIds,
    currentSeriesPosition: 0
  };
  const currentQuestion = buildCurrentLearnQuestion(nextSession, studySet);

  return {
    ...nextSession,
    currentQuestion,
    completed: !currentQuestion
  };
}

export function initializeLearnSession(
  studySet: StudySet,
  progressByCard: ProgressByCard,
  config: LearnSessionConfig
): LearnSessionState {
  const filteredCards = (config.studyStarredOnly ? studySet.cards.filter((card) => card.isStarred) : studySet.cards).filter((card) => {
    return getCardProgress(progressByCard, card.id).status !== "mastered";
  });
  const orderedCards = config.shuffle ? shuffleArray(filteredCards) : filteredCards;
  const cardIds = orderedCards.map((card) => card.id);
  const mode = getLearnMode(config);
  const cardStates = Object.fromEntries(
    cardIds.map((cardId) => [
      cardId,
      {
        mastered: false,
        pendingSuccesses: 0
      }
    ])
  );

  const session: LearnSessionState = {
    setId: studySet.id,
    config,
    mode,
    startedAt: Date.now(),
    seriesSize: LEARN_SERIES_SIZE,
    currentSeriesIndex: 0,
    currentSeriesCardIds: [],
    currentSeriesPosition: 0,
    baseSeriesCardIds: mode === "series" ? chunkItems(cardIds, LEARN_SERIES_SIZE) : [],
    scheduledReviewCardIds: {},
    flashcardNextQueue: [],
    cardStates,
    currentQuestion: null,
    pendingSeriesSummary: null,
    correctCount: 0,
    totalAnswered: 0,
    completed: cardIds.length === 0
  };

  const primedSession =
    mode === "flashcard"
      ? {
          ...session,
          currentSeriesCardIds: cardIds
        }
      : (() => {
          const nextSeries = findNextSeries(session.baseSeriesCardIds, session.scheduledReviewCardIds, session.cardStates, 0);

          return nextSeries
            ? {
                ...session,
                currentSeriesIndex: nextSeries.seriesIndex,
                currentSeriesCardIds: nextSeries.cardIds
              }
            : session;
        })();

  return finalizeLearnSessionProgress(primedSession, studySet);
}

export function continueLearnSessionAfterSeriesSummary(session: LearnSessionState, studySet: StudySet): LearnSessionState {
  if (!session.pendingSeriesSummary) {
    return finalizeLearnSessionProgress(session, studySet);
  }

  return finalizeLearnSessionProgress(
    {
      ...session,
      pendingSeriesSummary: null
    },
    studySet
  );
}

export function applyLearnAnswerToSession(
  session: LearnSessionState,
  studySet: StudySet,
  isCorrect: boolean
): LearnSessionState {
  const currentCardId = session.currentQuestion?.cardId;

  if (!currentCardId) {
    return session;
  }

  const currentCardState = session.cardStates[currentCardId] ?? {
    mastered: false,
    pendingSuccesses: 0
  };

  if (session.mode === "flashcard") {
    const nextFlashcardQueue = isCorrect
      ? session.flashcardNextQueue
      : Array.from(new Set([...session.flashcardNextQueue, currentCardId]));
    const nextSession = {
      ...session,
      flashcardNextQueue: nextFlashcardQueue,
      cardStates: {
        ...session.cardStates,
        [currentCardId]: {
          mastered: isCorrect,
          pendingSuccesses: 0
        }
      },
      correctCount: session.correctCount + (isCorrect ? 1 : 0),
      totalAnswered: session.totalAnswered + 1,
      currentSeriesPosition: session.currentSeriesPosition + 1
    };

    return finalizeLearnSessionProgress(nextSession, studySet);
  }

  let scheduledReviewCardIds = removeCardFromFutureSchedule(
    session.scheduledReviewCardIds,
    currentCardId,
    session.currentSeriesIndex + 1
  );
  let nextCardState = currentCardState;

  if (isCorrect) {
    const remainingSuccesses = Math.max(0, currentCardState.pendingSuccesses - 1);
    nextCardState = {
      mastered: remainingSuccesses === 0,
      pendingSuccesses: remainingSuccesses
    };
  } else {
    nextCardState = {
      mastered: false,
      pendingSuccesses: 2
    };
    scheduledReviewCardIds = scheduleCardForSeries(scheduledReviewCardIds, currentCardId, session.currentSeriesIndex + 1);
    scheduledReviewCardIds = scheduleCardForSeries(scheduledReviewCardIds, currentCardId, session.currentSeriesIndex + 2);
  }

  const nextCardStates = {
    ...session.cardStates,
    [currentCardId]: nextCardState
  };
  const reachedSeriesEnd = session.currentSeriesPosition + 1 >= session.currentSeriesCardIds.length;
  const pendingSeriesSummary =
    reachedSeriesEnd && session.mode === "series"
      ? {
          seriesIndex: session.currentSeriesIndex,
          masteredCardIds: session.currentSeriesCardIds.filter((cardId) => nextCardStates[cardId]?.mastered),
          reviewCardIds: session.currentSeriesCardIds.filter((cardId) => !nextCardStates[cardId]?.mastered)
        }
      : session.pendingSeriesSummary;
  const nextSession = {
    ...session,
    scheduledReviewCardIds,
    cardStates: nextCardStates,
    pendingSeriesSummary,
    correctCount: session.correctCount + (isCorrect ? 1 : 0),
    totalAnswered: session.totalAnswered + 1,
    currentSeriesPosition: session.currentSeriesPosition + 1
  };

  return finalizeLearnSessionProgress(nextSession, studySet);
}

export function isLearnAnswerCorrect(
  question: LearnQuestion,
  value: string | boolean,
  config: LearnSessionConfig
): boolean {
  switch (question.type) {
    case "multiple_choice":
      return value === question.correctOptionId;
    case "true_false":
      return value === question.isTrue;
    case "written":
      return evaluateTextAnswer(question.expectedAnswer, String(value), config.correctionLevel).isCorrect;
    case "flashcard":
      return value === "know";
    default:
      return false;
  }
}

export function buildLearnAnswerEvent(
  question: LearnQuestion,
  value: string | boolean,
  responseMs: number,
  now: number,
  isCorrect: boolean
): AnswerEvent {
  return {
    at: now,
    correct: isCorrect,
    questionType: question.type,
    direction: question.direction,
    responseMs,
    responseText: typeof value === "string" ? value : String(value)
  };
}
