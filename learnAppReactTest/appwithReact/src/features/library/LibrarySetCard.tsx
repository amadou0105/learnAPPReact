import { useEffect, useId, useRef, useState } from "react";
import { MoreHorizontalIcon } from "../../shared/components/ActionIcons";
import { formatDateLabel } from "../../shared/utils/format";

interface LibrarySetCardProps {
  studySet: {
    id: string;
    title: string;
    description: string;
    cards: Array<unknown>;
    tags: string[];
    createdAt: number;
    updatedAt: number;
  };
  summary: {
    mastered: number;
    stillLearning: number;
  };
  mode: "createdAt" | "lastStudiedAt" | "updatedAt";
  lastStudiedAt?: number;
  onOpen: () => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onInfo: () => void;
  onDelete: () => void;
  compact?: boolean;
}

export function LibrarySetCard({
  studySet,
  summary,
  mode,
  lastStudiedAt,
  onOpen,
  onEdit,
  onDuplicate,
  onInfo,
  onDelete,
  compact = false
}: LibrarySetCardProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!isMenuOpen) {
      return undefined;
    }

    function handlePointerDown(event: MouseEvent | TouchEvent) {
      if (!menuRef.current || !(event.target instanceof Node)) {
        return;
      }

      if (!menuRef.current.contains(event.target)) {
        setIsMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMenuOpen]);

  const menuActions = [
    { label: "Modifier la liste", action: onEdit },
    { label: "Dupliquer la liste", action: onDuplicate },
    { label: "Infos sur la liste", action: onInfo },
    { label: "Supprimer la liste", action: onDelete, danger: true }
  ];

  const statusLabel =
    mode === "createdAt"
      ? `Cree le ${formatDateLabel(studySet.createdAt)}`
      : mode === "updatedAt"
        ? `Mis a jour le ${formatDateLabel(studySet.updatedAt)}`
        : lastStudiedAt
          ? `Accede le ${formatDateLabel(lastStudiedAt)}`
          : "Jamais accede";

  if (compact) {
    return (
      <article className="set-card set-card--library set-card--interactive set-card--compact">
        <div className="set-card__menu" ref={menuRef}>
          <button
            aria-controls={menuId}
            aria-expanded={isMenuOpen}
            aria-haspopup="menu"
            aria-label={`Options pour ${studySet.title}`}
            className={`set-card__menu-button ${isMenuOpen ? "is-active" : ""}`}
            onClick={() => setIsMenuOpen((value) => !value)}
            type="button"
          >
            <MoreHorizontalIcon className="set-card__menu-icon" />
          </button>
          {isMenuOpen ? (
            <div className="set-card__menu-popover" id={menuId} role="menu" aria-label={`Options ${studySet.title}`}>
              {menuActions.map((item) => (
                <button
                  className={`set-card__menu-item ${item.danger ? "is-danger" : ""}`}
                  key={item.label}
                  onClick={() => {
                    setIsMenuOpen(false);
                    item.action();
                  }}
                  role="menuitem"
                  type="button"
                >
                  {item.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <button className="set-card__surface set-card__surface--compact" onClick={onOpen} type="button">
          <div className="set-card__compact-badge">{studySet.title.slice(0, 2).toUpperCase()}</div>
          <div className="set-card__compact-copy">
            <strong>{studySet.title}</strong>
            <small>
              {studySet.cards.length} cartes • {statusLabel}
            </small>
            <span>
              {summary.mastered} connues • {summary.stillLearning} a revoir
            </span>
          </div>
          <span className="set-card__compact-arrow">›</span>
        </button>
      </article>
    );
  }

  return (
    <article className="set-card set-card--library set-card--interactive">
      <div className="set-card__menu" ref={menuRef}>
        <button
          aria-controls={menuId}
          aria-expanded={isMenuOpen}
          aria-haspopup="menu"
          aria-label={`Options pour ${studySet.title}`}
          className={`set-card__menu-button ${isMenuOpen ? "is-active" : ""}`}
          onClick={() => setIsMenuOpen((value) => !value)}
          type="button"
        >
          <MoreHorizontalIcon className="set-card__menu-icon" />
        </button>
        {isMenuOpen ? (
          <div className="set-card__menu-popover" id={menuId} role="menu" aria-label={`Options ${studySet.title}`}>
            {menuActions.map((item) => (
              <button
                className={`set-card__menu-item ${item.danger ? "is-danger" : ""}`}
                key={item.label}
                onClick={() => {
                  setIsMenuOpen(false);
                  item.action();
                }}
                role="menuitem"
                type="button"
              >
                {item.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <button className="set-card__surface" onClick={onOpen} type="button">
        <div className="set-card__content">
          <div className="set-card__topline">
            <span>{studySet.cards.length} cartes</span>
            <span>{statusLabel}</span>
          </div>
          <h3>{studySet.title}</h3>
          <p className="muted">{studySet.description || "Aucune description pour ce deck."}</p>
          {studySet.tags.length > 0 ? (
            <div className="tag-row">
              {studySet.tags.map((tag) => (
                <span className="tag" key={tag}>
                  {tag}
                </span>
              ))}
            </div>
          ) : null}
          <div className="set-card__footer">
            <div className="set-card__stats">
              <span>{summary.mastered} connues</span>
              <span>{summary.stillLearning} a revoir</span>
            </div>
          </div>
        </div>
      </button>
    </article>
  );
}
