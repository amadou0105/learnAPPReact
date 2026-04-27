import { useAppDispatch, useAppState } from "../../app/state/AppProvider";
import { selectLastStudiedAt, selectMostRecentlyStudiedSet, selectSetSummary } from "../../app/state/selectors";
import { formatDateLabel, formatDateTime, formatPercent } from "../../shared/utils/format";
import { ProgressBar } from "../../shared/components/ProgressBar";
import { SectionCard } from "../../shared/components/SectionCard";
import { useIsMobile } from "../../shared/hooks/useIsMobile";

export function DashboardView() {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const isMobile = useIsMobile();
  const recentSet = selectMostRecentlyStudiedSet(state);
  const summary = recentSet ? selectSetSummary(state, recentSet.id) : { mastered: 0, stillLearning: 0, notStudied: 0 };
  const lastSessions = state.history.slice(0, 4);
  const totalCards = recentSet?.cards.length ?? 0;
  const masteredRatio = totalCards === 0 ? 0 : summary.mastered / totalCards;
  const recentStudiedAt = recentSet ? selectLastStudiedAt(state, recentSet.id) : undefined;
  const mobileRecentSets = [...state.studySets]
    .map((studySet) => ({
      studySet,
      lastStudiedAt: selectLastStudiedAt(state, studySet.id)
    }))
    .sort((left, right) => {
      if (!left.lastStudiedAt && !right.lastStudiedAt) {
        return right.studySet.updatedAt - left.studySet.updatedAt;
      }

      if (!left.lastStudiedAt) {
        return 1;
      }

      if (!right.lastStudiedAt) {
        return -1;
      }

      return right.lastStudiedAt - left.lastStudiedAt;
    })
    .slice(0, 4);

  function openSetView(view: "learn" | "test" | "stats") {
    if (!recentSet) {
      return;
    }

    dispatch({ type: "set_selected_set", setId: recentSet.id });
    dispatch({ type: "set_view", view });
  }

  if (isMobile) {
    return (
      <div className="mobile-home">
        <section className="mobile-screen-header mobile-screen-header--home">
          <span className="eyebrow">Accueil</span>
          <h1>{recentSet ? "Reprendre" : "Commencer"}</h1>
          <p className="muted">
            {recentSet
              ? "Ta dernière liste est prête. Lance une révision ou ouvre la bibliothèque."
              : "Crée une liste ou ouvre la bibliothèque. Le but, c'est d'aller vite."}
          </p>
        </section>

        {recentSet ? (
          <section className="mobile-home-continue-card">
            <div className="mobile-home-continue-card__copy">
              <span className="eyebrow">Continuer</span>
              <h2>{recentSet.title}</h2>
              <p>
                {totalCards} cartes
                {recentStudiedAt ? ` • vu le ${formatDateLabel(recentStudiedAt)}` : ""}
              </p>
            </div>
            <div className="mobile-home-pills">
              <span className="mobile-home-pill mobile-home-pill--success">{summary.mastered} connues</span>
              <span className="mobile-home-pill">{summary.stillLearning + summary.notStudied} a revoir</span>
            </div>
            <div className="mobile-home-hero__actions">
              <button className="button" onClick={() => dispatch({ type: "start_flashcards", setId: recentSet.id })}>
                Réviser
              </button>
              <button className="button button--secondary" onClick={() => openSetView("learn")}>
                Learn
              </button>
              <button className="button button--ghost" onClick={() => dispatch({ type: "set_view", view: "library" })}>
                Bibliothèque
              </button>
            </div>
          </section>
        ) : (
          <section className="mobile-sheet-card mobile-home-empty">
            <h3>Aucune révision récente</h3>
            <p className="muted">Commence par créer une liste ou par ouvrir ta bibliothèque.</p>
            <div className="mobile-home-hero__actions">
              <button className="button" onClick={() => dispatch({ type: "create_set" })}>
                Créer une liste
              </button>
              <button className="button button--secondary" onClick={() => dispatch({ type: "set_view", view: "library" })}>
                Bibliothèque
              </button>
            </div>
          </section>
        )}

        <section className="mobile-section">
          <div className="mobile-section__header">
            <h3>Listes récentes</h3>
            <small>{mobileRecentSets.length}</small>
          </div>

          {mobileRecentSets.length === 0 ? (
            <div className="mobile-sheet-card">
              <p className="muted">Tes prochaines listes apparaîtront ici après ta première session.</p>
            </div>
          ) : (
            <div className="mobile-list">
              {mobileRecentSets.map(({ studySet, lastStudiedAt }) => (
                <button
                  className="mobile-list-row"
                  key={studySet.id}
                  onClick={() => dispatch({ type: "open_set_details", setId: studySet.id })}
                  type="button"
                >
                    <div className="mobile-list-row__badge">{studySet.title.slice(0, 2).toUpperCase()}</div>
                    <div className="mobile-list-row__copy">
                      <strong>{studySet.title}</strong>
                      <small>
                        {studySet.cards.length} cartes
                        {lastStudiedAt ? ` • ${formatDateLabel(lastStudiedAt)}` : ""}
                      </small>
                    </div>
                    <span className="mobile-list-row__arrow">›</span>
                  </button>
                ))}
              </div>
          )}
        </section>

        <div className="mobile-action-grid">
          <button className="mobile-action-card" onClick={() => dispatch({ type: "create_set" })} type="button">
            <strong>Créer une liste</strong>
            <span>Commencer une nouvelle série de cartes.</span>
          </button>
          <button className="mobile-action-card" onClick={() => dispatch({ type: "set_view", view: "library" })} type="button">
            <strong>Bibliothèque</strong>
            <span>Retrouver toutes tes listes et dossiers.</span>
          </button>
        </div>
      </div>
    );
  }

  if (!recentSet) {
    return (
      <div className="view-grid">
        <SectionCard title="Accueil" subtitle="Aucun deck etudie recemment">
          <p className="muted">Dès que tu feras une premiere session, ton dernier deck etudie apparaitra ici automatiquement.</p>
          <div className="inline-actions">
            <button className="button" onClick={() => dispatch({ type: "set_view", view: "library" })}>
              Ouvrir la bibliotheque
            </button>
            <button className="button button--secondary" onClick={() => dispatch({ type: "open_editor_browser" })}>
              Aller a l'editeur
            </button>
          </div>
        </SectionCard>

        <SectionCard title="Outils intelligents" subtitle="A utiliser seulement quand tu en as besoin">
          <div className="utility-strip">
            <button className="utility-card" onClick={() => dispatch({ type: "set_view", view: "ai" })}>
              <strong>Magic Notes</strong>
              <span>Transformer un cours en cartes</span>
            </button>
            <button className="utility-card" onClick={() => dispatch({ type: "set_view", view: "ai" })}>
              <strong>Smart Grading</strong>
              <span>Evaluer une reponse ecrite par comprehension</span>
            </button>
            <button className="utility-card" onClick={() => dispatch({ type: "set_view", view: "library" })}>
              <strong>Bibliotheque</strong>
              <span>Retrouver tes decks et dossiers</span>
            </button>
          </div>
        </SectionCard>
      </div>
    );
  }

  return (
    <div className="view-grid">
      <section className="focus-hero">
        <div className="focus-hero__copy">
          <span className="eyebrow">Dernier deck etudie</span>
          <h2>{recentSet.title}</h2>
          <p className="muted">
            {recentSet.description || "Deck sans description."}
            {recentStudiedAt ? ` Derniere etude le ${formatDateLabel(recentStudiedAt)}.` : ""}
          </p>
          <div className="inline-actions">
            <button className="button" onClick={() => dispatch({ type: "start_flashcards", setId: recentSet.id })}>
              Commencer en Flashcards
            </button>
            <button className="button button--secondary" onClick={() => openSetView("learn")}>
              Ouvrir Learn
            </button>
            <button className="button button--ghost" onClick={() => dispatch({ type: "open_editor_set", setId: recentSet.id })}>
              Modifier le deck
            </button>
          </div>
        </div>
        <div className="focus-hero__stats">
          <article className="focus-stat">
            <span>Progression</span>
            <strong>{Math.round(masteredRatio * 100)}%</strong>
          </article>
          <article className="focus-stat">
            <span>Cartes</span>
            <strong>{totalCards}</strong>
          </article>
          <article className="focus-stat">
            <span>A revoir</span>
            <strong>{summary.stillLearning + summary.notStudied}</strong>
          </article>
        </div>
      </section>

      <SectionCard title="Prochaine action" subtitle="Choisis un seul mode pour cette session">
        <div className="path-grid">
          <button className="path-card path-card--primary" onClick={() => dispatch({ type: "start_flashcards", setId: recentSet.id })}>
            <span className="eyebrow">Recommande</span>
            <h3>Flashcards</h3>
            <p>Pour une session rapide, fluide et sans friction.</p>
          </button>
          <button className="path-card" onClick={() => openSetView("learn")}>
            <span className="eyebrow">Adaptatif</span>
            <h3>Learn</h3>
            <p>Monte en difficulte automatiquement selon tes reponses.</p>
          </button>
          <button className="path-card" onClick={() => openSetView("test")}>
            <span className="eyebrow">Evaluation</span>
            <h3>Test</h3>
            <p>Simule un examen avec score final et details.</p>
          </button>
        </div>
      </SectionCard>

      <div className="dashboard-grid">
        <SectionCard title="Progression" subtitle="Ou tu en es">
          <div className="metric-grid metric-grid--calm">
            <article className="metric-card">
              <span>Mastered</span>
              <strong>{summary.mastered}</strong>
            </article>
            <article className="metric-card">
              <span>Still learning</span>
              <strong>{summary.stillLearning}</strong>
            </article>
            <article className="metric-card">
              <span>Not studied</span>
              <strong>{summary.notStudied}</strong>
            </article>
          </div>
          <ProgressBar value={summary.mastered + summary.stillLearning} max={Math.max(totalCards, 1)} label="Progression globale" />
        </SectionCard>

        <SectionCard
          title="Historique"
          subtitle="Dernieres sessions"
          actions={
            <button className="button button--ghost" onClick={() => openSetView("stats")}>
              Voir les stats
            </button>
          }
        >
          {lastSessions.length === 0 ? (
            <p className="muted">Aucune session locale pour le moment.</p>
          ) : (
            <div className="session-list">
              {lastSessions.map((session) => (
                <article className="session-row" key={session.id}>
                  <div>
                    <strong>{session.kind}</strong>
                    <p className="muted">{formatDateTime(session.endedAt)}</p>
                  </div>
                  <div className="session-score">
                    <span>{session.totalCount === 0 ? "0%" : formatPercent((session.score ?? 0) || 0)}</span>
                    <small>
                      {session.correctCount}/{session.totalCount}
                    </small>
                  </div>
                </article>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      <SectionCard title="Outils intelligents" subtitle="A utiliser seulement quand tu en as besoin">
        <div className="utility-strip">
          <button className="utility-card" onClick={() => dispatch({ type: "set_view", view: "ai" })}>
            <strong>Magic Notes</strong>
            <span>Transformer un cours en cartes</span>
          </button>
          <button className="utility-card" onClick={() => dispatch({ type: "set_view", view: "ai" })}>
            <strong>Smart Grading</strong>
            <span>Evaluer une reponse ecrite par comprehension</span>
          </button>
          <button className="utility-card" onClick={() => dispatch({ type: "set_view", view: "library" })}>
            <strong>Bibliotheque</strong>
            <span>Retrouver tes decks et dossiers</span>
          </button>
        </div>
      </SectionCard>
    </div>
  );
}
