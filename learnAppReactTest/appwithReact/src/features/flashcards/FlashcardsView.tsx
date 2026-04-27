import { useEffect, useMemo, useState } from "react";
import { useAppDispatch, useAppState } from "../../app/state/AppProvider";
import { findBestSpeechVoice, getStudyLanguageDirection, resolveStudyLanguageCode } from "../../domain/study/languages";
import type { CardFace, StudyCard } from "../../domain/study/models";
import { ProgressBar } from "../../shared/components/ProgressBar";
import { SectionCard } from "../../shared/components/SectionCard";
import { StudyModeNav } from "../study/StudyModeNav";

function speakCardFace(face: CardFace, languageCode: CardFace["languageCode"], voices: SpeechSynthesisVoice[]) {
  if (!face.text || typeof window === "undefined" || !("speechSynthesis" in window)) {
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(face.text);
  const resolvedLanguageCode = resolveStudyLanguageCode(face.text, face.languageCode ?? languageCode);
  const voice = findBestSpeechVoice(voices, resolvedLanguageCode);

  utterance.lang = voice?.lang ?? resolvedLanguageCode;

  if (voice) {
    utterance.voice = voice;
  }

  window.speechSynthesis.speak(utterance);
}

function GearIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 24 24">
      <path
        d="M12 3.75l1.1 2.34 2.57.34.57 2.52 2.16 1.42-.84 2.45 1.3 2.24-1.73 1.91-2.57-.31L12 20.25l-2.56-1.59-2.57.31-1.73-1.91 1.3-2.24-.84-2.45 2.16-1.42.57-2.52 2.57-.34L12 3.75z"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.6"
      />
      <circle cx="12" cy="12" r="3.1" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function FlashcardsView() {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const studySet =
    state.studySets.find((entry) => entry.id === state.flashcards.setId && entry.cards.length > 0) ??
    state.studySets.find((entry) => entry.id === state.selectedSetId && entry.cards.length > 0) ??
    state.studySets.find((entry) => entry.cards.length > 0) ??
    state.studySets.find((entry) => entry.id === state.flashcards.setId) ??
    state.studySets.find((entry) => entry.id === state.selectedSetId) ??
    state.studySets[0];
  const eligibleCards = useMemo(() => {
    if (!studySet) {
      return [];
    }

    return state.flashcards.studyStarredOnly ? studySet.cards.filter((card) => card.isStarred) : studySet.cards;
  }, [state.flashcards.studyStarredOnly, studySet]);
  const order = useMemo(() => {
    if (!eligibleCards.length) {
      return [];
    }

    const eligibleCardIds = new Set(eligibleCards.map((card) => card.id));
    const validOrder = state.flashcards.cardOrder.filter((cardId) => eligibleCardIds.has(cardId));
    return validOrder.length > 0 ? validOrder : eligibleCards.map((card) => card.id);
  }, [eligibleCards, state.flashcards.cardOrder]);
  const eligibleCardsById = useMemo(() => new Map(eligibleCards.map((card) => [card.id, card])), [eligibleCards]);
  const sessionCards = useMemo(
    () => order.map((cardId) => eligibleCardsById.get(cardId)).filter((card): card is StudyCard => Boolean(card)),
    [eligibleCardsById, order]
  );
  const currentIndex = Math.min(state.flashcards.currentIndex, Math.max(order.length - 1, 0));
  const currentCardId = order[currentIndex];
  const currentCard = eligibleCardsById.get(currentCardId);
  const sessionSummary = useMemo(
    () =>
      sessionCards.reduce(
        (summary, card) => {
          const status = state.flashcards.sessionCardStatusById[card.id];

          if (status === "know") {
            summary.known += 1;
          } else if (status === "still_learning") {
            summary.review += 1;
          } else {
            summary.remaining += 1;
          }

          return summary;
        },
        {
          known: 0,
          review: 0,
          remaining: 0
        }
      ),
    [sessionCards, state.flashcards.sessionCardStatusById]
  );
  const reviewCards = useMemo(
    () => sessionCards.filter((card) => state.flashcards.sessionCardStatusById[card.id] === "still_learning"),
    [sessionCards, state.flashcards.sessionCardStatusById]
  );
  const isReviewModalOpen = sessionSummary.remaining === 0 && reviewCards.length > 0;
  const progressLabel = useMemo(
    () => `Carte ${Math.min(currentIndex + 1, Math.max(order.length, 1))} / ${Math.max(order.length, 1)}`,
    [currentIndex, order.length]
  );

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }

    const syncVoices = () => setVoices(window.speechSynthesis.getVoices());
    syncVoices();
    window.speechSynthesis.addEventListener("voiceschanged", syncVoices);

    return () => window.speechSynthesis.removeEventListener("voiceschanged", syncVoices);
  }, []);

  useEffect(() => {
    if (!studySet) {
      return;
    }

    if (state.flashcards.setId !== studySet.id && studySet.cards.length > 0) {
      dispatch({ type: "start_flashcards", setId: studySet.id });
      return;
    }

    if (!eligibleCards.length) {
      return;
    }

    const eligibleCardIds = new Set(eligibleCards.map((card) => card.id));
    const hasInvalidOrder =
      state.flashcards.cardOrder.length === 0 ||
      state.flashcards.cardOrder.some((cardId) => !eligibleCardIds.has(cardId)) ||
      state.flashcards.currentIndex > state.flashcards.cardOrder.length - 1;

    if (hasInvalidOrder) {
      dispatch({ type: "set_flashcards_options", patch: {} });
    }
  }, [
    dispatch,
    eligibleCards,
    state.flashcards.cardOrder,
    state.flashcards.currentIndex,
    state.flashcards.setId,
    studySet
  ]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const activeElement = document.activeElement?.tagName;

      if (activeElement === "INPUT" || activeElement === "TEXTAREA" || activeElement === "SELECT") {
        return;
      }

      if (event.key === "Escape") {
        setShowOptions(false);
        return;
      }

      if (isReviewModalOpen || showOptions) {
        return;
      }

      if (event.key === "ArrowUp" || event.key === " ") {
        event.preventDefault();
        dispatch({ type: "flip_flashcard" });
        return;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        dispatch({ type: "mark_flashcard", sortStatus: "know" });
        return;
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        dispatch({ type: "mark_flashcard", sortStatus: "still_learning" });
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dispatch, isReviewModalOpen, showOptions]);

  if (!studySet) {
    return (
      <SectionCard title="Flashcards" subtitle="Aucune carte disponible">
        <button className="button" onClick={() => dispatch({ type: "open_editor_browser" })} type="button">
          Aller a l'editeur
        </button>
      </SectionCard>
    );
  }

  if (!eligibleCards.length) {
    return (
      <div className="view-grid study-page flashcards-page">
        <StudyModeNav current="flashcards" setId={studySet.id} />

        <section className="flashcards-focus-panel">
          <div className="flashcards-page__heading">
            <span className="eyebrow">Cartes</span>
            <h2>{studySet.title}</h2>
            <p className="muted">
              {state.flashcards.studyStarredOnly
                ? "Le filtre cartes etoilees est actif, mais ce deck n'a encore aucune carte marquee."
                : "Ce deck ne contient pas encore de carte pour lancer une session flashcards."}
            </p>
          </div>

          <div className="deck-empty-state">
            <strong>{state.flashcards.studyStarredOnly ? "Aucune carte etoilee disponible" : "Aucune carte disponible"}</strong>
            <p className="muted">
              {state.flashcards.studyStarredOnly
                ? "Desactive le filtre ou ajoute une etoile a quelques cartes pour reprendre la revision."
                : "Ajoute au moins une carte dans l'editeur pour utiliser ce mode de revision."}
            </p>
            <div className="deck-preview-controls">
              {state.flashcards.studyStarredOnly ? (
                <button
                  className="button button--secondary"
                  onClick={() => dispatch({ type: "set_flashcards_options", patch: { studyStarredOnly: false } })}
                  type="button"
                >
                  Afficher toutes les cartes
                </button>
              ) : null}
              <button className="button" onClick={() => dispatch({ type: "open_editor_browser" })} type="button">
                Aller a l'editeur
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (!currentCard) {
    return (
      <SectionCard title="Flashcards" subtitle="Preparation de la session...">
        <button className="button button--secondary" onClick={() => dispatch({ type: "start_flashcards", setId: studySet.id })} type="button">
          Relancer la session
        </button>
      </SectionCard>
    );
  }

  return (
    <div className="view-grid study-page flashcards-page">
      <StudyModeNav current="flashcards" setId={studySet.id} />

        <div className="flashcards-page__heading">
          <span className="eyebrow">Cartes</span>
          <h2>{studySet.title}</h2>
          <p className="muted">{progressLabel}</p>
          <div className="flashcards-page__status">
            <span className="flashcards-pill">{sessionSummary.review} a revoir</span>
            <span className="flashcards-pill flashcards-pill--good">{sessionSummary.known} connues</span>
            <span className="flashcards-pill flashcards-pill--muted">{sessionSummary.remaining} restantes</span>
          </div>
        </div>

      <section className="flashcards-focus-panel">
        <div className="flashcards-focus-panel__header">
          <div>
            <p className="eyebrow">Carte active</p>
            <h3>{progressLabel}</h3>
          </div>

          <div className="flashcards-focus-panel__actions">
            <button
              className="button button--ghost"
              disabled={!ttsEnabled}
              onClick={() =>
                speakCardFace(
                  state.flashcards.flipped ? currentCard.definition : currentCard.term,
                  state.flashcards.flipped ? studySet.definitionLanguageCode : studySet.termLanguageCode,
                  voices
                )
              }
              type="button"
            >
              Lire
            </button>
            <button className="button button--ghost" onClick={() => setTtsEnabled((current) => !current)} type="button">
              {ttsEnabled ? "TTS ON" : "TTS OFF"}
            </button>
            <button
              aria-expanded={showOptions}
              aria-label="Options des flashcards"
              className={`icon-action-button icon-action-button--icon ${showOptions ? "is-active" : ""}`}
              onClick={() => setShowOptions((current) => !current)}
              type="button"
            >
              <GearIcon className="icon-action" />
            </button>
          </div>
        </div>

        {showOptions ? (
          <div className="flashcards-options-popover">
            <p className="eyebrow">Options</p>

            <label className="flashcards-option-row">
              <input
                type="checkbox"
                checked={state.flashcards.shuffled}
                onChange={(event) => dispatch({ type: "set_flashcards_options", patch: { shuffled: event.target.checked } })}
              />
              <span>
                <strong>Melanger les termes</strong>
                <small>Change l'ordre pour casser l'apprentissage sequentiel.</small>
              </span>
            </label>

            <label className="flashcards-option-row">
              <input
                type="checkbox"
                checked={state.flashcards.studyStarredOnly}
                onChange={(event) => dispatch({ type: "set_flashcards_options", patch: { studyStarredOnly: event.target.checked } })}
              />
              <span>
                <strong>Cartes etoilees</strong>
                <small>Concentre la session uniquement sur les cartes importantes.</small>
              </span>
            </label>

            <label className="flashcards-option-row">
              <input
                type="checkbox"
                checked={state.flashcards.showBothSides}
                onChange={(event) => dispatch({ type: "set_flashcards_options", patch: { showBothSides: event.target.checked } })}
              />
              <span>
                <strong>Afficher les deux faces</strong>
                <small>Utile pour revoir plus vite sans retourner la carte.</small>
              </span>
            </label>

            <div className="flashcards-options-actions">
              <button
                className="button button--secondary flashcards-options-reset"
                onClick={() => {
                  dispatch({ type: "start_flashcards", setId: studySet.id });
                  setShowOptions(false);
                }}
                type="button"
              >
                Redemarrer le mode flashcard
              </button>
            </div>
          </div>
        ) : null}

        <div className={`flashcard-stage flashcard-stage--focus ${state.flashcards.flipped ? "is-flipped" : ""}`}>
          <button
            className={`flashcard ${state.flashcards.showBothSides ? "flashcard--both-sides" : ""}`}
            onClick={() => dispatch({ type: "flip_flashcard" })}
            type="button"
          >
            <div className="flashcard__face flashcard__face--front">
              <span className="eyebrow">Terme</span>
              <strong dir={getStudyLanguageDirection(studySet.termLanguageCode)}>{currentCard.term.text}</strong>
              {state.flashcards.showBothSides ? (
                <p className="flashcard__secondary-face" dir={getStudyLanguageDirection(studySet.definitionLanguageCode)}>
                  {currentCard.definition.text}
                </p>
              ) : null}
            </div>
            <div className="flashcard__face flashcard__face--back">
              <span className="eyebrow">Definition</span>
              <strong dir={getStudyLanguageDirection(studySet.definitionLanguageCode)}>{currentCard.definition.text}</strong>
              {state.flashcards.showBothSides ? (
                <p className="flashcard__secondary-face" dir={getStudyLanguageDirection(studySet.termLanguageCode)}>
                  {currentCard.term.text}
                </p>
              ) : null}
            </div>
          </button>
        </div>

        <div className="flashcards-progress-block">
          <div className="flashcards-progress-row">
            <span>{progressLabel}</span>
            <span>
              {sessionSummary.known} connues · {sessionSummary.review} a revoir · {sessionSummary.remaining} restantes
            </span>
          </div>
          <ProgressBar value={currentIndex + 1} max={Math.max(order.length, 1)} label={progressLabel} />
        </div>

        <div className="flashcards-primary-actions">
          <button className="button button--danger" onClick={() => dispatch({ type: "mark_flashcard", sortStatus: "still_learning" })} type="button">
            A revoir
          </button>
          <button className="button" onClick={() => dispatch({ type: "mark_flashcard", sortStatus: "know" })} type="button">
            Connu
          </button>
        </div>

        <div className="flashcards-secondary-actions">
          <button className="button button--secondary" onClick={() => dispatch({ type: "previous_flashcard" })} type="button">
            Precedent
          </button>
          <button className="button button--secondary" onClick={() => dispatch({ type: "flip_flashcard" })} type="button">
            Retourner
          </button>
          <button className="button button--secondary" onClick={() => dispatch({ type: "next_flashcard" })} type="button">
            Suivant
          </button>
        </div>
      </section>

      {isReviewModalOpen ? (
        <div aria-modal="true" className="dialog-backdrop" role="dialog">
          <div className="dialog-card flashcards-review-dialog" onClick={(event) => event.stopPropagation()}>
            <p className="eyebrow">Recapitulatif</p>
            <h3>Mots a revoir avant la prochaine boucle</h3>
            <p className="muted">
              Tu as termine ce passage. Voici les cartes marquees <strong>A revoir</strong> qui vont etre relancees juste apres.
            </p>

            <div className="flashcards-review-list">
              {reviewCards.map((card) => (
                <div className="flashcards-review-list__item" key={card.id}>
                  <strong>{card.term.text || "Terme vide"}</strong>
                  <small>{card.definition.text || "Definition vide"}</small>
                </div>
              ))}
            </div>

            <div className="dialog-actions">
              <button className="button" onClick={() => dispatch({ type: "continue_flashcards_review" })} type="button">
                Continuer
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
