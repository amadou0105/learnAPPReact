import { useEffect, useState } from "react";
import type { ProgressStatus, StudyCard } from "../../domain/study/models";
import { useAppDispatch, useAppState } from "../../app/state/AppProvider";
import {
  selectCurrentSet,
  selectLastStudiedAt,
  selectProgressForSet,
  selectSetSummary
} from "../../app/state/selectors";
import { PencilIcon, StarIcon, StarOutlineIcon } from "../../shared/components/ActionIcons";
import { SectionCard } from "../../shared/components/SectionCard";
import { StatusPill } from "../../shared/components/StatusPill";
import { formatDateLabel, formatDateTime, formatPercent } from "../../shared/utils/format";

const STATUS_SECTIONS: Array<{
  status: ProgressStatus;
  title: string;
  description: string;
  emptyState: string;
}> = [
  {
    status: "still_learning",
    title: "A revoir",
    description: "Les cartes qui meritent une nouvelle session rapidement.",
    emptyState: "Aucune carte en reprise pour le moment."
  },
  {
    status: "not_studied",
    title: "Pas encore etudiees",
    description: "Les cartes que tu n'as pas encore touchees dans ce deck.",
    emptyState: "Toutes les cartes ont deja ete vues au moins une fois."
  },
  {
    status: "mastered",
    title: "Masterisees",
    description: "Les cartes qui semblent deja bien ancrees localement.",
    emptyState: "Aucune carte n'est encore consideree comme maitrisee."
  }
];

export function SetDetailView() {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const currentSet = selectCurrentSet(state);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [showDefinition, setShowDefinition] = useState(false);

  useEffect(() => {
    setPreviewIndex(0);
    setShowDefinition(false);
  }, [currentSet?.id]);

  if (!currentSet) {
    return (
      <SectionCard title="Deck" subtitle="Aucun deck ouvert">
        <div className="inline-actions">
          <button className="button" onClick={() => dispatch({ type: "set_view", view: "library" })}>
            Retour a la bibliotheque
          </button>
          <button className="button button--secondary" onClick={() => dispatch({ type: "open_editor_browser" })}>
            Aller a l'editeur
          </button>
        </div>
      </SectionCard>
    );
  }

  const studySet = currentSet;
  const progressByCard = selectProgressForSet(state, studySet.id);
  const summary = selectSetSummary(state, studySet.id);
  const lastStudiedAt = selectLastStudiedAt(state, studySet.id);
  const lastSession = state.history.find((entry) => entry.setId === studySet.id);
  const averageRecall =
    studySet.cards.reduce((total, card) => total + (progressByCard[card.id]?.recallProbability ?? 0), 0) /
    Math.max(studySet.cards.length, 1);

  const cardsByStatus = studySet.cards.reduce<Record<ProgressStatus, Array<{ card: StudyCard; index: number }>>>(
    (groups, card, index) => {
      const status = progressByCard[card.id]?.status ?? "not_studied";
      groups[status].push({ card, index });
      return groups;
    },
    {
      not_studied: [],
      still_learning: [],
      mastered: []
    }
  );

  const safePreviewIndex = studySet.cards.length === 0 ? 0 : Math.min(previewIndex, studySet.cards.length - 1);
  const previewCard = studySet.cards[safePreviewIndex];

  function openSetView(view: "learn" | "test" | "stats" | "ai") {
    dispatch({ type: "set_selected_set", setId: studySet.id });
    dispatch({ type: "set_view", view });
  }

  function changePreview(step: number) {
    if (studySet.cards.length === 0) {
      return;
    }

    setPreviewIndex((current) => (current + step + studySet.cards.length) % studySet.cards.length);
    setShowDefinition(false);
  }

  return (
    <div className="deck-detail">
      <section className="deck-hero-card">
        <div className="deck-hero-card__copy">
          <span className="eyebrow">Deck ouvert</span>
          <h1>{studySet.title}</h1>
          <p className="deck-hero-card__description">
            {studySet.description || "Ce deck est pret a etre revise, teste ou enrichi."}
          </p>
          <div className="deck-meta-row">
            <span>{studySet.cards.length} cartes</span>
            <span>Cree le {formatDateLabel(studySet.createdAt)}</span>
            <span>Maj le {formatDateLabel(studySet.updatedAt)}</span>
            <span>{lastStudiedAt ? `Etudie le ${formatDateLabel(lastStudiedAt)}` : "Pas encore etudie"}</span>
          </div>
          <div className="tag-row">
            {studySet.tags.length > 0 ? (
              studySet.tags.map((tag) => (
                <span className="tag tag--dark" key={tag}>
                  {tag}
                </span>
              ))
            ) : (
              <span className="tag tag--dark">sans tag</span>
            )}
          </div>
        </div>

        <div className="deck-hero-card__stats">
          <article className="deck-hero-stat">
            <span>A revoir</span>
            <strong>{summary.stillLearning + summary.notStudied}</strong>
          </article>
          <article className="deck-hero-stat">
            <span>Mastered</span>
            <strong>{summary.mastered}</strong>
          </article>
          <article className="deck-hero-stat">
            <span>Rappel moyen</span>
            <strong>{formatPercent(averageRecall)}</strong>
          </article>
          <div className="inline-actions">
            <button className="button" onClick={() => dispatch({ type: "start_flashcards", setId: studySet.id })}>
              Etudier maintenant
            </button>
            <button className="button button--secondary" onClick={() => dispatch({ type: "open_editor_set", setId: studySet.id })}>
              Modifier
            </button>
          </div>
        </div>
      </section>

      <section className="deck-mode-grid">
        <button className="deck-mode-card deck-mode-card--primary" onClick={() => dispatch({ type: "start_flashcards", setId: studySet.id })}>
          <span className="eyebrow">Cartes</span>
          <strong>Flashcards</strong>
          <p>Retourne les cartes et reprends rapidement ta revision.</p>
        </button>
        <button className="deck-mode-card" onClick={() => openSetView("learn")}>
          <span className="eyebrow">Apprendre</span>
          <strong>Learn</strong>
          <p>Questions adaptatives, progression par tours et suivi local.</p>
        </button>
        <button className="deck-mode-card" onClick={() => openSetView("test")}>
          <span className="eyebrow">Test</span>
          <strong>Evaluation</strong>
          <p>Genere un test configurable avec score final.</p>
        </button>
        <button className="deck-mode-card" onClick={() => openSetView("stats")}>
          <span className="eyebrow">Progression</span>
          <strong>Stats locales</strong>
          <p>Visualise tes records, ton historique et chaque statut de carte.</p>
        </button>
        <button className="deck-mode-card" onClick={() => dispatch({ type: "open_editor_set", setId: studySet.id })}>
          <span className="eyebrow">Edition</span>
          <strong>Modifier le deck</strong>
          <p>Ajuste les cartes, les tags et l'organisation du contenu.</p>
        </button>
        <button className="deck-mode-card" onClick={() => openSetView("ai")}>
          <span className="eyebrow">Assistant</span>
          <strong>Outils IA</strong>
          <p>Magic Notes, Explain et generation de pratique a partir de tes notes.</p>
        </button>
      </section>

      <section className="deck-study-layout">
        <div className="deck-preview-panel">
          <div className="deck-preview-panel__header">
            <div>
              <span className="eyebrow">Apercu rapide</span>
              <h3>Carte de revision</h3>
            </div>
            <small>{previewCard ? `Carte ${safePreviewIndex + 1}/${studySet.cards.length}` : "Aucune carte"}</small>
          </div>

          {previewCard ? (
            <>
              <button className={`deck-preview-card ${showDefinition ? "is-flipped" : ""}`} onClick={() => setShowDefinition((value) => !value)}>
                <span className="deck-preview-card__label">{showDefinition ? "Definition" : "Terme"}</span>
                <strong>{showDefinition ? previewCard.definition.text || "Definition vide" : previewCard.term.text || "Terme vide"}</strong>
                <p>{showDefinition ? previewCard.term.text || "Terme vide" : previewCard.definition.text || "Definition vide"}</p>
              </button>

              <div className="deck-preview-controls">
                <button className="button button--secondary" onClick={() => changePreview(-1)}>
                  Precedent
                </button>
                <button className="button" onClick={() => setShowDefinition((value) => !value)}>
                  Retourner
                </button>
                <button className="button button--secondary" onClick={() => changePreview(1)}>
                  Suivant
                </button>
              </div>
            </>
          ) : (
            <div className="deck-empty-state">
              <p className="muted">Ce deck n'a pas encore de cartes a afficher.</p>
              <button className="button" onClick={() => dispatch({ type: "open_editor_set", setId: studySet.id })}>
                Ajouter des cartes
              </button>
            </div>
          )}
        </div>

        <aside className="deck-insights-panel">
          <article className="deck-insight-card">
            <span className="eyebrow">Derniere session</span>
            <strong>{lastSession ? lastSession.kind : "Aucune session"}</strong>
            <p className="muted">
              {lastSession
                ? `${formatDateTime(lastSession.endedAt)} - ${lastSession.correctCount}/${lastSession.totalCount} reponses`
                : "Lance une premiere activite pour commencer a remplir cet espace."}
            </p>
          </article>

          <article className="deck-insight-card">
            <span className="eyebrow">Progression locale</span>
            <strong>{summary.mastered + summary.stillLearning}/{studySet.cards.length}</strong>
            <p className="muted">Cartes deja touchees dans les sessions locales de revision.</p>
          </article>

          <div className="stack">
            <button className="button" onClick={() => dispatch({ type: "start_flashcards", setId: studySet.id })}>
              Continuer la revision
            </button>
            <button className="button button--secondary" onClick={() => openSetView("stats")}>
              Voir les stats locales
            </button>
            <button className="button button--ghost" onClick={() => dispatch({ type: "set_view", view: "library" })}>
              Retour a la bibliotheque
            </button>
          </div>
        </aside>
      </section>

      <div className="deck-term-sections">
        {STATUS_SECTIONS.map((section) => (
          <section className="deck-term-section" key={section.status}>
            <div className="deck-term-section__header">
              <div>
                <span className="eyebrow">{section.title}</span>
                <h3>{cardsByStatus[section.status].length} carte(s)</h3>
                <p className="muted">{section.description}</p>
              </div>
              <StatusPill status={section.status} />
            </div>

            {cardsByStatus[section.status].length === 0 ? (
              <div className="deck-empty-strip">
                <p className="muted">{section.emptyState}</p>
              </div>
            ) : (
              <div className="deck-term-list">
                {cardsByStatus[section.status].map(({ card }) => {
                  const progress = progressByCard[card.id];
                  return (
                    <article className="deck-term-row" key={card.id}>
                      <div className="deck-term-row__content">
                        <div>
                          <strong>{card.term.text || "Terme vide"}</strong>
                          <p className="muted">{card.definition.text || "Definition vide"}</p>
                        </div>
                        <div className="deck-term-row__meta">
                          <StatusPill status={progress?.status ?? "not_studied"} />
                          <small>{progress?.lastStudiedAt ? `Vu le ${formatDateLabel(progress.lastStudiedAt)}` : "Jamais vu"}</small>
                        </div>
                      </div>
                      <div className="deck-term-row__actions">
                        <button
                          aria-label={card.isStarred ? "Retirer etoile" : "Ajouter etoile"}
                          className={`icon-action-button icon-action-button--icon ${card.isStarred ? "is-active" : ""}`}
                          onClick={() => dispatch({ type: "toggle_card_star", setId: studySet.id, cardId: card.id })}
                          title={card.isStarred ? "Retirer etoile" : "Ajouter etoile"}
                        >
                          {card.isStarred ? (
                            <StarIcon className="icon-action" />
                          ) : (
                            <StarOutlineIcon className="icon-action" />
                          )}
                        </button>
                        <button
                          aria-label="Modifier"
                          className="icon-action-button icon-action-button--icon"
                          onClick={() => dispatch({ type: "open_editor_set", setId: studySet.id })}
                          title="Modifier"
                        >
                          <PencilIcon className="icon-action" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
