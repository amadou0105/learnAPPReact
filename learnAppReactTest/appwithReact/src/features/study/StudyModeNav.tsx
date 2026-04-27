import { useAppDispatch } from "../../app/state/AppProvider";

type StudyModeNavProps = {
  current: "flashcards" | "learn" | "test";
  setId?: string;
};

const MODE_ITEMS: Array<{
  id: StudyModeNavProps["current"];
  label: string;
  subtitle: string;
}> = [
  { id: "flashcards", label: "Cartes", subtitle: "Flip rapide" },
  { id: "learn", label: "Apprendre", subtitle: "Series + feedback" },
  { id: "test", label: "Test", subtitle: "Score final" }
];

export function StudyModeNav({ current, setId }: StudyModeNavProps) {
  const dispatch = useAppDispatch();

  function openMode(mode: StudyModeNavProps["current"]) {
    if (!setId) {
      return;
    }

    if (mode === "flashcards") {
      dispatch({ type: "start_flashcards", setId });
      return;
    }

    dispatch({ type: "set_selected_set", setId });
    dispatch({ type: "set_view", view: mode });
  }

  return (
    <div className="study-mode-nav">
      {MODE_ITEMS.map((item) => (
        <button
          className={`study-mode-nav__item ${current === item.id ? "is-active" : ""}`}
          disabled={!setId}
          key={item.id}
          onClick={() => openMode(item.id)}
          type="button"
        >
          <strong>{item.label}</strong>
          <small>{item.subtitle}</small>
        </button>
      ))}
    </div>
  );
}
