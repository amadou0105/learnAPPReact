import type { StudyAIClient, StudyAIProviderId, StudyAIProxyResponse, StudyAIRequest } from "./aiTypes";

interface ProxyAIClientConfig {
  proxyUrl?: string;
  provider?: Exclude<StudyAIProviderId, "proxy">;
  model?: string;
}

export class ProxyAIClient implements StudyAIClient {
  private readonly proxyUrl?: string;
  private readonly provider?: Exclude<StudyAIProviderId, "proxy">;
  private readonly model?: string;

  constructor(config: ProxyAIClientConfig) {
    this.proxyUrl = config.proxyUrl;
    this.provider = config.provider;
    this.model = config.model;
  }

  isConfigured(): boolean {
    return Boolean(this.proxyUrl);
  }

  getConfigurationLabel(): string {
    return this.proxyUrl ? `Proxy IA securise${this.provider ? ` (${this.provider})` : ""}` : "Proxy IA non configure";
  }

  async complete(request: StudyAIRequest): Promise<string> {
    if (!this.proxyUrl) {
      throw new Error("Proxy IA non configure. Ajoute VITE_AI_PROXY_URL pour une architecture mobile securisee.");
    }

    const response = await fetch(this.proxyUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        provider: this.provider,
        model: this.model,
        ...request
      })
    });

    if (!response.ok) {
      throw new Error(`Proxy IA indisponible (${response.status})`);
    }

    const contentType = response.headers.get("content-type") ?? "";

    if (!contentType.includes("application/json")) {
      return response.text();
    }

    const data = (await response.json()) as StudyAIProxyResponse;

    if (data.error) {
      throw new Error(data.error);
    }

    return data.content ?? data.text ?? "";
  }
}
