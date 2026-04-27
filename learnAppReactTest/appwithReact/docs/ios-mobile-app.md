# Base mobile native

La base actuelle garde toute l'app React et l'emballe dans une vraie base Capacitor iOS + Android:

- layout mobile avec fond beige, cartes blanches/noires et navigation basse;
- safe areas mobiles via `viewport-fit=cover`;
- mode installable via manifest web app;
- projets natifs `ios/` et `android/`;
- architecture compatible avec un backend proxy pour l'IA.

## Ce que fait `npm run dev`

Cette commande lance la version web React:

```bash
npm run dev
```

Tu peux l'ouvrir dans Safari/Chrome en mode responsive, mais cela ne remplace pas une vraie WebView native.

## Workflow mobile recommande

Synchroniser les assets web vers iOS + Android:

```bash
npm run mobile:sync
```

Ouvrir le projet iOS:

```bash
npm run mobile:ios
```

Ouvrir le projet Android:

```bash
npm run mobile:android
```

## Commandes Capacitor brutes

Si besoin, les commandes equivalentes restent:

```bash
npm run build
npx cap sync
npx cap open ios
npx cap open android
```

Important: les cles IA doivent rester sur un backend/proxy, pas dans l'app mobile.
