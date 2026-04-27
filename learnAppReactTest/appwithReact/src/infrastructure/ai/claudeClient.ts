import type { StudyAIClient, StudyAIRequest } from "./aiTypes";

interface ClaudeRequest {
  system?: string;
  prompt: string;
  maxTokens?: number;
}

interface ClaudeClientConfig {
  proxyUrl?: string;
  apiKey?: string;
  model?: string;
}

export class ClaudeClient implements StudyAIClient {
  private readonly proxyUrl?: string;
  private readonly apiKey?: string;
  private readonly model: string;

  constructor(config: ClaudeClientConfig) {
    this.proxyUrl = config.proxyUrl;
    this.apiKey = config.apiKey;
    this.model = config.model ?? "claude-3-5-sonnet-latest";
  }

  isConfigured(): boolean {
    return Boolean(this.proxyUrl || this.apiKey);
  }

  getConfigurationLabel(): string {
    if (this.proxyUrl) {
      return "Claude via proxy legacy";
    }

    if (this.apiKey) {
      return "Claude direct navigateur (demo)";
    }

    return "Claude non configure";
  }

  async complete(request: ClaudeRequest | StudyAIRequest): Promise<string> {
    if (this.proxyUrl) {
      const response = await fetch(this.proxyUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: request.maxTokens ?? 900,
          system: request.system,
          prompt: request.prompt
        })
      });

      if (!response.ok) {
        throw new Error(`Proxy Claude indisponible (${response.status})`);
      }

      const data = (await response.json()) as { content?: string };
      return data.content ?? "";
    }

    if (!this.apiKey) {
      throw new Error("Claude n'est pas configure. Ajoute VITE_CLAUDE_PROXY_URL ou VITE_CLAUDE_API_KEY.");
    }

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: request.maxTokens ?? 900,
        system: request.system,
        messages: [
          {
            role: "user",
            content: request.prompt
          }
        ]
      })
    });

    if (!response.ok) {
      throw new Error(`Claude API indisponible (${response.status})`);
    }

    const data = (await response.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };

    return data.content?.find((item) => item.type === "text")?.text ?? "";
  }
}
