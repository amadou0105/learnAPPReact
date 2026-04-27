import { pickRandom, shuffleArray } from "../../shared/utils/collections";
import { createId } from "../../shared/utils/id";
import { normalizeText } from "../../shared/utils/text";
import type {
  StudyCard,
  StudySet,
  TestConfig,
  TestQuestion,
  TestSessionResult,
  TestSessionState
} from "./models";

function buildPrompt(card: StudyCard, answerWith: TestConfig["answerWith"]): { prompt: string; expectedAnswer: string } {
  if (answerWith === "definition") {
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

function buildMultipleChoiceQuestion(studySet: StudySet, card: StudyCard, config: TestConfig): TestQuestion {
  const prompt = buildPrompt(card, config.answerWith);
  const distractors = shuffleArray(
    studySet.cards
      .filter((candidate) => candidate.id !== card.id)
      .map((candidate) => (config.answerWith === "definition" ? candidate.definition.text : candidate.term.text))
  ).slice(0, 3);
  const options = shuffleArray([prompt.expectedAnswer, ...distractors]).map((label) => ({
    id: createId("test-option"),
    label
  }));
  const correctOption = options.find((option) => option.label === prompt.expectedAnswer)!;

  return {
    id: createId("test-question"),
    cardId: card.id,
    type: "multiple_choice",
    prompt: prompt.prompt,
    expectedAnswer: prompt.expectedAnswer,
    options,
    correctOptionId: correctOption.id
  };
}

function buildTrueFalseQuestion(studySet: StudySet, card: StudyCard, config: TestConfig): TestQuestion {
  const prompt = buildPrompt(card, config.answerWith);
  const wrongCandidate = pickRandom(studySet.cards.filter((candidate) => candidate.id !== card.id));
  const useCorrectPair = Math.random() > 0.5;
  const displayedAnswer =
    useCorrectPair || !wrongCandidate
      ? prompt.expectedAnswer
      : config.answerWith === "definition"
        ? wrongCandidate.definition.text
        : wrongCandidate.term.text;

  return {
    id: createId("test-question"),
    cardId: card.id,
    type: "true_false",
    prompt: prompt.prompt,
    expectedAnswer: prompt.expectedAnswer,
    statement: `${prompt.prompt} -> ${displayedAnswer}`,
    isTrue: displayedAnswer === prompt.expectedAnswer
  };
}

function buildWrittenQuestion(card: StudyCard, config: TestConfig): TestQuestion {
  const prompt = buildPrompt(card, config.answerWith);

  return {
    id: createId("test-question"),
    cardId: card.id,
    type: "written",
    prompt: prompt.prompt,
    expectedAnswer: prompt.expectedAnswer
  };
}

function buildMatchingQuestion(studySet: StudySet, config: TestConfig): TestQuestion {
  const selectedCards = shuffleArray(studySet.cards).slice(0, Math.min(4, studySet.cards.length));
  const pairs = selectedCards.map((card) => ({
    id: card.id,
    leftLabel: config.answerWith === "definition" ? card.term.text : card.definition.text,
    rightLabel: config.answerWith === "definition" ? card.definition.text : card.term.text
  }));

  return {
    id: createId("test-question"),
    cardId: selectedCards[0]?.id ?? createId("empty"),
    type: "matching",
    prompt: "Associe chaque element a sa bonne reponse",
    expectedAnswer: pairs.map((pair) => `${pair.leftLabel} -> ${pair.rightLabel}`).join(" | "),
    pairs,
    options: shuffleArray(pairs).map((pair) => ({
      id: pair.id,
      label: pair.rightLabel
    })),
    userMatches: {}
  };
}

export function createTestSession(studySet: StudySet, config: TestConfig): TestSessionState {
  const eligibleCards = config.studyStarredOnly ? studySet.cards.filter((card) => card.isStarred) : studySet.cards;
  const questionCount = Math.min(config.numQuestions, eligibleCards.length);
  const selectedCards = shuffleArray(eligibleCards).slice(0, questionCount);
  const enabledTypes = config.questionTypes.length === 0 ? ["written"] : config.questionTypes;

  const questions = selectedCards.map((card, index) => {
    const chosenType = enabledTypes[index % enabledTypes.length];

    switch (chosenType) {
      case "multiple_choice":
        return buildMultipleChoiceQuestion(studySet, card, config);
      case "true_false":
        return buildTrueFalseQuestion(studySet, card, config);
      case "matching":
        return buildMatchingQuestion(studySet, config);
      case "written":
        return buildWrittenQuestion(card, config);
      case "flashcard":
        return buildWrittenQuestion(card, config);
      default:
        return buildWrittenQuestion(card, config);
    }
  });

  return {
    setId: studySet.id,
    config,
    startedAt: Date.now(),
    questions
  };
}

export function updateTestAnswer(session: TestSessionState, questionId: string, value: string | boolean): TestSessionState {
  return {
    ...session,
    questions: session.questions.map((question) => {
      if (question.id !== questionId) {
        return question;
      }

      switch (question.type) {
        case "multiple_choice":
          return { ...question, userAnswerId: String(value) };
        case "true_false":
          return { ...question, userAnswer: Boolean(value) };
        case "written":
          return { ...question, userAnswer: String(value) };
        case "matching": {
          const [pairId, optionId] = String(value).split("::");
          return {
            ...question,
            userMatches: {
              ...question.userMatches,
              [pairId]: optionId
            }
          };
        }
        default:
          return question;
      }
    })
  };
}

export function gradeTestSession(session: TestSessionState): TestSessionResult {
  let correctCount = 0;
  const detail = session.questions.map((question) => {
    switch (question.type) {
      case "multiple_choice": {
        const correct = question.userAnswerId === question.correctOptionId;
        if (correct) {
          correctCount += 1;
        }
        return {
          questionId: question.id,
          correct,
          expectedAnswer: question.expectedAnswer,
          givenAnswer: question.options.find((option) => option.id === question.userAnswerId)?.label ?? ""
        };
      }
      case "true_false": {
        const correct = question.userAnswer === question.isTrue;
        if (correct) {
          correctCount += 1;
        }
        return {
          questionId: question.id,
          correct,
          expectedAnswer: question.isTrue ? "Vrai" : "Faux",
          givenAnswer:
            typeof question.userAnswer === "boolean" ? (question.userAnswer ? "Vrai" : "Faux") : "Non repondu"
        };
      }
      case "written": {
        const userAnswer = question.userAnswer ?? "";
        const correct = normalizeText(userAnswer) === normalizeText(question.expectedAnswer);
        if (correct) {
          correctCount += 1;
        }
        return {
          questionId: question.id,
          correct,
          expectedAnswer: question.expectedAnswer,
          givenAnswer: userAnswer
        };
      }
      case "matching": {
        const pairResults = question.pairs.map((pair) => {
          const matchedOptionId = question.userMatches[pair.id];
          const selectedLabel = question.options.find((option) => option.id === matchedOptionId)?.label ?? "";
          return {
            pair,
            selectedLabel,
            correct: selectedLabel === pair.rightLabel
          };
        });
        const correctPairs = pairResults.filter((result) => result.correct).length;
        const correct = correctPairs === question.pairs.length;
        correctCount += correctPairs / Math.max(question.pairs.length, 1);

        return {
          questionId: question.id,
          correct,
          expectedAnswer: question.expectedAnswer,
          givenAnswer: pairResults.map((result) => `${result.pair.leftLabel} -> ${result.selectedLabel}`).join(" | ")
        };
      }
    }
  });

  return {
    score: correctCount / Math.max(session.questions.length, 1),
    correctCount: Math.round(correctCount * 10) / 10,
    totalCount: session.questions.length,
    detail
  };
}
