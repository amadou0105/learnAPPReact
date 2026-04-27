# Learn App

Application web de revision inspiree de Quizlet, structuree pour rester evolutive.

## Stack

- React 18
- TypeScript
- Vite
- Stockage local via `localStorage`
- Adaptateur IA provider-agnostic avec proxy securise recommande pour mobile

## Architecture

```text
src/
  app/               # composition globale, shell, reducer, provider
  domain/study/      # modeles et moteurs purs (learn, test, import, recherche)
  infrastructure/    # persistance locale et adaptateurs externes (IA, stockage)
  features/          # vues UI par cas d'usage
  shared/            # composants reutilisables + utilitaires
  styles/            # theme global
```

## Fonctionnalites incluses

- Flashcards: flip 3D, shuffle, know/still learning, etoiles
- Learn: questions adaptatives, rounds, progression locale
- Test: QCM, vrai/faux, matching, ecrit, score final
- Editeur: creation de decks, import texte, dossiers
- Stats locales: progression par carte, historique, meilleur score
- IA: Magic Notes, Smart Grading, AI Practice Test, Auto-define, Explain

## Lancement

```bash
npm install
npm run dev
```

## Mobile natif

Base Capacitor iOS + Android incluse:

```bash
npm run mobile:sync
npm run mobile:ios
npm run mobile:android
```

## Variables d'environnement

Copier `.env.example` puis renseigner:

- `VITE_AI_PROXY_URL` pour un proxy backend recommande web + mobile
- `VITE_AI_PROVIDER` pour choisir `claude`, `openai` ou `ollama`
- `VITE_AI_MODEL` pour choisir le modele utilise par le backend
- `VITE_CLAUDE_API_KEY` reste possible seulement comme fallback demo local, pas pour une app mobile publiee

Voir aussi `docs/mobile-ai-provider.md` pour le contrat entre l'app et le proxy IA.

## Prochaines extensions conseillees

- Ajouter un backend/API pour synchro multi-appareils
- Introduire IndexedDB pour de gros volumes de cartes
- Finaliser les ecrans mobile page par page avant publication store (`docs/ios-mobile-app.md`)
- Remplacer le reducer global par des slices si le produit grossit
- Ajouter auth, partage, classes et collaboration temps reel
