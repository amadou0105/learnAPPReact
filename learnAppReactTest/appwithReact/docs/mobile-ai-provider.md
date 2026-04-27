# Mobile-ready AI provider

L'app ne doit jamais stocker de cle Claude/OpenAI dans le frontend ou dans une app mobile.
Le flux cible est:

```text
Web/PWA/Mobile
  -> VITE_AI_PROXY_URL
    -> backend securise
      -> Claude, OpenAI, Ollama ou autre provider
```

## Variables cote app

```env
VITE_AI_PROXY_URL=https://ton-api.example.com/ai/study-tools
VITE_AI_PROVIDER=claude
VITE_AI_MODEL=claude-3-5-sonnet-latest
```

`VITE_AI_PROVIDER` peut valoir `claude`, `openai` ou `ollama`.
La cle secrete reste cote backend, par exemple `CLAUDE_API_KEY` ou `OPENAI_API_KEY`.

## Contrat du proxy

L'app envoie:

```json
{
  "provider": "claude",
  "model": "claude-3-5-sonnet-latest",
  "task": "magic_notes",
  "system": "Tu es un assistant pedagogique...",
  "prompt": "Cree des flashcards...",
  "maxTokens": 1400,
  "responseFormat": "json"
}
```

Le backend repond:

```json
{
  "content": "[{\"term\":\"...\",\"definition\":\"...\"}]"
}
```

En erreur:

```json
{
  "error": "Quota depasse ou provider indisponible."
}
```

## Taches prevues

- `magic_notes`
- `practice_test`
- `auto_define`
- `explain`
- `smart_grading`

## Backend conseille pour la suite

Pour une app mobile, le plus simple et robuste sera une route unique:

```text
POST /ai/study-tools
```

Elle devra:

- verifier l'utilisateur si on ajoute une auth;
- limiter le nombre de requetes par jour;
- choisir le provider (`claude`, `openai`, `ollama`);
- garder les cles API uniquement en variables serveur;
- renvoyer seulement `{ "content": "..." }` a l'app.
