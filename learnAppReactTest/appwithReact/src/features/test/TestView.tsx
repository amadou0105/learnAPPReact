import { useEffect, useState } from "react";
import { useAppDispatch, useAppState } from "../../app/state/AppProvider";
import { selectCurrentSet } from "../../app/state/selectors";
import { formatDuration, formatPercent } from "../../shared/utils/format";
import { SectionCard } from "../../shared/components/SectionCard";
import { ProgressBar } from "../../shared/components/ProgressBar";
import { StudyModeNav } from "../study/StudyModeNav";

export function TestView() {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const currentSet = selectCurrentSet(state);
  const session = state.testSession;
  const [numQuestions, setNumQuestions] = useState(8);
  const [answerWith, setAnswerWith] = useState<"term" | "definition">("definition");
  const [questionTypes, setQuestionTypes] = useState<Array<"multiple_choice" | "true_false" | "matching" | "written">>([
    "multiple_choice",
    "true_false",
    "matching",
    "written"
  ]);
  const [studyStarredOnly, setStudyStarredOnly] = useState(false);
  const [timerEnabled, setTimerEnabled] = useState(true);
  const [now, setNow] = useState(Date.now());
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (!session || !session.config.timerEnabled || session.submittedAt) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(timer);
  }, [session?.startedAt, session?.config.timerEnabled, session?.submittedAt]);

  useEffect(() => {
    setCurrentIndex(0);
  }, [session?.startedAt, session?.setId]);

  if (!currentSet) {
    return null;
  }

  if (!session || session.setId !== currentSet.id) {
    return (
      <div className="view-grid study-page">
        <StudyModeNav current="test" setId={currentSet.id} />

        <section className="study-hero study-hero--test">
          <div className="study-hero__copy">
            <p className="eyebrow">Test</p>
            <h2>{currentSet.title}</h2>
            <p className="muted">Un mode d’evaluation plus propre, question par question, avec un score final facile a lire.</p>
          </div>
          <div className="study-hero__stats">
            <article className="study-stat-card">
              <span>Cartes disponibles</span>
              <strong>{currentSet.cards.length}</strong>
            </article>
            <article className="study-stat-card">
              <span>Questions</span>
              <strong>{Math.min(numQuestions, currentSet.cards.length)}</strong>
            </article>
            <article className="study-stat-card">
              <span>Chronometre</span>
              <strong>{timerEnabled ? "Actif" : "Off"}</strong>
            </article>
          </div>
        </section>

        <div className="study-layout study-layout--test">
          <section className="study-panel study-panel--main">
            <div className="study-config-grid">
              <article className="study-config-card">
                <span className="eyebrow">Volume</span>
                <strong>Nombre de questions</strong>
                <input
                  max={Math.max(currentSet.cards.length, 1)}
                  min={1}
                  type="number"
                  value={numQuestions}
                  onChange={(event) => setNumQuestions(Number(event.target.value))}
                />
              </article>

              <article className="study-config-card">
                <span className="eyebrow">Direction</span>
                <strong>Repondre avec</strong>
                <div className="study-chip-row">
                  {(["definition", "term"] as const).map((value) => (
                    <button
                      className={`study-chip ${answerWith === value ? "is-active" : ""}`}
                      key={value}
                      onClick={() => setAnswerWith(value)}
                      type="button"
                    >
                      {value === "definition" ? "Definitions" : "Termes"}
                    </button>
                  ))}
                </div>
              </article>

              <article className="study-config-card">
                <span className="eyebrow">Formats</span>
                <strong>Types de questions</strong>
                <div className="study-chip-row">
                  {(["multiple_choice", "true_false", "matching", "written"] as const).map((type) => (
                    <button
                      className={`study-chip ${questionTypes.includes(type) ? "is-active" : ""}`}
                      key={type}
                      onClick={() => {
                        if (questionTypes.includes(type)) {
                          const next = questionTypes.filter((entry) => entry !== type);
                          setQuestionTypes(next.length === 0 ? ["multiple_choice"] : next);
                          return;
                        }

                        setQuestionTypes([...questionTypes, type]);
                      }}
                      type="button"
                    >
                      {type === "multiple_choice"
                        ? "Choix multiple"
                        : type === "true_false"
                          ? "Vrai / Faux"
                          : type === "matching"
                            ? "Associer"
                            : "Ecrit"}
                    </button>
                  ))}
                </div>
              </article>
            </div>

            <div className="study-option-list">
              <label className="study-toggle">
                <input type="checkbox" checked={studyStarredOnly} onChange={(event) => setStudyStarredOnly(event.target.checked)} />
                <span>
                  <strong>Cartes etoilees uniquement</strong>
                  <small>Construit le test a partir de la selection la plus importante.</small>
                </span>
              </label>

              <label className="study-toggle">
                <input type="checkbox" checked={timerEnabled} onChange={(event) => setTimerEnabled(event.target.checked)} />
                <span>
                  <strong>Chronometre</strong>
                  <small>Affiche le temps total pendant la session.</small>
                </span>
              </label>
            </div>

            <div className="study-panel__actions">
              <button
                className="button"
                onClick={() =>
                  dispatch({
                    type: "start_test",
                    config: {
                      numQuestions,
                      answerWith,
                      questionTypes,
                      studyStarredOnly,
                      timerEnabled
                    }
                  })
                }
                type="button"
              >
                Generer le test
              </button>
            </div>
          </section>

          <aside className="study-panel study-panel--side">
            <div className="study-note-card">
              <strong>Format du test</strong>
              <small>Mode direct: pas de scheduler Learn, seulement une evaluation propre avec score final.</small>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  if (session.result) {
    return (
      <div className="view-grid study-page">
        <StudyModeNav current="test" setId={currentSet.id} />

        <SectionCard title="Test" subtitle="Resultat final">
          <div className="study-result-hero">
            <strong>{formatPercent(session.result.score)}</strong>
            <p className="muted">
              {session.result.correctCount}/{session.result.totalCount} points
            </p>
          </div>

          <div className="study-metric-grid">
            <article className="study-mini-metric">
              <span>Questions</span>
              <strong>{session.questions.length}</strong>
            </article>
            <article className="study-mini-metric">
              <span>Temps</span>
              <strong>{formatDuration((session.submittedAt ?? now) - session.startedAt)}</strong>
            </article>
            <article className="study-mini-metric">
              <span>Direction</span>
              <strong>{session.config.answerWith === "definition" ? "Definitions" : "Termes"}</strong>
            </article>
          </div>

          <div className="result-list">
            {session.result.detail.map((detail, index) => (
              <article className={`result-row ${detail.correct ? "is-good" : "is-bad"}`} key={detail.questionId}>
                <strong>Question {index + 1}</strong>
                <span>Ta reponse: {detail.givenAnswer || "Non repondu"}</span>
                <span>Attendu: {detail.expectedAnswer}</span>
              </article>
            ))}
          </div>
        </SectionCard>
      </div>
    );
  }

  const question = session.questions[currentIndex];

  if (!question) {
    return null;
  }

  return (
    <div className="view-grid study-page">
      <StudyModeNav current="test" setId={currentSet.id} />

      <section className="study-hero study-hero--test">
        <div className="study-hero__copy">
          <p className="eyebrow">Test</p>
          <h2>{currentSet.title}</h2>
          <p className="muted">Reponds question par question, puis soumets le test pour obtenir ton score final.</p>
        </div>
        <div className="study-hero__stats">
          <article className="study-stat-card">
            <span>Question</span>
            <strong>
              {currentIndex + 1} / {session.questions.length}
            </strong>
          </article>
          <article className="study-stat-card">
            <span>Repondu</span>
            <strong>
              {
                session.questions.filter((entry) => {
                  switch (entry.type) {
                    case "multiple_choice":
                      return Boolean(entry.userAnswerId);
                    case "true_false":
                      return typeof entry.userAnswer === "boolean";
                    case "written":
                      return Boolean(entry.userAnswer?.trim());
                    case "matching":
                      return Object.keys(entry.userMatches).length > 0;
                  }
                }).length
              }
            </strong>
          </article>
          <article className="study-stat-card">
            <span>Temps</span>
            <strong>{session.config.timerEnabled ? formatDuration((session.submittedAt ?? now) - session.startedAt) : "Sans chrono"}</strong>
          </article>
        </div>
      </section>

      <div className="study-layout study-layout--test-active">
        <section className="study-panel study-panel--main">
          <div className="study-panel__top">
            <div>
              <p className="eyebrow">Question {currentIndex + 1}</p>
              <h3>{question.type === "true_false" ? question.statement : question.prompt}</h3>
            </div>
            <span className="tag">
              {question.type === "multiple_choice"
                ? "Choix multiple"
                : question.type === "true_false"
                  ? "Vrai / Faux"
                  : question.type === "matching"
                    ? "Associer"
                    : "Ecrit"}
            </span>
          </div>

          <ProgressBar value={currentIndex + 1} max={Math.max(session.questions.length, 1)} label={`Question ${currentIndex + 1}/${session.questions.length}`} />

          {question.type === "multiple_choice" ? (
            <div className="option-grid">
              {question.options.map((option) => (
                <button
                  className={`option-card ${question.userAnswerId === option.id ? "is-selected" : ""}`}
                  key={option.id}
                  onClick={() => dispatch({ type: "answer_test", questionId: question.id, value: option.id })}
                  type="button"
                >
                  {option.label}
                </button>
              ))}
            </div>
          ) : null}

          {question.type === "true_false" ? (
            <div className="option-grid option-grid--two">
              <button
                className={`option-card ${question.userAnswer === true ? "is-selected" : ""}`}
                onClick={() => dispatch({ type: "answer_test", questionId: question.id, value: true })}
                type="button"
              >
                Vrai
              </button>
              <button
                className={`option-card ${question.userAnswer === false ? "is-selected" : ""}`}
                onClick={() => dispatch({ type: "answer_test", questionId: question.id, value: false })}
                type="button"
              >
                Faux
              </button>
            </div>
          ) : null}

          {question.type === "written" ? (
            <textarea
              placeholder="Ecris ta reponse"
              rows={4}
              value={question.userAnswer ?? ""}
              onChange={(event) => dispatch({ type: "answer_test", questionId: question.id, value: event.target.value })}
            />
          ) : null}

          {question.type === "matching" ? (
            <div className="matching-list">
              {question.pairs.map((pair) => (
                <label className="field" key={pair.id}>
                  <span>{pair.leftLabel}</span>
                  <select
                    value={question.userMatches[pair.id] ?? ""}
                    onChange={(event) =>
                      dispatch({
                        type: "answer_test",
                        questionId: question.id,
                        value: `${pair.id}::${event.target.value}`
                      })
                    }
                  >
                    <option value="">Choisir...</option>
                    {question.options.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          ) : null}

          <div className="study-panel__actions">
            <button className="button button--ghost" disabled={currentIndex === 0} onClick={() => setCurrentIndex((index) => Math.max(index - 1, 0))} type="button">
              Precedent
            </button>
            {currentIndex < session.questions.length - 1 ? (
              <button className="button" onClick={() => setCurrentIndex((index) => Math.min(index + 1, session.questions.length - 1))} type="button">
                Question suivante
              </button>
            ) : (
              <button className="button" onClick={() => dispatch({ type: "submit_test" })} type="button">
                Soumettre le test
              </button>
            )}
          </div>
        </section>

        <aside className="study-panel study-panel--side">
          <div className="study-note-card">
            <strong>Configuration active</strong>
            <small>{session.config.studyStarredOnly ? "Cartes etoilees uniquement" : "Toutes les cartes du deck"}</small>
            <small>{session.config.answerWith === "definition" ? "Tu reponds par definition" : "Tu reponds par terme"}</small>
          </div>
        </aside>
      </div>
    </div>
  );
}
