/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_AI_PROXY_URL?: string;
  readonly VITE_AI_PROVIDER?: "claude" | "openai" | "ollama";
  readonly VITE_AI_MODEL?: string;
  readonly VITE_CLAUDE_MODEL?: string;
  readonly VITE_CLAUDE_PROXY_URL?: string;
  readonly VITE_CLAUDE_API_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
