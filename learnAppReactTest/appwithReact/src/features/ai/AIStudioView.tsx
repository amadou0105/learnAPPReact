import { useState } from "react";
import { useAppDispatch, useAppState } from "../../app/state/AppProvider";
import {
  autoDefineTerm,
  explainTerm,
  generateAIPracticeTest,
  generateFlashcardsFromNotes,
  getAIStatus,
  isAIConfigured,
  smartGradeAnswer
} from "../../infrastructure/ai/aiStudyTools";
import { SectionCard } from "../../shared/components/SectionCard";
import { createId } from "../../shared/utils/id";

export function AIStudioView() {
  const state = useAppState();
  const dispatch = useAppDispatch();
  const [notes, setNotes] = useState("");
  const [generatedCards, setGeneratedCards] = useState<Array<{ term: string; definition: string; note?: string }>>([]);
  const [practiceQuestions, setPracticeQuestions] = useState<Array<{ question: string; answer: string; rationale: string }>>([]);
  const [term, setTerm] = useState("");
  const [context, setContext] = useState("");
  const [definition, setDefinition] = useState("");
  const [explanation, setExplanation] = useState("");
  const [prompt, setPrompt] = useState("");
  const [expectedAnswer, setExpectedAnswer] = useState("");
  const [learnerAnswer, setLearnerAnswer] = useState("");
  const [gradingOutput, setGradingOutput] = useState("");
  const [loadingLabel, setLoadingLabel] = useState("");
  const [error, setError] = useState("");
  const currentSetId = state.selectedSetId;
  const currentSet = state.studySets.find((studySet) => studySet.id === currentSetId);
  const aiStatus = getAIStatus();

  async function runTask<T>(label: string, task: () => Promise<T>, onSuccess: (result: T) => void) {
    try {
      setError("");
      setLoadingLabel(label);
      const result = await task();
      onSuccess(result);
    } catch (taskError) {
      setError(taskError instanceof Error ? taskError.message : "Erreur IA");
    } finally {
      setLoadingLabel("");
    }
  }

  return (
    <div className="view-grid">
      <SectionCard title="IA" subtitle={aiStatus.label}>
        <p className="muted">
          {isAIConfigured()
            ? aiStatus.message
            : "Configure VITE_AI_PROXY_URL pour activer les fonctions IA avec une base compatible mobile."}
        </p>
        {error ? <p className="error-text">{error}</p> : null}
      </SectionCard>

      <SectionCard title="Magic Notes" subtitle="Texte ou cours -> flashcards">
        <textarea rows={9} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Colle ici ton cours, tes notes ou un extrait de PDF..." />
        <div className="inline-actions">
          <button
            className="button"
            disabled={!notes.trim() || Boolean(loadingLabel)}
            onClick={() => runTask("Magic Notes", () => generateFlashcardsFromNotes(notes), setGeneratedCards)}
          >
            {loadingLabel === "Magic Notes" ? "Generation..." : "Generer les flashcards"}
          </button>
          <button
            className="button button--secondary"
            disabled={generatedCards.length === 0}
            onClick={() =>
              dispatch({
                type: "append_cards",
                setId: currentSetId,
                cards: generatedCards.map((card, index) => ({
                  id: createId("card"),
                  rank: (currentSet?.cards.length ?? 0) + index + 1,
                  term: { text: card.term },
                  definition: { text: card.definition },
                  note: card.note,
                  isStarred: false
                }))
              })
            }
          >
            Ajouter au deck courant
          </button>
        </div>
        <div className="result-list">
          {generatedCards.map((card) => (
            <article className="result-row" key={`${card.term}-${card.definition}`}>
              <strong>{card.term}</strong>
              <span>{card.definition}</span>
              {card.note ? <small>{card.note}</small> : null}
            </article>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="AI Practice Test" subtitle="Generer un test depuis tes notes">
        <button
          className="button"
          disabled={!notes.trim() || Boolean(loadingLabel)}
          onClick={() => runTask("Practice Test", () => generateAIPracticeTest(notes), setPracticeQuestions)}
        >
          {loadingLabel === "Practice Test" ? "Generation..." : "Generer les questions"}
        </button>
        <div className="result-list">
          {practiceQuestions.map((question) => (
            <article className="result-row" key={question.question}>
              <strong>{question.question}</strong>
              <span>{question.answer}</span>
              <small>{question.rationale}</small>
            </article>
          ))}
        </div>
      </SectionCard>

      <SectionCard title="Auto-define & Explain" subtitle="Definitions et explications en contexte">
        <div className="form-grid">
          <label className="field">
            <span>Terme</span>
            <input value={term} onChange={(event) => setTerm(event.target.value)} />
          </label>
          <label className="field">
            <span>Contexte</span>
            <input value={context} onChange={(event) => setContext(event.target.value)} placeholder="Cours, chapitre, exercice..." />
          </label>
        </div>
        <div className="inline-actions">
          <button
            className="button"
            disabled={!term.trim() || Boolean(loadingLabel)}
            onClick={() => runTask("Auto-define", () => autoDefineTerm(term, context), setDefinition)}
          >
            {loadingLabel === "Auto-define" ? "Definition..." : "Auto-define"}
          </button>
          <button
            className="button button--secondary"
            disabled={!term.trim() || Boolean(loadingLabel)}
            onClick={() => runTask("Explain", () => explainTerm(term, context), setExplanation)}
          >
            {loadingLabel === "Explain" ? "Explication..." : "Explain"}
          </button>
        </div>
        {definition ? <article className="result-row"><strong>Definition</strong><span>{definition}</span></article> : null}
        {explanation ? <article className="result-row"><strong>Explanation</strong><span>{explanation}</span></article> : null}
      </SectionCard>

      <SectionCard title="Smart Grading" subtitle="Evaluer une reponse par comprehension">
        <div className="editor-meta">
          <label className="field">
            <span>Question</span>
            <textarea rows={3} value={prompt} onChange={(event) => setPrompt(event.target.value)} />
          </label>
          <label className="field">
            <span>Bonne reponse attendue</span>
            <textarea rows={3} value={expectedAnswer} onChange={(event) => setExpectedAnswer(event.target.value)} />
          </label>
          <label className="field">
            <span>Reponse etudiant</span>
            <textarea rows={3} value={learnerAnswer} onChange={(event) => setLearnerAnswer(event.target.value)} />
          </label>
        </div>
        <button
          className="button"
          disabled={!prompt.trim() || !expectedAnswer.trim() || !learnerAnswer.trim() || Boolean(loadingLabel)}
          onClick={() =>
            runTask("Smart Grading", () => smartGradeAnswer(prompt, expectedAnswer, learnerAnswer), (result) => {
              setGradingOutput(`${Math.round(result.score * 100)}% - ${result.isCorrect ? "Correct" : "A revoir"}\n${result.feedback}`);
            })
          }
        >
          {loadingLabel === "Smart Grading" ? "Evaluation..." : "Evaluer la reponse"}
        </button>
        {gradingOutput ? <pre className="result-pre">{gradingOutput}</pre> : null}
      </SectionCard>
    </div>
  );
}
