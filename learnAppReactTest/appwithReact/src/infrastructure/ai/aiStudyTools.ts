import { createStudyAIClient, getStudyAIStatus } from "./aiClientFactory";

function extractJsonBlock<T>(rawText: string): T {
  const fencedMatch = rawText.match(/```json\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1] : rawText;
  return JSON.parse(candidate) as T;
}

const client = createStudyAIClient();

export interface GeneratedFlashcard {
  term: string;
  definition: string;
  note?: string;
}

export interface GeneratedPracticeQuestion {
  question: string;
  answer: string;
  rationale: string;
}

export async function generateFlashcardsFromNotes(source: string): Promise<GeneratedFlashcard[]> {
  const response = await client.complete({
    task: "magic_notes",
    system:
      "Tu es un assistant pedagogique. Transforme les notes en flashcards utiles, concises et factuelles. Reponds uniquement en JSON.",
    prompt: `Cree entre 6 et 12 flashcards a partir du texte suivant. Format attendu: [{"term":"...","definition":"...","note":"..."}]\n\n${source}`,
    maxTokens: 1400,
    responseFormat: "json"
  });

  return extractJsonBlock<GeneratedFlashcard[]>(response);
}

export async function generateAIPracticeTest(source: string): Promise<GeneratedPracticeQuestion[]> {
  const response = await client.complete({
    task: "practice_test",
    system:
      "Tu es un generateur de tests d'entrainement. Tu renvoies uniquement du JSON, sans phrase d'introduction.",
    prompt: `Genere 8 questions de revision variees a partir de ces notes. Format JSON: [{"question":"...","answer":"...","rationale":"..."}]\n\n${source}`,
    maxTokens: 1500,
    responseFormat: "json"
  });

  return extractJsonBlock<GeneratedPracticeQuestion[]>(response);
}

export async function autoDefineTerm(term: string, context?: string): Promise<string> {
  const response = await client.complete({
    task: "auto_define",
    system: "Tu definis les termes de facon concise, claire et precise pour des fiches de revision.",
    prompt: `Donne une definition courte du terme suivant.\n\nTerme: ${term}\nContexte: ${context ?? "general"}`,
    responseFormat: "text"
  });

  return response.trim();
}

export async function explainTerm(term: string, context?: string): Promise<string> {
  const response = await client.complete({
    task: "explain",
    system: "Tu expliques les notions difficiles avec pedagogie, exemples simples et vocabulaire clair.",
    prompt: `Explique le terme suivant dans son contexte d'etude.\n\nTerme: ${term}\nContexte: ${context ?? "general"}`,
    responseFormat: "text"
  });

  return response.trim();
}

export interface SmartGradingResult {
  isCorrect: boolean;
  score: number;
  feedback: string;
}

export async function smartGradeAnswer(
  prompt: string,
  expectedAnswer: string,
  learnerAnswer: string
): Promise<SmartGradingResult> {
  const response = await client.complete({
    task: "smart_grading",
    system:
      "Tu evalues des reponses d'apprentissage par comprehension du concept, pas mot a mot. Tu reponds uniquement en JSON.",
    prompt:
      `Question: ${prompt}\nBonne reponse attendue: ${expectedAnswer}\nReponse de l'etudiant: ${learnerAnswer}\n\n` +
      'Retourne {"isCorrect":true|false,"score":0-1,"feedback":"..."}',
    maxTokens: 600,
    responseFormat: "json"
  });

  return extractJsonBlock<SmartGradingResult>(response);
}

export function isAIConfigured(): boolean {
  return client.isConfigured();
}

export function getAIStatus() {
  return getStudyAIStatus();
}
