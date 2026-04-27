import { ClaudeClient } from "./claudeClient";
import type { StudyAIClient, StudyAIProviderId, StudyAIStatus } from "./aiTypes";
import { ProxyAIClient } from "./proxyAIClient";

function resolveProvider(value?: string): Exclude<StudyAIProviderId, "proxy"> | undefined {
  if (value === "claude" || value === "openai" || value === "ollama") {
    return value;
  }

  return undefined;
}

const proxyClient = new ProxyAIClient({
  proxyUrl: import.meta.env.VITE_AI_PROXY_URL,
  provider: resolveProvider(import.meta.env.VITE_AI_PROVIDER),
  model: import.meta.env.VITE_AI_MODEL
});

const legacyClaudeClient = new ClaudeClient({
  proxyUrl: import.meta.env.VITE_CLAUDE_PROXY_URL,
  apiKey: import.meta.env.VITE_CLAUDE_API_KEY,
  model: import.meta.env.VITE_CLAUDE_MODEL
});

export function createStudyAIClient(): StudyAIClient {
  return proxyClient.isConfigured() ? proxyClient : legacyClaudeClient;
}

export function getStudyAIStatus(): StudyAIStatus {
  if (proxyClient.isConfigured()) {
    return {
      configured: true,
      provider: "proxy",
      label: proxyClient.getConfigurationLabel(),
      message: "Architecture mobile prete: l'app appelle un proxy backend, les cles IA restent cote serveur."
    };
  }

  if (legacyClaudeClient.isConfigured()) {
    return {
      configured: true,
      provider: "claude",
      label: legacyClaudeClient.getConfigurationLabel(),
      message: "Mode demo configure. Pour une app mobile, remplace ce mode par VITE_AI_PROXY_URL avant publication."
    };
  }

  return {
    configured: false,
    provider: "none",
    label: "IA non configuree",
    message: "Configure VITE_AI_PROXY_URL pour brancher Claude, OpenAI ou Ollama via un backend securise."
  };
}
