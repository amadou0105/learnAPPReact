export type StudyAITask =
  | "magic_notes"
  | "practice_test"
  | "auto_define"
  | "explain"
  | "smart_grading";

export type StudyAIProviderId = "proxy" | "claude" | "openai" | "ollama";

export interface StudyAIRequest {
  task: StudyAITask;
  system?: string;
  prompt: string;
  maxTokens?: number;
  responseFormat?: "text" | "json";
}

export interface StudyAIClient {
  isConfigured(): boolean;
  complete(request: StudyAIRequest): Promise<string>;
  getConfigurationLabel(): string;
}

export interface StudyAIStatus {
  configured: boolean;
  provider: StudyAIProviderId | "none";
  label: string;
  message: string;
}

export interface StudyAIProxyRequest extends StudyAIRequest {
  provider?: Exclude<StudyAIProviderId, "proxy">;
  model?: string;
}

export interface StudyAIProxyResponse {
  content?: string;
  text?: string;
  error?: string;
}
