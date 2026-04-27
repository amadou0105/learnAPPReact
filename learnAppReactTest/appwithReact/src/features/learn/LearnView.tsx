import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useAppDispatch, useAppState } from "../../app/state/AppProvider";
import { selectCurrentSet } from "../../app/state/selectors";
import type { CorrectionLevel, LearnQuestionType, StudyCard } from "../../domain/study/models";
import { evaluateTextAnswer } from "../../domain/study/answerValidation";
import { SectionCard } from "../../shared/components/SectionCard";
import { ProgressBar } from "../../shared/components/ProgressBar";
import { StudyModeNav } from "../study/StudyModeNav";

type LearnFeedbackState = {
  isCorrect: boolean;
  requiresRetype: boolean;
  retypeValue: string;
  submittedValue: string | boolean;
};

const QUESTION_TYPE_META: Record<
  LearnQuestionType,
  {
    label: string;
    hint: string;
  }
> = {
  multiple_choice: {
    label: "Choix multiple",
    hint: "4 propositions, verrouillage apres erreur."
  },
  true_false: {
    label: "Vrai / Faux",
    hint: "Question courte, verification rapide."
  },
  written: {
    label: "Ecrit",
    hint: "Validation avec tolerance configurable."
  },
  flashcard: {
    label: "Cartes",
    hint: "Boucle Connu / A revoir."
  }
};

const CORRECTION_LEVEL_LABELS: Record<CorrectionLevel, string> = {
  flexible: "Flexible",
  moderate: "Modere",
  strict: "Strict"
};

const ANSWER_WITH_LABELS = {
  term: "Repondre par le terme",
  definition: "Repondre par la definition",
  both: "Alterner les deux sens"
} as const;

function GearIcon() {
  return (
    <svg aria-hidden="true" className="icon-action" fill="none" viewBox="0 0 24 24">
      <path
        d="M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6Z"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M19.4 13.2a7.5 7.5 0 0 0 0-2.4l2-1.5-2-3.5-2.4 1a8 8 0 0 0-2-1.2L14.7 3h-5.4L9 5.6a8 8 0 0 0-2 1.2l-2.4-1-2 3.5 2 1.5a7.5 7.5 0 0 0 0 2.4l-2 1.5 2 3.5 2.4-1a8 8 0 0 0 2 1.2l.3 2.6h5.4l.3-2.6a8 8 0 0 0 2-1.2l2.4 1 2-3.5-2-1.5Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

function speakText(value: string) {
  if (!value || typeof window === "undefined" || !("speechSynthesis" in window)) {
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(value);
  utterance.lang = "fr-FR";
  window.speechSynthesis.speak(utterance);
}

function getModePreview(questionTypes: LearnQuestionType[]) {
  return questionTypes.length === 1 && questionTypes[0] === "flashcard" ? "Cartes / tri" : "Series adaptatives";
}

function getQuestionTypeSummary(questionTypes: LearnQuestionType[]) {
  return questionTypes.map((type) => QUESTION_TYPE_META[type].label).join(" + ");
}

export function LearnView() {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const currentSet = selectCurrentSet(state);
  const session = state.learnSession;
  const [answerWith, setAnswerWith] = useState<"term" | "definition" | "both">("both");
  const [questionTypes, setQuestionTypes] = useState<LearnQuestionType[]>(["multiple_choice", "written"]);
  const [studyStarredOnly, setStudyStarredOnly] = useState(false);
  const [shuffle, setShuffle] = useState(true);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [correctionLevel, setCorrectionLevel] = useState<CorrectionLevel>("moderate");
  const [retypeCorrectAnswers, setRetypeCorrectAnswers] = useState(true);
  const [writtenAnswer, setWrittenAnswer] = useState("");
  const [feedback, setFeedback] = useState<LearnFeedbackState | null>(null);
  const [promptStartedAt, setPromptStartedAt] = useState(Date.now());
  const [isFlashcardFlipped, setIsFlashcardFlipped] = useState(false);
  const [isLearnOptionsOpen, setIsLearnOptionsOpen] = useState(false);
  const autoAdvanceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }

    setWrittenAnswer("");
    setFeedback(null);
    setPromptStartedAt(Date.now());
    setIsFlashcardFlipped(false);
  }, [session?.currentQuestion?.id]);

  useEffect(() => {
    return () => {
      if (autoAdvanceTimerRef.current !== null) {
        window.clearTimeout(autoAdvanceTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!session) {
      return;
    }

    setAnswerWith(session.config.answerWith);
    setQuestionTypes(session.config.questionTypes);
    setStudyStarredOnly(session.config.studyStarredOnly);
    setShuffle(session.config.shuffle);
    setTtsEnabled(session.config.ttsEnabled);
    setCorrectionLevel(session.config.correctionLevel);
    setRetypeCorrectAnswers(session.config.retypeCorrectAnswers);
  }, [session?.startedAt]);

  const eligibleCards = useMemo(() => {
    if (!currentSet) {
      return [];
    }

    return studyStarredOnly ? currentSet.cards.filter((card) => card.isStarred) : currentSet.cards;
  }, [currentSet, studyStarredOnly]);

  const selectedQuestionTypes = useMemo(
    () => questionTypes.map((type) => QUESTION_TYPE_META[type]),
    [questionTypes]
  );

  function toggleQuestionType(type: LearnQuestionType) {
    if (type === "flashcard") {
      setQuestionTypes(["flashcard"]);
      return;
    }

    if (questionTypes.includes("flashcard")) {
      setQuestionTypes([type]);
      return;
    }

    if (questionTypes.includes(type)) {
      const nextQuestionTypes = questionTypes.filter((entry) => entry !== type);
      setQuestionTypes(nextQuestionTypes.length === 0 ? ["multiple_choice"] : nextQuestionTypes);
      return;
    }

    setQuestionTypes([...questionTypes, type]);
  }

  function startLearnSession(options?: { resetSessionProgress?: boolean }) {
    dispatch({
      type: "start_learn",
      resetSessionProgress: options?.resetSessionProgress ?? true,
      config: {
        goal: "solid_understanding",
        answerWith,
        questionTypes,
        studyStarredOnly,
        shuffle,
        gradingMode: "standard",
        correctionLevel,
        ttsEnabled,
        retypeCorrectAnswers
      }
    });
  }

  function restartLearnFromOptions() {
    startLearnSession({ resetSessionProgress: true });
    setIsLearnOptionsOpen(false);
  }

  function applyLearnOptions() {
    startLearnSession();
    setIsLearnOptionsOpen(false);
  }

  if (!currentSet) {
    return (
      <SectionCard title="Learn" subtitle="Aucun deck disponible">
        <p className="muted">Ajoute d'abord un deck dans l'editeur ou ouvre ta bibliotheque pour en selectionner un.</p>
        <div className="inline-actions">
          <button className="button" onClick={() => dispatch({ type: "set_view", view: "library" })} type="button">
            Ouvrir la bibliotheque
          </button>
          <button className="button button--secondary" onClick={() => dispatch({ type: "open_editor_browser" })} type="button">
            Aller a l'editeur
          </button>
        </div>
      </SectionCard>
    );
  }

  if (!session || session.setId !== currentSet.id) {
    return (
      <div className="view-grid study-page learn-page learn-page--setup">
        <StudyModeNav current="learn" setId={currentSet.id} />

        <section className="learn-setup-shell">
          <section className="study-panel learn-setup-panel">
            <div className="learn-heading">
              <div>
                <p className="eyebrow">Session Learn</p>
                <h2>Prepare ta revision avant de lancer la boucle</h2>
                <p className="muted">
                  Ici tu regles le sens des questions, les formats actifs, la correction et les options de progression.
                </p>
              </div>
              <div className="learn-heading__badge">
                <span>Deck</span>
                <strong>{currentSet.title}</strong>
              </div>
            </div>

            <div className="learn-overview-grid">
              <article className="learn-overview-card">
                <span className="eyebrow">Pool</span>
                <strong>{eligibleCards.length} cartes prêtes</strong>
                <p className="muted">
                  {studyStarredOnly
                    ? "Le filtre etoiles est actif: seules les cartes marquees comptent."
                    : "Toutes les cartes non maitrisees peuvent entrer dans la session."}
                </p>
              </article>
              <article className="learn-overview-card">
                <span className="eyebrow">Moteur</span>
                <strong>{getModePreview(questionTypes)}</strong>
                <p className="muted">
                  {questionTypes.length === 1 && questionTypes[0] === "flashcard"
                    ? "Mode auto-evaluation sans scheduler de series."
                    : "Series de 10 avec retours S+1 / S+2 apres erreur."}
                </p>
              </article>
              <article className="learn-overview-card">
                <span className="eyebrow">Formats</span>
                <strong>{getQuestionTypeSummary(questionTypes)}</strong>
                <p className="muted">Tu peux mixer les formats ou forcer uniquement les cartes.</p>
              </article>
            </div>

            <div className="learn-config-stack">
              <section className="learn-config-section">
                <div className="learn-config-section__header">
                  <div>
                    <p className="eyebrow">Direction</p>
                    <h3>Dans quel sens dois-tu repondre ?</h3>
                  </div>
                  <small className="muted">Le sens reste stable pendant la question.</small>
                </div>
                <div className="study-chip-row">
                  {(["term", "definition", "both"] as const).map((value) => (
                    <button
                      className={`study-chip ${answerWith === value ? "is-active" : ""}`}
                      key={value}
                      onClick={() => setAnswerWith(value)}
                      type="button"
                    >
                      {ANSWER_WITH_LABELS[value]}
                    </button>
                  ))}
                </div>
              </section>

              <section className="learn-config-section">
                <div className="learn-config-section__header">
                  <div>
                    <p className="eyebrow">Formats</p>
                    <h3>Quels types de questions veux-tu activer ?</h3>
                  </div>
                  <small className="muted">`Cartes` seule active la boucle Connu / A revoir.</small>
                </div>
                <div className="learn-question-type-grid">
                  {(["multiple_choice", "true_false", "written", "flashcard"] as const).map((type) => (
                    <button
                      className={`learn-type-card ${questionTypes.includes(type) ? "is-active" : ""}`}
                      key={type}
                      onClick={() => toggleQuestionType(type)}
                      type="button"
                    >
                      <strong>{QUESTION_TYPE_META[type].label}</strong>
                      <span>{QUESTION_TYPE_META[type].hint}</span>
                    </button>
                  ))}
                </div>
              </section>

              <section className="learn-config-section">
                <div className="learn-config-section__header">
                  <div>
                    <p className="eyebrow">Correction</p>
                    <h3>Quel niveau de tolerance veux-tu appliquer ?</h3>
                  </div>
                  <small className="muted">Seulement pour les questions ecrites.</small>
                </div>
                <div className="learn-correction-grid">
                  {(["flexible", "moderate", "strict"] as const).map((value) => (
                    <button
                      className={`learn-correction-card ${correctionLevel === value ? "is-active" : ""}`}
                      key={value}
                      onClick={() => setCorrectionLevel(value)}
                      type="button"
                    >
                      <strong>{CORRECTION_LEVEL_LABELS[value]}</strong>
                      <span>
                        {value === "flexible"
                          ? "Accepte plus de variations."
                          : value === "moderate"
                            ? "Tolere les petites erreurs."
                            : "Demande une reponse quasi exacte."}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            </div>

            <section className="learn-options-panel">
              <div className="learn-config-section__header">
                <div>
                  <p className="eyebrow">Options</p>
                  <h3>Affinage de la session</h3>
                </div>
              </div>
              <div className="study-option-list">
                <label className="study-toggle">
                  <input type="checkbox" checked={shuffle} onChange={(event) => setShuffle(event.target.checked)} />
                  <span>
                    <strong>Melanger les termes</strong>
                    <small>Evite l'apprentissage purement sequentiel.</small>
                  </span>
                </label>

                <label className="study-toggle">
                  <input type="checkbox" checked={studyStarredOnly} onChange={(event) => setStudyStarredOnly(event.target.checked)} />
                  <span>
                    <strong>Cartes etoilees uniquement</strong>
                    <small>Concentre la session sur tes cartes prioritaires.</small>
                  </span>
                </label>

                <label className="study-toggle">
                  <input type="checkbox" checked={ttsEnabled} onChange={(event) => setTtsEnabled(event.target.checked)} />
                  <span>
                    <strong>Synthese vocale</strong>
                    <small>Ajoute un bouton de lecture pendant la session.</small>
                  </span>
                </label>

                <label className="study-toggle">
                  <input
                    type="checkbox"
                    checked={retypeCorrectAnswers}
                    onChange={(event) => setRetypeCorrectAnswers(event.target.checked)}
                  />
                  <span>
                    <strong>Retaper la bonne reponse</strong>
                    <small>Apres une erreur ecrite, tu dois confirmer la bonne reponse.</small>
                  </span>
                </label>
              </div>
            </section>

            <div className="learn-setup-footer">
              <div className="learn-setup-summary">
                <div>
                  <span className="eyebrow">Resume</span>
                  <strong>{eligibleCards.length === 0 ? "Aucune carte eligible" : `${eligibleCards.length} cartes peuvent entrer en session`}</strong>
                </div>
                <p className="muted">
                  {eligibleCards.length === 0
                    ? "Ton filtre actuel ne laisse aucune carte disponible pour cette nouvelle session."
                    : `Direction: ${ANSWER_WITH_LABELS[answerWith]}. Types: ${selectedQuestionTypes.map((item) => item.label).join(", ")}.`}
                </p>
              </div>
              <div className="study-panel__actions">
                <button className="button" disabled={eligibleCards.length === 0} onClick={() => startLearnSession()} type="button">
                  Demarrer la session Learn
                </button>
              </div>
            </div>
          </section>

          <aside className="learn-setup-side">
            <div className="study-note-card">
              <strong>Comment la progression marche</strong>
              <small>Une bonne reponse du premier coup maitrise la carte tout de suite.</small>
              <small>Une erreur la reprogramme dans les deux series suivantes.</small>
            </div>
            <div className="study-note-card">
              <strong>Quand choisir le mode Cartes</strong>
              <small>Si tu veux simplement trier vite en `Connu` / `A revoir`, active seulement `Cartes`.</small>
            </div>
            <div className="study-note-card">
              <strong>Configuration actuelle</strong>
              <small>{ANSWER_WITH_LABELS[answerWith]}</small>
              <small>{CORRECTION_LEVEL_LABELS[correctionLevel]}</small>
              <small>{ttsEnabled ? "Synthese vocale active" : "Synthese vocale inactive"}</small>
            </div>
          </aside>
        </section>
      </div>
    );
  }

  if (session.completed) {
    const masteredCount = Object.values(session.cardStates).filter((cardState) => cardState.mastered).length;
    const score = session.totalAnswered === 0 ? 0 : Math.round((session.correctCount / session.totalAnswered) * 100);

    return (
      <div className="view-grid study-page learn-page learn-page--complete">
        <StudyModeNav current="learn" setId={currentSet.id} />

        <section className="study-panel learn-complete-panel">
          <div className="learn-complete-score">
            <span className="eyebrow">Session terminee</span>
            <strong>{score}%</strong>
            <p className="muted">
              {session.correctCount}/{session.totalAnswered} bonnes reponses pendant cette session.
            </p>
          </div>

          <div className="study-metric-grid">
            <article className="study-mini-metric">
              <span>Cartes maitrisees</span>
              <strong>{masteredCount}</strong>
            </article>
            <article className="study-mini-metric">
              <span>Series parcourues</span>
              <strong>{session.currentSeriesIndex + 1}</strong>
            </article>
            <article className="study-mini-metric">
              <span>Mode</span>
              <strong>{session.mode === "flashcard" ? "Cartes" : "Series"}</strong>
            </article>
          </div>

          <div className="learn-complete-actions">
            <button className="button" onClick={() => startLearnSession()} type="button">
              Relancer une session
            </button>
            <button className="button button--secondary" onClick={() => dispatch({ type: "set_view", view: "set_detail" })} type="button">
              Retour au deck
            </button>
          </div>
        </section>
      </div>
    );
  }

  const activeSession = session;
  const activeQuestion = activeSession.currentQuestion;

  if (!activeQuestion && activeSession.pendingSeriesSummary) {
    const cardById = new Map(currentSet.cards.map((card) => [card.id, card]));
    const masteredCards = activeSession.pendingSeriesSummary.masteredCardIds
      .map((cardId) => cardById.get(cardId))
      .filter((card): card is StudyCard => Boolean(card));
    const reviewCards = activeSession.pendingSeriesSummary.reviewCardIds
      .map((cardId) => cardById.get(cardId))
      .filter((card): card is StudyCard => Boolean(card));

    return (
      <div className="view-grid study-page learn-page learn-page--active learn-page--minimal">
        <StudyModeNav current="learn" setId={currentSet.id} />

        <section className="learn-series-recap">
          <div className="learn-series-recap__hero">
            <p className="eyebrow">Fin de serie {activeSession.pendingSeriesSummary.seriesIndex + 1}</p>
            <h2>Recapitulatif de cette serie</h2>
            <p className="muted">
              Les cartes réussies du premier coup passent directement en maitrise. Les cartes ratees restent a consolider avec deux retours
              programmes.
            </p>
          </div>

          <div className="learn-series-recap__grid">
            <article className="learn-series-column learn-series-column--mastered">
              <div className="learn-series-column__header">
                <span className="eyebrow">Maitrisees</span>
                <strong>{masteredCards.length}</strong>
              </div>
              {masteredCards.length === 0 ? (
                <p className="muted">Aucune carte maitrisee dans cette serie.</p>
              ) : (
                <div className="learn-series-list">
                  {masteredCards.map((card) => (
                    <div className="learn-series-list__item" key={card.id}>
                      <strong>{card.term.text}</strong>
                      <small>{card.definition.text}</small>
                    </div>
                  ))}
                </div>
              )}
            </article>

            <article className="learn-series-column learn-series-column--review">
              <div className="learn-series-column__header">
                <span className="eyebrow">A revoir</span>
                <strong>{reviewCards.length}</strong>
              </div>
              {reviewCards.length === 0 ? (
                <p className="muted">Rien a consolider pour cette serie.</p>
              ) : (
                <div className="learn-series-list">
                  {reviewCards.map((card) => (
                    <div className="learn-series-list__item" key={card.id}>
                      <strong>{card.term.text}</strong>
                      <small>{card.definition.text}</small>
                    </div>
                  ))}
                </div>
              )}
            </article>
          </div>

          <div className="learn-series-recap__actions">
            <button className="button" onClick={() => dispatch({ type: "continue_learn_series" })} type="button">
              Continuer
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (!activeQuestion) {
    return (
      <div className="view-grid study-page learn-page">
        <StudyModeNav current="learn" setId={currentSet.id} />
        <SectionCard title="Learn" subtitle="Session incomplete">
          <p className="muted">La question en cours n'a pas pu etre chargee correctement. Tu peux relancer une session propre.</p>
          <div className="study-panel__actions">
            <button className="button" onClick={() => startLearnSession()} type="button">
              Relancer Learn
            </button>
            <button className="button button--ghost" onClick={() => dispatch({ type: "set_view", view: "set_detail" })} type="button">
              Retour au deck
            </button>
          </div>
        </SectionCard>
      </div>
    );
  }

  const displayedCardStates =
    feedback && activeQuestion
      ? {
          ...activeSession.cardStates,
          [activeQuestion.cardId]: feedback.isCorrect
            ? (() => {
                const currentCardState = activeSession.cardStates[activeQuestion.cardId] ?? {
                  mastered: false,
                  pendingSuccesses: 0
                };
                const remainingSuccesses = Math.max(0, currentCardState.pendingSuccesses - 1);
                return {
                  mastered: remainingSuccesses === 0,
                  pendingSuccesses: remainingSuccesses
                };
              })()
            : {
                mastered: false,
                pendingSuccesses: 2
              }
        }
      : activeSession.cardStates;
  const totalCards = Object.keys(displayedCardStates).length;
  const masteredCount = Object.values(displayedCardStates).filter((cardState) => cardState.mastered).length;
  const currentSeriesSize = Math.max(activeSession.currentSeriesCardIds.length, 1);
  const currentSeriesSlot = Math.min(activeSession.currentSeriesPosition + 1, currentSeriesSize);
  const reviewSeriesCount = Math.max(
    activeSession.baseSeriesCardIds.length,
    ...Object.keys(activeSession.scheduledReviewCardIds).map((value) => Number(value) + 1),
    activeSession.currentSeriesIndex + 1
  );
  const pendingReviewCount = Object.values(displayedCardStates).filter((cardState) => cardState.pendingSuccesses > 0 && !cardState.mastered).length;
  const remainingCards = Math.max(totalCards - masteredCount, 0);
  const canContinue =
    !feedback?.requiresRetype || evaluateTextAnswer(activeQuestion.expectedAnswer, feedback.retypeValue, "strict").isCorrect;

  function commitAnswer(overrideCorrect?: boolean) {
    if (!feedback) {
      return;
    }

    dispatch({
      type: "answer_learn",
      value: feedback.submittedValue,
      responseMs: Date.now() - promptStartedAt,
      overrideCorrect: overrideCorrect ?? feedback.isCorrect
    });
  }

  function showFeedback(nextFeedback: LearnFeedbackState) {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }

    setFeedback(nextFeedback);

    if (!nextFeedback.isCorrect || nextFeedback.requiresRetype) {
      return;
    }

    const responseMs = Date.now() - promptStartedAt;
    autoAdvanceTimerRef.current = window.setTimeout(() => {
      dispatch({
        type: "answer_learn",
        value: nextFeedback.submittedValue,
        responseMs,
        overrideCorrect: true
      });
      autoAdvanceTimerRef.current = null;
    }, 2500);
  }

  function handleWrittenSubmit(submittedValue: string) {
    if (!activeQuestion) {
      return;
    }

    const evaluation = evaluateTextAnswer(activeQuestion.expectedAnswer, submittedValue, activeSession.config.correctionLevel);

    showFeedback({
      isCorrect: evaluation.isCorrect,
      requiresRetype: !evaluation.isCorrect && activeSession.config.retypeCorrectAnswers,
      retypeValue: "",
      submittedValue
    });
  }

  function handleDontKnow() {
    if (!activeQuestion) {
      return;
    }

    showFeedback({
      isCorrect: false,
      requiresRetype: activeQuestion.type === "written" && activeSession.config.retypeCorrectAnswers,
      retypeValue: "",
      submittedValue: "__dont_know__"
    });
  }

  function handleLearnShortcut(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.metaKey || event.ctrlKey || event.altKey || isLearnOptionsOpen) {
      return;
    }

    const target = event.target as HTMLElement;
    if (target.closest(".learn-options-drawer")) {
      return;
    }

    if (feedback) {
      if (feedback.isCorrect) {
        return;
      }

      if (!canContinue) {
        return;
      }

      event.preventDefault();
      commitAnswer();
      return;
    }

    if (activeQuestion?.type === "written" && writtenAnswer.trim()) {
      event.preventDefault();
      handleWrittenSubmit(writtenAnswer);
    }
  }

  return (
    <div className="view-grid study-page learn-page learn-page--active learn-page--minimal" onKeyDownCapture={handleLearnShortcut}>
      <StudyModeNav current="learn" setId={currentSet.id} />

      <section className="learn-focus-shell">
        <header className="learn-focus-topbar">
          <div className="learn-focus-title">
            <span className="learn-focus-counter">
              {masteredCount}/{Math.max(totalCards, 1)}
            </span>
            <div>
              <p className="eyebrow">Learn en cours</p>
              <h2>{currentSet.title}</h2>
            </div>
          </div>

          <div className="learn-focus-actions">
            {activeSession.config.ttsEnabled ? (
              <button className="button button--ghost" onClick={() => speakText(activeQuestion.prompt)} type="button">
                Lire
              </button>
            ) : null}
            <button
              aria-expanded={isLearnOptionsOpen}
              aria-label="Ouvrir les options Learn"
              className="icon-button"
              onClick={() => setIsLearnOptionsOpen((current) => !current)}
              type="button"
            >
              <GearIcon />
            </button>
          </div>
        </header>

        <ProgressBar max={Math.max(totalCards, 1)} value={masteredCount} />

        <section className="learn-focus-card">
          <header className="learn-focus-card__header">
            <div>
              <p className="eyebrow">{QUESTION_TYPE_META[activeQuestion.type].label}</p>
              <h3>{activeQuestion.type === "true_false" ? activeQuestion.statement : activeQuestion.prompt}</h3>
            </div>
            <div className="learn-focus-meta">
              <span>{activeSession.mode === "flashcard" ? "Cartes" : `Serie ${activeSession.currentSeriesIndex + 1}`}</span>
              <span>{activeQuestion.direction === "term_to_definition" ? "Terme -> definition" : "Definition -> terme"}</span>
            </div>
          </header>

          <div className="learn-question-stage learn-question-stage--minimal">
            {activeQuestion.type === "multiple_choice" ? (
              <div className="option-grid">
                {activeQuestion.options.map((option) => {
                  const isSubmitted = feedback !== null;
                  const isCorrectChoice = feedback && option.id === activeQuestion.correctOptionId;
                  const isWrongChoice = feedback && option.id === feedback.submittedValue && !feedback.isCorrect;

                  return (
                    <button
                      className={`option-card ${isCorrectChoice ? "is-correct" : ""} ${isWrongChoice ? "is-wrong" : ""}`}
                      disabled={isSubmitted}
                      key={option.id}
                      onClick={() =>
                        showFeedback({
                          isCorrect: option.id === activeQuestion.correctOptionId,
                          requiresRetype: false,
                          retypeValue: "",
                          submittedValue: option.id
                        })
                      }
                      type="button"
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {activeQuestion.type === "true_false" ? (
              <div className="option-grid option-grid--two">
                {[
                  { label: "Vrai", value: true },
                  { label: "Faux", value: false }
                ].map((option) => {
                  const isSubmitted = feedback !== null;
                  const isCorrectChoice = feedback && option.value === activeQuestion.isTrue;
                  const isWrongChoice = feedback && option.value === feedback.submittedValue && !feedback.isCorrect;

                  return (
                    <button
                      className={`option-card ${isCorrectChoice ? "is-correct" : ""} ${isWrongChoice ? "is-wrong" : ""}`}
                      disabled={isSubmitted}
                      key={option.label}
                      onClick={() =>
                        showFeedback({
                          isCorrect: option.value === activeQuestion.isTrue,
                          requiresRetype: false,
                          retypeValue: "",
                          submittedValue: option.value
                        })
                      }
                      type="button"
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            ) : null}

            {activeQuestion.type === "written" ? (
              <div className="learn-written-block">
                <textarea
                  disabled={feedback !== null}
                  placeholder="Ecris ta reponse ici"
                  rows={4}
                  value={writtenAnswer}
                  onChange={(event) => setWrittenAnswer(event.target.value)}
                />
                <div className="study-panel__actions">
                  <button className="button button--ghost" disabled={feedback !== null} onClick={handleDontKnow} type="button">
                    Je ne sais pas
                  </button>
                  <button className="button" disabled={feedback !== null || !writtenAnswer.trim()} onClick={() => handleWrittenSubmit(writtenAnswer)} type="button">
                    Valider
                  </button>
                </div>
              </div>
            ) : null}

            {activeQuestion.type === "flashcard" ? (
              <div className="study-flashcard-loop">
                <div className={`flashcard-stage ${isFlashcardFlipped ? "is-flipped" : ""}`}>
                  <button className="flashcard" onClick={() => setIsFlashcardFlipped((current) => !current)} type="button">
                    <div className="flashcard__face flashcard__face--front">
                      <span className="eyebrow">Face 1</span>
                      <strong>{activeQuestion.prompt}</strong>
                      <p>Clique pour retourner la carte.</p>
                    </div>
                    <div className="flashcard__face flashcard__face--back">
                      <span className="eyebrow">Face 2</span>
                      <strong>{activeQuestion.expectedAnswer}</strong>
                      <p>Choisis ensuite Connu ou A revoir.</p>
                    </div>
                  </button>
                </div>

                <div className="flashcard-actions">
                  <button
                    className="button button--danger"
                    onClick={() =>
                      dispatch({
                        type: "answer_learn",
                        value: "still_learning",
                        responseMs: Date.now() - promptStartedAt
                      })
                    }
                    type="button"
                  >
                    A revoir
                  </button>
                  <button
                    className="button"
                    onClick={() =>
                      dispatch({
                        type: "answer_learn",
                        value: "know",
                        responseMs: Date.now() - promptStartedAt
                      })
                    }
                    type="button"
                  >
                    Connu
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          {feedback ? (
            <div className={`study-feedback-card learn-focus-feedback ${feedback.isCorrect ? "is-good" : "is-bad"}`}>
              <strong>{feedback.isCorrect ? "Bonne reponse" : "A revoir"}</strong>
              {!feedback.isCorrect ? <span>Reponse attendue : {activeQuestion.expectedAnswer}</span> : null}

              {feedback.requiresRetype ? (
                <div className="study-retype-row">
                  <label className="field">
                    <span>Retape la bonne reponse</span>
                    <input value={feedback.retypeValue} onChange={(event) => setFeedback({ ...feedback, retypeValue: event.target.value })} />
                  </label>
                </div>
              ) : null}

              {!feedback.isCorrect ? (
                <div className="study-panel__actions">
                  {activeQuestion.type === "written" ? (
                    <button className="button button--ghost" onClick={() => commitAnswer(true)} type="button">
                      J'avais raison
                    </button>
                  ) : null}
                  <button className="button" disabled={!canContinue} onClick={() => commitAnswer()} type="button">
                    Continuer
                  </button>
                </div>
              ) : (
                <p className="muted learn-auto-advance-note">Question suivante dans 2.5 secondes.</p>
              )}
            </div>
          ) : null}

          <footer className="learn-focus-footer">
            <span>
              Carte {currentSeriesSlot}/{currentSeriesSize}
            </span>
            <span>{remainingCards} restantes</span>
            <span>{pendingReviewCount} a consolider</span>
          </footer>
        </section>

        {isLearnOptionsOpen ? (
          <aside className="learn-options-drawer" aria-label="Options Learn">
            <header className="learn-options-drawer__header">
              <div>
                <p className="eyebrow">Options</p>
                <h3>Reglages Learn</h3>
              </div>
              <button className="button button--ghost" onClick={() => setIsLearnOptionsOpen(false)} type="button">
                Fermer
              </button>
            </header>

            <div className="learn-options-quick-row">
              <button className={`learn-option-pill ${shuffle ? "is-active" : ""}`} onClick={() => setShuffle((current) => !current)} type="button">
                Melanger
              </button>
              <button
                className={`learn-option-pill ${studyStarredOnly ? "is-active" : ""}`}
                onClick={() => setStudyStarredOnly((current) => !current)}
                type="button"
              >
                Etoiles
              </button>
              <button className={`learn-option-pill ${ttsEnabled ? "is-active" : ""}`} onClick={() => setTtsEnabled((current) => !current)} type="button">
                Sons
              </button>
            </div>

            <section className="learn-options-section">
              <strong>Types de questions</strong>
              {(["multiple_choice", "true_false", "written", "flashcard"] as const).map((type) => (
                <button className="learn-options-row" key={type} onClick={() => toggleQuestionType(type)} type="button">
                  <span>{QUESTION_TYPE_META[type].label}</span>
                  <span className={`learn-option-switch ${questionTypes.includes(type) ? "is-active" : ""}`} />
                </button>
              ))}
            </section>

            <section className="learn-options-section">
              <strong>Reponse</strong>
              {(["term", "definition", "both"] as const).map((value) => (
                <button className="learn-options-row" key={value} onClick={() => setAnswerWith(value)} type="button">
                  <span>{ANSWER_WITH_LABELS[value]}</span>
                  <span className={`learn-option-dot ${answerWith === value ? "is-active" : ""}`} />
                </button>
              ))}
            </section>

            <section className="learn-options-section">
              <strong>Correction</strong>
              {(["flexible", "moderate", "strict"] as const).map((value) => (
                <button className="learn-options-row" key={value} onClick={() => setCorrectionLevel(value)} type="button">
                  <span>{CORRECTION_LEVEL_LABELS[value]}</span>
                  <span className={`learn-option-dot ${correctionLevel === value ? "is-active" : ""}`} />
                </button>
              ))}
              <button className="learn-options-row" onClick={() => setRetypeCorrectAnswers((current) => !current)} type="button">
                <span>Retape apres erreur</span>
                <span className={`learn-option-switch ${retypeCorrectAnswers ? "is-active" : ""}`} />
              </button>
            </section>

            <footer className="learn-options-drawer__footer">
              <button className="button button--ghost learn-options-restart" onClick={restartLearnFromOptions} type="button">
                Redemarrer le mode Learn
              </button>
              <button className="button" disabled={eligibleCards.length === 0} onClick={applyLearnOptions} type="button">
                Enregistrer
              </button>
            </footer>
          </aside>
        ) : null}
      </section>
    </div>
  );
}
