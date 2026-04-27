import { useState } from "react";
import { useAppDispatch, useAppState } from "../../app/state/AppProvider";
import { selectLibrarySetItems } from "../../app/state/selectors";
import { SectionCard } from "../../shared/components/SectionCard";
import { useIsMobile } from "../../shared/hooks/useIsMobile";
import { formatMonthYear } from "../../shared/utils/format";
import { LibrarySetCard } from "./LibrarySetCard";

type LibraryMode = "createdAt" | "lastStudiedAt";

function SearchIcon() {
  return (
    <svg aria-hidden="true" className="library-search-icon" viewBox="0 0 24 24">
      <circle cx="11" cy="11" fill="none" r="6.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M16 16l4 4" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
    </svg>
  );
}

function compareLibraryItems(
  left: { studySet: { createdAt: number }; lastStudiedAt?: number },
  right: { studySet: { createdAt: number }; lastStudiedAt?: number },
  mode: LibraryMode
): number {
  if (mode === "lastStudiedAt") {
    if (!left.lastStudiedAt && !right.lastStudiedAt) {
      return 0;
    }

    if (!left.lastStudiedAt) {
      return 1;
    }

    if (!right.lastStudiedAt) {
      return -1;
    }

    return right.lastStudiedAt - left.lastStudiedAt;
  }

  return right.studySet.createdAt - left.studySet.createdAt;
}

export function LibraryView() {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const isMobile = useIsMobile();
  const [mode, setMode] = useState<LibraryMode>("lastStudiedAt");
  const displaySelectId = "library-display-mode";
  const searchInputId = "library-search-input";
  const libraryItems = selectLibrarySetItems(state, state.searchQuery);
  const folderItems = [...state.folders]
    .map((folder) => ({
      folder,
      sets: state.studySets.filter((studySet) => folder.setIds.includes(studySet.id))
    }))
    .sort((left, right) => right.folder.createdAt - left.folder.createdAt);
  const sortedItems = [...libraryItems].sort((left, right) => compareLibraryItems(left, right, mode));
  const groupedItems = sortedItems.reduce<Array<{ label: string; items: typeof sortedItems }>>((groups, item) => {
    const label =
      mode === "createdAt"
        ? `Crees en ${formatMonthYear(item.studySet.createdAt)}`
        : item.lastStudiedAt
          ? `Accedes en ${formatMonthYear(item.lastStudiedAt)}`
          : "Jamais accedes";
    const existingGroup = groups.find((group) => group.label === label);

    if (existingGroup) {
      existingGroup.items.push(item);
      return groups;
    }

    groups.push({
      label,
      items: [item]
    });

    return groups;
  }, []);

  function confirmDelete(studySetId: string, title: string) {
    if (typeof window !== "undefined" && !window.confirm(`Supprimer la liste "${title}" ?`)) {
      return;
    }

    dispatch({ type: "delete_sets", setIds: [studySetId] });
  }

  if (isMobile) {
    return (
      <div className="mobile-library-page">
        <section className="mobile-screen-header">
          <span className="eyebrow">Bibliotheque</span>
          <h1>Vos listes</h1>
          <p className="muted">Recherche une liste, ouvre un dossier, ou reprends un deck en un appui.</p>
        </section>

        <section className="mobile-sheet-card mobile-library-toolbar">
          <div className="library-search-shell library-search-shell--mobile">
            <SearchIcon />
            <input
              className="library-search-input"
              id={searchInputId}
              value={state.searchQuery}
              onChange={(event) => dispatch({ type: "set_search_query", value: event.target.value })}
              placeholder="Rechercher une liste"
            />
            {state.searchQuery ? (
              <button
                className="library-search-clear"
                onClick={() => dispatch({ type: "set_search_query", value: "" })}
                type="button"
              >
                Effacer
              </button>
            ) : null}
          </div>

          <div className="mobile-filter-tabs">
            <button
              className={`mobile-filter-tab ${mode === "lastStudiedAt" ? "is-active" : ""}`}
              onClick={() => setMode("lastStudiedAt")}
              type="button"
            >
              Recentes
            </button>
            <button
              className={`mobile-filter-tab ${mode === "createdAt" ? "is-active" : ""}`}
              onClick={() => setMode("createdAt")}
              type="button"
            >
              Creation
            </button>
          </div>
        </section>

        {folderItems.length > 0 ? (
          <section className="mobile-section">
            <div className="mobile-section__header">
              <h3>Dossiers</h3>
              <small>{folderItems.length}</small>
            </div>
            <div className="mobile-list">
              {folderItems.map(({ folder, sets }) => (
                <button
                  className="mobile-list-row mobile-list-row--folder"
                  key={folder.id}
                  onClick={() => dispatch({ type: "open_folder_details", folderId: folder.id })}
                  type="button"
                >
                  <div className="mobile-list-row__badge">{sets.length}</div>
                  <div className="mobile-list-row__copy">
                    <strong>{folder.name}</strong>
                    <small>{sets.length} listes</small>
                  </div>
                  <span className="mobile-list-row__arrow">›</span>
                </button>
              ))}
            </div>
          </section>
        ) : null}

        <section className="mobile-section">
          <div className="mobile-section__header">
            <h3>Listes</h3>
            <small>{sortedItems.length}</small>
          </div>

          {groupedItems.length === 0 ? (
            <div className="mobile-sheet-card">
              <h3>Aucune liste trouvee</h3>
              <p className="muted">Essaie une autre recherche ou cree une nouvelle liste.</p>
            </div>
          ) : (
            <div className="mobile-library-groups">
              {groupedItems.map((group) => (
                <section className="mobile-library-group" key={group.label}>
                  <div className="mobile-library-group__heading">
                    <h4>{group.label}</h4>
                    <small>{group.items.length}</small>
                  </div>
                  <div className="mobile-list">
                    {group.items.map(({ studySet, summary, lastStudiedAt }) => (
                      <LibrarySetCard
                        compact
                        key={studySet.id}
                        lastStudiedAt={lastStudiedAt}
                        mode={mode}
                        onOpen={() => dispatch({ type: "open_set_details", setId: studySet.id })}
                        onEdit={() => dispatch({ type: "open_editor_set", setId: studySet.id })}
                        onDuplicate={() => dispatch({ type: "duplicate_set", setId: studySet.id })}
                        onInfo={() => dispatch({ type: "open_set_details", setId: studySet.id })}
                        onDelete={() => confirmDelete(studySet.id, studySet.title)}
                        studySet={studySet}
                        summary={summary}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="view-grid">
      <SectionCard title="Dossiers" subtitle="Ouvre un dossier pour voir uniquement ses decks">
        {folderItems.length === 0 ? (
          <div className="library-empty">
            <h3>Aucun dossier trouve</h3>
            <p className="muted">Cree un dossier depuis l'editeur pour commencer a organiser tes decks.</p>
          </div>
        ) : (
          <div className="folder-library-grid">
            {folderItems.map(({ folder, sets }) => {
              const totalCards = sets.reduce((count, studySet) => count + studySet.cards.length, 0);

              return (
                <button
                  className="folder-card folder-card--library folder-card--interactive"
                  key={folder.id}
                  onClick={() => dispatch({ type: "open_folder_details", folderId: folder.id })}
                  type="button"
                >
                  <div className="folder-card__content">
                    <div className="set-card__topline">
                      <span>{sets.length} deck(s)</span>
                      <span>{totalCards} carte(s)</span>
                    </div>
                    <h3>{folder.name}</h3>
                    <p className="muted">{folder.description || "Aucune description pour ce dossier."}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </SectionCard>

      <SectionCard title="Bibliotheque" subtitle="Recherche par nom et tri intelligent">
        <div className="library-toolbar">
          <div className="library-toolbar-card library-toolbar-card--mode">
            <span className="eyebrow">Affichage</span>
            <div className="library-toolbar-card__copy">
              <label htmlFor={displaySelectId}>
                <strong>Organiser les decks</strong>
              </label>
              <small>Choisis la vue qui te semble la plus naturelle.</small>
            </div>
            <div className="library-select-shell">
              <select className="library-select" id={displaySelectId} value={mode} onChange={(event) => setMode(event.target.value as LibraryMode)}>
                <option value="createdAt">Creation</option>
                <option value="lastStudiedAt">Recemment</option>
              </select>
            </div>
          </div>

          <div className="library-toolbar-card library-toolbar-card--search">
            <span className="eyebrow">Recherche</span>
            <div className="library-toolbar-card__copy">
              <label htmlFor={searchInputId}>
                <strong>Recherche par nom</strong>
              </label>
              <small>Retrouve un deck en quelques lettres.</small>
            </div>
            <div className="library-search-shell">
              <SearchIcon />
              <input
                className="library-search-input"
                id={searchInputId}
                value={state.searchQuery}
                onChange={(event) => dispatch({ type: "set_search_query", value: event.target.value })}
                placeholder="Faire une recherche"
              />
              {state.searchQuery ? (
                <button
                  className="library-search-clear"
                  onClick={() => dispatch({ type: "set_search_query", value: "" })}
                  type="button"
                >
                  Effacer
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {groupedItems.length === 0 ? (
          <div className="library-empty">
            <h3>Aucun deck trouve</h3>
            <p className="muted">Essaie un autre nom ou cree un nouveau deck.</p>
          </div>
        ) : (
          <div className="library-group-list">
            {groupedItems.map((group) => (
              <section className="library-group" key={group.label}>
                <div className="library-group__heading">
                  <h3>{group.label}</h3>
                  <small>{group.items.length} deck(s)</small>
                </div>
                <div className="set-list set-list--library">
                  {group.items.map(({ studySet, summary, lastStudiedAt }) => (
                    <LibrarySetCard
                      key={studySet.id}
                      lastStudiedAt={lastStudiedAt}
                      mode={mode}
                      onOpen={() => dispatch({ type: "open_set_details", setId: studySet.id })}
                      onEdit={() => dispatch({ type: "open_editor_set", setId: studySet.id })}
                      onDuplicate={() => dispatch({ type: "duplicate_set", setId: studySet.id })}
                      onInfo={() => dispatch({ type: "open_set_details", setId: studySet.id })}
                      onDelete={() => confirmDelete(studySet.id, studySet.title)}
                      studySet={studySet}
                      summary={summary}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
