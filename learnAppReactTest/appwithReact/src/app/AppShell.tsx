import { useAppDispatch, useAppState } from "./state/AppProvider";
import { AIStudioView } from "../features/ai/AIStudioView";
import { DashboardView } from "../features/dashboard/DashboardView";
import { EditorView } from "../features/editor/EditorView";
import { FlashcardsView } from "../features/flashcards/FlashcardsView";
import { FolderDetailView } from "../features/folder-detail/FolderDetailView";
import { LearnView } from "../features/learn/LearnView";
import { LibraryView } from "../features/library/LibraryView";
import { SetDetailView } from "../features/set-detail/SetDetailView";
import { StatsView } from "../features/stats/StatsView";
import { TestView } from "../features/test/TestView";
import type { AppState, StudyView } from "../domain/study/models";

type NavIcon = "home" | "library" | "editor" | "cards" | "brain" | "test" | "stats" | "ai";

const NAV_GROUPS: Array<{ title: string; items: Array<{ id: StudyView; label: string; hint: string; icon: NavIcon }> }> = [
  {
    title: "Organisation",
    items: [
      { id: "dashboard", label: "Accueil", hint: "Vue simple", icon: "home" },
      { id: "library", label: "Bibliotheque", hint: "Decks et dossiers", icon: "library" },
      { id: "editor", label: "Editeur", hint: "Creation de cartes", icon: "editor" }
    ]
  },
  {
    title: "Revision",
    items: [
      { id: "flashcards", label: "Flashcards", hint: "Rapide", icon: "cards" },
      { id: "learn", label: "Learn", hint: "Adaptatif", icon: "brain" },
      { id: "test", label: "Test", hint: "Evaluation", icon: "test" },
      { id: "stats", label: "Stats", hint: "Progression locale", icon: "stats" }
    ]
  },
  {
    title: "Outils",
    items: [{ id: "ai", label: "Assistant IA", hint: "Magic Notes et plus", icon: "ai" }]
  }
];

const MOBILE_NAV_ITEMS: Array<{ id: StudyView; label: string; icon: NavIcon }> = [
  { id: "dashboard", label: "Accueil", icon: "home" },
  { id: "library", label: "Bibliotheque", icon: "library" },
  { id: "editor", label: "Creer", icon: "editor" },
  { id: "stats", label: "Stats", icon: "stats" },
  { id: "ai", label: "IA", icon: "ai" }
];

function NavIcon({ icon }: { icon: NavIcon }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.9
  };

  switch (icon) {
    case "home":
      return <path {...common} d="M4.5 10.4 12 4l7.5 6.4v8.1a1.5 1.5 0 0 1-1.5 1.5h-4.2v-5.6H10.2V20H6a1.5 1.5 0 0 1-1.5-1.5v-8.1Z" />;
    case "library":
      return <path {...common} d="M4 7.5h6l2 2H20v8.8a1.7 1.7 0 0 1-1.7 1.7H5.7A1.7 1.7 0 0 1 4 18.3V7.5Z" />;
    case "editor":
      return <path {...common} d="m5 18.8 1.1-4.2L15.9 4.8a2 2 0 0 1 2.8 2.8l-9.8 9.8L5 18.8Zm9.4-12.5 3.3 3.3" />;
    case "cards":
      return <path {...common} d="M7 5h10a2 2 0 0 1 2 2v10H7a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2 4h6M9 13h4" />;
    case "brain":
      return (
        <>
          <path {...common} d="M12 4.7v14.6" />
          <path {...common} d="M11.9 6.1a3.2 3.2 0 0 0-5.8 1.5 3.3 3.3 0 0 0-2.1 3 3.2 3.2 0 0 0 1 2.3 3.2 3.2 0 0 0-.2 1.1 3.3 3.3 0 0 0 3.5 3.2 3.2 3.2 0 0 0 3.6 2.1" />
          <path {...common} d="M12.1 6.1a3.2 3.2 0 0 1 5.8 1.5 3.3 3.3 0 0 1 2.1 3 3.2 3.2 0 0 1-1 2.3 3.2 3.2 0 0 1 .2 1.1 3.3 3.3 0 0 1-3.5 3.2 3.2 3.2 0 0 1-3.6 2.1" />
          <path {...common} d="M8.3 8.7c.2 1 .9 1.7 1.9 1.9M15.7 8.7c-.2 1-.9 1.7-1.9 1.9M8 13.1c.9-.2 1.7.1 2.3.8M16 13.1c-.9-.2-1.7.1-2.3.8" />
        </>
      );
    case "test":
      return <path {...common} d="m5 12.5 4.1 4.1L19 6.8" />;
    case "stats":
      return <path {...common} d="M5 19V9m7 10V5m7 14v-7M4 19h16" />;
    case "ai":
      return <path {...common} d="M12 3.8 13.7 9l5.4 1.2-5.4 1.8L12 20.2 10.3 12l-5.4-1.8L10.3 9 12 3.8Z" />;
    default:
      return null;
  }
}

function renderView(view: StudyView) {
  switch (view) {
    case "dashboard":
      return <DashboardView />;
    case "library":
      return <LibraryView />;
    case "folder_detail":
      return <FolderDetailView />;
    case "set_detail":
      return <SetDetailView />;
    case "editor":
      return <EditorView />;
    case "flashcards":
      return <FlashcardsView />;
    case "learn":
      return <LearnView />;
    case "test":
      return <TestView />;
    case "stats":
      return <StatsView />;
    case "ai":
      return <AIStudioView />;
    default:
      return <DashboardView />;
  }
}

function isNavItemActive(itemId: StudyView, view: StudyView) {
  if (itemId === "library" && (view === "set_detail" || view === "folder_detail")) {
    return true;
  }

  return itemId === view;
}

function getHeaderContent(state: AppState) {
  switch (state.view) {
    case "dashboard":
      return {
        eyebrow: "Accueil",
        title: "Vue d'ensemble",
        description: "Retrouve rapidement tes prochains decks a revoir et continue sans friction."
      };
    case "library":
      return {
        eyebrow: "Bibliotheque",
        title: "Decks et dossiers",
        description: "Recherche un deck, retrouve tes acces recents ou ouvre un dossier pour voir son contenu."
      };
    case "folder_detail": {
      const currentFolder = state.folders.find((folder) => folder.id === state.selectedFolderId);
      return {
        eyebrow: "Dossier",
        title: currentFolder?.name ?? "Dossier",
        description: "Retrouve uniquement les decks ranges dans ce dossier."
      };
    }
    case "set_detail":
      return {
        eyebrow: "Deck",
        title: "Vue complete du deck",
        description: "Lance une activite, parcoure les cartes et retrouve la progression de ce deck."
      };
    case "editor":
      if (state.editorState.mode === "edit" && state.editorState.target === "draft") {
        return {
          eyebrow: "Editeur",
          title: "Creer un deck",
          description: "Prepare ton deck, puis valide sa creation quand tout est pret."
        };
      }

      if (state.editorState.mode === "edit" && state.editorState.target === "saved") {
        return {
          eyebrow: "Editeur",
          title: "Modifier un deck",
          description: "Travaille sur tes changements, puis valide les modifications quand c'est pret."
        };
      }

      return {
        eyebrow: "Editeur",
        title: "Choisir un deck a modifier",
        description: "Parcours tes decks, puis ouvre celui que tu veux corriger ou enrichir."
      };
    case "flashcards":
      return {
        eyebrow: "Revision",
        title: "Flashcards",
        description: "Revois carte par carte avec un rythme simple, sans elements parasites."
      };
    case "learn":
      return {
        eyebrow: "Revision",
        title: "Learn",
        description: "Travaille en mode adaptatif avec des tours progressifs et un suivi local."
      };
    case "test":
      return {
        eyebrow: "Revision",
        title: "Test",
        description: "Lance une evaluation rapide avec un score final et plusieurs types de questions."
      };
    case "stats":
      return {
        eyebrow: "Progression",
        title: "Stats locales",
        description: "Consulte ton historique, tes records et l'etat de maitrise de chaque carte."
      };
    case "ai":
      return {
        eyebrow: "Outils",
        title: "Assistant IA",
        description: "Genere des cartes, un test ou des explications a partir de tes notes."
      };
    default:
      return {
        eyebrow: "Accueil",
        title: "Espace d'etude",
        description: "Organise tes decks et revise dans une interface plus calme."
      };
  }
}

export function AppShell() {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const header = getHeaderContent(state);
  const isStudyLayoutView = state.view === "flashcards" || state.view === "learn" || state.view === "test" || state.view === "stats";
  const usesEmbeddedMobileHeader = state.view === "dashboard" || state.view === "editor";
  const defaultSetId =
    state.studySets.find((studySet) => studySet.id === state.selectedSetId && studySet.cards.length > 0)?.id ??
    state.studySets.find((studySet) => studySet.cards.length > 0)?.id ??
    (state.selectedSetId || state.studySets[0]?.id);

  function openNavItem(itemId: StudyView) {
    if (itemId === "editor") {
      dispatch({ type: "open_editor_browser" });
      return;
    }

    if (itemId === "flashcards" && defaultSetId) {
      dispatch({ type: "start_flashcards", setId: defaultSetId });
      return;
    }

    dispatch({ type: "set_view", view: itemId });
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-menu-mark" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="brand">
          <span className="eyebrow">Learn App</span>
          <h1>Espace d'etude</h1>
          <p className="sidebar-copy">Une interface plus calme, concentree sur une action a la fois.</p>
        </div>
        <nav className="sidebar-nav">
          {NAV_GROUPS.map((group) => (
            <section className="nav-group" key={group.title}>
              <p className="nav-group__title">{group.title}</p>
              <div className="nav-group__items">
                {group.items.map((item) => (
                  <button
                    className={`sidebar-nav__item ${isNavItemActive(item.id, state.view) ? "is-active" : ""}`}
                    key={item.id}
                    onClick={() => openNavItem(item.id)}
                  >
                    <span className="sidebar-nav__icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24">
                        <NavIcon icon={item.icon} />
                      </svg>
                    </span>
                    <span className="sidebar-nav__copy">
                      <span>{item.label}</span>
                      <small>{item.hint}</small>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </nav>
      </aside>

      <main className="app-main">
        <header className={`topbar ${usesEmbeddedMobileHeader ? "topbar--embedded-mobile" : ""}`}>
          <div className="topbar__copy">
            <span className="eyebrow">{header.eyebrow}</span>
            <h2>{header.title}</h2>
            <p className="muted">{header.description}</p>
          </div>
          {state.view !== "editor" ? (
            <div className="topbar__actions">
              <button className="button" onClick={() => dispatch({ type: "create_set" })}>
                Nouveau deck
              </button>
            </div>
          ) : null}
        </header>
        <div className="app-content">
          <div className={`page-frame ${isStudyLayoutView ? "page-frame--study" : ""}`}>{renderView(state.view)}</div>
        </div>
      </main>

      <nav className="mobile-tabbar" aria-label="Navigation mobile">
        {MOBILE_NAV_ITEMS.map((item) => (
          <button
            className={`mobile-tabbar__item ${isNavItemActive(item.id, state.view) ? "is-active" : ""}`}
            key={item.id}
            onClick={() => openNavItem(item.id)}
            type="button"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <NavIcon icon={item.icon} />
            </svg>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
