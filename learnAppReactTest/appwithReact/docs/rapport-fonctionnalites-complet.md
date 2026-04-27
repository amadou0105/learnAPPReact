# Rapport complet des fonctionnalites - Learn App

## 1. Vue d'ensemble

Learn App est une application de revision type Quizlet, orientee mobile, avec une base web React/Vite et un emballage mobile via Capacitor pour iOS et Android.

Le produit couvre actuellement 5 grands blocs :

1. organisation du contenu
2. creation et edition de listes/decks
3. modes d'etude
4. statistiques locales
5. outils IA

Le projet est aujourd'hui fonctionnel comme prototype avance, avec :

- une bibliotheque de listes et de dossiers
- un editeur de decks
- un mode Flashcards
- un mode Learn adaptatif
- un mode Test configurable
- des statistiques locales separees par mode
- un espace IA brancheable a un proxy backend ou a Claude en mode legacy

## 2. Architecture technique

### 2.1 Stack actuelle

- frontend : React 18
- build : Vite
- langage : TypeScript
- mobile : Capacitor iOS / Android
- stockage local : `localStorage`
- lecture PDF : `pdfjs-dist`

### 2.2 Organisation logique

Le code est structure en plusieurs couches :

- `src/domain/study/`
  logique metier pure : moteurs Learn/Test, validation de reponses, import, langues, modeles
- `src/app/state/`
  etat global, reducer, selectors, seed data
- `src/features/`
  ecrans fonctionnels : dashboard, library, editor, flashcards, learn, test, stats, ai
- `src/infrastructure/`
  integration avec IA, stockage local et import de fichiers

### 2.3 Etat global

L'application repose sur un `AppState` central avec :

- la vue courante
- le deck selectionne
- le dossier selectionne
- les decks
- les dossiers
- l'etat de l'editeur
- les stats locales
- les sessions Flashcards / Learn / Test
- l'historique des sessions

Les donnees sont hydratees au lancement puis sauvegardees automatiquement dans `localStorage`.

## 3. Modele de donnees

### 3.1 Carte

Une carte contient :

- un `term`
- une `definition`
- un `rank`
- un flag `isStarred`
- eventuellement une `note`
- eventuellement une `languageCode` par face
- potentiellement `imageUrl` et `audioUrl` dans le modele, meme si ces medias ne sont pas encore exploites partout

### 3.2 Deck / liste

Une liste contient :

- `id`
- `title`
- `description`
- `tags`
- `folderIds`
- `termLanguageCode`
- `definitionLanguageCode`
- `createdAt`
- `updatedAt`
- `cards`

### 3.3 Dossier

Un dossier contient :

- `id`
- `name`
- `description`
- `setIds`
- `createdAt`

### 3.4 Progression locale

Chaque carte peut avoir une progression locale avec :

- `status` : `not_studied`, `still_learning`, `mastered`
- `recallProbability`
- `answerHistory`
- `streak`
- `timesSeen`
- `lastStudiedAt`
- `sortStatus`

### 3.5 Progression separee par mode

Point tres important : la progression locale est separee par mode via `progressByMode`.

Les modes suivis sont :

- `flashcards`
- `learn`
- `test`

Donc :

- une session Learn n'ecrase pas les stats Flashcards
- une session Test n'ecrase pas les stats Learn
- les stats sont volontairement segmentees par mode

Il existe aussi `progressBySet`, mais aujourd'hui la logique vivante du projet repose surtout sur `progressByMode`.

## 4. Donnees de depart

Le projet demarre avec un deck de demonstration :

- titre : `Bases de biologie cellulaire`
- 10 cartes
- tags : `biologie`, `cellule`, `demo`
- langues par defaut : francais / francais

Il existe aussi un dossier de depart :

- `Sciences`

Ce seed sert de demo initiale tant qu'aucune sauvegarde locale n'existe.

## 5. Navigation et ecrans

L'application a les vues suivantes :

- `dashboard`
- `library`
- `folder_detail`
- `set_detail`
- `editor`
- `flashcards`
- `learn`
- `test`
- `stats`
- `ai`

### 5.1 Navigation desktop

En desktop, la navigation principale est dans une sidebar avec 3 groupes :

- organisation
- revision
- outils

### 5.2 Navigation mobile

En mobile, l'app utilise une barre de navigation basse avec :

- Accueil
- Bibliotheque
- Creer
- Stats
- IA

Certaines vues ont aussi un header mobile integre, simplifie specialement pour iPhone.

## 6. Accueil

L'accueil a ete simplifie sur mobile.

### 6.1 Fonction principale

L'ecran d'accueil sert a :

- reprendre la derniere liste etudiee
- afficher quelques listes recentes
- proposer des acces rapides

### 6.2 Logique

Le deck mis en avant est determine a partir de `selectMostRecentlyStudiedSet`.

Cette selection repose sur :

- l'historique des sessions
- les dates `lastStudiedAt` des progres locaux

### 6.3 Etat actuel

Version mobile actuelle :

- plus minimaliste qu'avant
- orientee "reprise rapide"
- moins de panneaux visibles en meme temps

## 7. Bibliotheque

La bibliotheque gere :

- les listes/decks
- les dossiers
- la recherche
- le tri
- l'acces direct au detail d'une liste

### 7.1 Recherche

La recherche ne se limite pas au titre.

Elle cherche aussi dans :

- la description
- les tags
- les termes
- les definitions

### 7.2 Tri

Deux vues principales sont utilisees :

- `creation`
- `recemment`

En pratique, les groupes visibles peuvent etre bases sur :

- `createdAt`
- `lastStudiedAt`
- `updatedAt` dans certains contextes

### 7.3 Dossiers

Les dossiers sont affiches dans la bibliotheque.

Un dossier peut etre ouvert pour afficher uniquement :

- les listes qui lui appartiennent

### 7.4 Actions sur une liste

Chaque liste peut etre :

- ouverte
- modifiee
- dupliquee
- inspectee
- supprimee

Sur mobile, le deck est tappable directement et un bouton `...` ouvre les options.

### 7.5 Duplication

La duplication cree :

- un nouveau deck
- un nouvel ID
- de nouvelles cartes avec nouveaux IDs
- un titre du type `copie`, `copie 2`, etc.

### 7.6 Suppression

La suppression d'une liste retire aussi :

- son historique
- sa progression locale
- son rattachement aux dossiers
- les sessions Learn/Test/Flashcards si elles pointent vers elle

## 8. Detail d'une liste

Le detail d'une liste sert de fiche centrale.

### 8.1 Informations affichees

- titre
- description
- nombre de cartes
- date de creation
- date de mise a jour
- derniere etude
- tags
- progression locale

### 8.2 Actions proposees

Depuis cette vue, on peut :

- lancer Flashcards
- ouvrir Learn
- ouvrir Test
- ouvrir Stats
- modifier la liste
- aller vers l'IA

### 8.3 Apercu de carte

La vue detail contient aussi un apercu navigable :

- carte precedente / suivante
- flip terme / definition

### 8.4 Sections par statut

Les cartes sont regroupees en sections :

- `A revoir`
- `Pas encore etudiees`
- `Masterisees`

Chaque ligne de carte peut montrer :

- le terme
- la definition
- son statut
- la date de dernier passage
- un bouton etoile
- un bouton modifier

## 9. Editeur / creation de liste

L'editeur a deux modes :

- `browse`
- `edit`

### 9.1 Mode browse

Le mode browse sert a :

- voir les listes existantes
- ouvrir une liste a modifier
- creer une nouvelle liste
- creer un dossier
- supprimer plusieurs listes en selection

#### Actions disponibles

- `Nouvelle liste`
- `Nouveau dossier`
- `Selectionner`

En mode selection :

- plusieurs listes deviennent selectionnables
- un bouton `Supprimer` apparait
- un pop-up de confirmation liste les titres a supprimer

### 9.2 Mode edit

Le mode edit sert a :

- creer une nouvelle liste
- modifier une liste existante

Il existe deux cas :

- brouillon de creation
- brouillon d'edition d'une liste sauvegardee

### 9.3 Validation de creation / modification

Le deck ne peut etre valide que si :

- le titre n'est pas vide
- il y a au moins une carte

Deux actions distinctes existent :

- `Creer le deck`
- `Valider les modifications`

### 9.4 Champs deck

Un deck peut etre modifie via :

- titre
- description
- tags
- langue des termes
- langue des definitions
- dossier

### 9.5 Langues de deck

Le deck supporte une langue globale pour :

- les termes
- les definitions

Ces langues sont synchronisees au niveau du deck, pas choisies carte par carte dans l'UI actuelle.

### 9.6 Dossiers

Un deck peut etre range dans un seul dossier a la fois dans l'usage actuel.

Techniquement `folderIds` est un tableau, mais l'interface et l'action `set_set_folder` n'en utilisent qu'un seul.

### 9.7 Cartes dans l'editeur

Pour chaque carte, on peut :

- changer le terme
- changer la definition
- ajouter / retirer une etoile
- supprimer la carte
- la deplacer par glisser-deposer
- inserer une nouvelle carte entre deux cartes
- ajouter une carte a la fin

### 9.8 Creation de brouillon

Quand on cree une nouvelle liste, un brouillon est initialise avec :

- titre vide
- description vide
- 2 cartes vides

### 9.9 Sauvegarde

Quand on cree un deck :

- le brouillon devient une vraie liste
- un nouvel ID `set` est cree

Quand on modifie un deck sauvegarde :

- les changements sont appliques sur une copie de travail
- puis confirms par `Valider les modifications`

## 10. Import de cartes

L'editeur permet d'importer des cartes par :

- texte colle
- fichier `.txt`
- fichier `.pdf`

### 10.1 Formats de separation

Separateurs supportes :

- tiret
- virgule
- deux-points
- tabulation
- separateur personnalise

### 10.2 Variantes de ponctuation

L'import tient compte de variantes utiles, notamment :

- virgule arabe `،`
- deux-points larges `：`
- tirets variants `-`, `–`, `—`

### 10.3 Regle de parsing

La logique d'import suppose :

- une carte par ligne
- un terme a gauche
- une definition a droite

Les lignes invalides sont ignorees.

### 10.4 Import PDF

Le PDF est lu via `pdfjs-dist`.

Le moteur :

- reconstruit les lignes
- gere l'ordre des blocs
- prend en compte les lignes majoritairement RTL
- recompose proprement la ponctuation

### 10.5 Support arabe

Oui, l'arabe est pris en compte dans :

- l'extraction PDF
- les ponctuations d'import
- la direction RTL
- la detection de langue

## 11. Langues et TTS

### 11.1 Langues supportees

13 langues principales sont definies :

- anglais
- francais
- espagnol
- neerlandais
- arabe
- allemand
- italien
- portugais
- russe
- turc
- japonais
- coreen
- chinois

### 11.2 Detection de langue

Une detection heuristique existe a partir du texte :

- alphabet arabe
- alphabet cyrillique
- kana / japonais
- hangul / coreen
- ideogrammes chinois
- regex lexicales pour plusieurs langues latines

### 11.3 Direction du texte

La direction d'affichage peut devenir :

- `rtl` pour l'arabe
- `auto` pour le reste

### 11.4 TTS

Le projet a deux comportements TTS differents :

- en Flashcards : selection de voix adapte a la langue du contenu via `speechSynthesis`
- en Learn : lecture disponible mais actuellement forcee en `fr-FR`

Donc le TTS multilingue est bien mieux abouti en Flashcards que dans Learn.

## 12. Mode Flashcards

Le mode Flashcards est un mode de revision simple et rapide.

### 12.1 Fonctionnalites principales

- affichage d'une carte
- flip manuel
- progression dans la pile
- boutons `A revoir` / `Connu`
- navigation `Precedent`, `Retourner`, `Suivant`
- recap final des cartes a revoir
- relance d'une nouvelle boucle avec uniquement les cartes a revoir

### 12.2 Logique de session

La session maintient :

- `cardOrder`
- `currentIndex`
- `sessionCardStatusById`
- `flipped`
- `showBothSides`
- `shuffled`
- `studyStarredOnly`

### 12.3 Options

Options disponibles :

- melanger les cartes
- filtrer sur cartes etoilees
- afficher les deux faces
- activer / desactiver TTS
- redemarrer la session Flashcards

### 12.4 Logique de tri

Quand l'utilisateur choisit :

- `Connu` -> la carte est marquee `know`
- `A revoir` -> la carte est marquee `still_learning`

Quand toutes les cartes ont ete vues :

- si des cartes sont `A revoir`, une modale affiche la liste
- `Continuer` relance une boucle avec seulement ces cartes

### 12.5 Progression locale

Chaque action Flashcards cree aussi une trace dans `progressByMode.flashcards`.

### 12.6 Raccourcis clavier

Raccourcis supportes :

- `ArrowUp` ou `Espace` : retourner la carte
- `ArrowRight` : `Connu`
- `ArrowLeft` : `A revoir`
- `Escape` : fermer les options

## 13. Mode Learn

Le mode Learn est le moteur le plus riche du projet.

Il a deux sous-fonctionnements :

- `series`
- `flashcard`

### 13.1 Configuration Learn

Avant de lancer la session, on peut regler :

- le sens de reponse
- les types de questions
- le filtre etoiles
- le melange
- la synthese vocale
- le niveau de correction
- la retape apres erreur

### 13.2 Sens de reponse

Valeurs possibles :

- repondre par le terme
- repondre par la definition
- alterner les deux

Quand `both` est actif :

- le moteur alterne selon le compteur de questions repondues

### 13.3 Types de questions

Types disponibles :

- choix multiple
- vrai / faux
- ecrit
- cartes

Si `cartes` est seul :

- Learn passe en mode `flashcard`

Sinon :

- Learn passe en mode `series`

### 13.4 Filtre d'entree

Quand la session Learn demarre :

- seules les cartes non `mastered` du mode Learn sont eligibles
- si `studyStarredOnly` est actif, seules les cartes etoilees sont prises

### 13.5 Taille des series

La taille de serie est actuellement :

- 10 cartes

### 13.6 Regle de maitrise

Le comportement reel du moteur est le suivant :

#### Si bonne reponse

- si la carte n'avait aucun retour en attente, elle devient directement `mastered`
- si la carte avait `pendingSuccesses > 0`, chaque bonne reponse reduit ce compteur
- quand `pendingSuccesses` arrive a `0`, la carte devient `mastered`

#### Si erreur

- la carte devient non maitrisee
- `pendingSuccesses` passe a `2`
- la carte est programmee en serie `S+1`
- la carte est programmee en serie `S+2`

#### Si erreur sur une reprogrammation

- la carte est reinitialisee
- `pendingSuccesses` redevient `2`
- elle est a nouveau reprogramee en `S+1` et `S+2`

### 13.7 Garantie anti-doublon

La construction d'une serie se fait avec un `Set`, ce qui evite qu'une carte apparaisse deux fois dans la meme serie.

### 13.8 Fin de serie

A la fin de chaque serie en mode `series` :

- un recapitulatif s'affiche
- cartes maitrisees
- cartes a revoir
- bouton `Continuer`

### 13.9 Types de questions Learn

#### Choix multiple

- 4 propositions
- 1 bonne reponse
- des distracteurs tires des autres cartes

#### Vrai / Faux

- une affirmation est construite
- parfois correcte
- parfois basee sur une mauvaise association

#### Ecrit

- champ de reponse libre
- validation avec tolerance configurable
- bouton `Je ne sais pas`

#### Cartes

- flip manuel
- bouton `Connu`
- bouton `A revoir`
- boucle specifique sur les cartes non reussies

### 13.10 Feedback et auto-avance

Quand la reponse est correcte :

- un message de bonne reponse apparait
- la question suivante part automatiquement apres 2.5 secondes

Quand la reponse est fausse :

- la bonne reponse est affichee
- l'utilisateur peut continuer
- si question ecrite, un bouton `J'avais raison` peut forcer la reussite

### 13.11 Retape de la bonne reponse

Si l'option est active :

- une erreur en ecrit peut imposer de retaper la bonne reponse
- la continuation est bloquee tant que la retape stricte n'est pas correcte

### 13.12 Raccourci Enter

Le mode Learn supporte `Enter` :

- pour valider une reponse ecrite
- ou pour continuer apres feedback si les conditions sont remplies

### 13.13 Progression locale Learn

Chaque reponse Learn :

- alimente `progressByMode.learn`
- met a jour le statut local de la carte
- augmente l'historique
- calcule une `recallProbability`

### 13.14 Historique Learn

Quand la session se termine :

- un enregistrement `history` est cree
- `kind = learn`
- avec `correctCount`, `totalCount`, `score`, `startedAt`, `endedAt`

## 14. Validation des reponses ecrites

Le moteur de validation textuelle utilise :

- normalisation du texte
- distance de Levenshtein
- seuil variable selon le niveau de correction

### 14.1 Niveaux

- `flexible`
- `moderate`
- `strict`

### 14.2 Logique

`strict` :

- distance autorisee = 0

`moderate` :

- petite tolerance

`flexible` :

- tolerance plus large

## 15. Mode Test

Le mode Test est un mode d'evaluation plus lineaire.

### 15.1 Configuration

Avant de lancer le test, on peut choisir :

- nombre de questions
- direction de reponse
- types de questions
- cartes etoilees uniquement
- chronometre

### 15.2 Types de questions

Le moteur supporte :

- choix multiple
- vrai / faux
- associer
- ecrit

### 15.3 Direction

Deux sens possibles :

- repondre par definition
- repondre par terme

### 15.4 Session Test

Une session contient :

- la liste des questions
- le temps de depart
- les reponses utilisateur
- le resultat final apres soumission

### 15.5 Associer

Le mode `matching` :

- prend jusqu'a 4 cartes
- cree des paires
- fournit une liste d'options a associer

### 15.6 Soumission

Quand on soumet :

- la session est corrigee
- un `score` final est calcule
- un detail question par question est genere
- un historique `test` est ajoute

### 15.7 Correction du mode Test

#### Choix multiple

- exact si `userAnswerId === correctOptionId`

#### Vrai / Faux

- exact si la valeur correspond a `isTrue`

#### Ecrit

- actuellement compare en mode exact normalise
- donc plus strict que Learn

#### Matching

- les paires justes comptent de maniere fractionnelle
- le score final peut donc etre decimal avant arrondi

## 16. Statistiques locales

Le mode Stats permet de consulter des stats par mode.

### 16.1 Modes de stats disponibles

- Learn
- Flashcards
- Test

### 16.2 Resume global

Pour le deck courant, les stats affichent :

- `Not studied`
- `Still learning`
- `Mastered`
- `Best test`

### 16.3 Suivi par carte

Pour chaque carte :

- statut
- recall probability

### 16.4 Historique

Les sessions terminees sont listees avec :

- type de session
- date
- score
- bonnes reponses / total

### 16.5 Reset des stats

Le bouton `Redemarrer les stats` :

- supprime progression locale du deck
- supprime progression par mode
- supprime l'historique du deck
- reset certains etats de session actifs

Important :

- le reset se fait au niveau du deck
- pas uniquement pour un seul mode

## 17. IA

Le module IA expose 5 outils principaux.

### 17.1 Magic Notes

Entree :

- texte / notes collees

Sortie :

- 6 a 12 flashcards JSON

Ensuite :

- les cartes peuvent etre ajoutees au deck courant

### 17.2 AI Practice Test

Entree :

- notes brutes

Sortie :

- 8 questions generees avec reponse et rationale

### 17.3 Auto-define

Entree :

- un terme
- eventuellement un contexte

Sortie :

- une definition courte

### 17.4 Explain

Entree :

- un terme
- eventuellement un contexte

Sortie :

- une explication pedagogique

### 17.5 Smart Grading

Entree :

- question
- bonne reponse attendue
- reponse etudiant

Sortie :

- `isCorrect`
- `score`
- `feedback`

### 17.6 Architecture IA

Le client IA privilegie aujourd'hui :

- un proxy backend via `VITE_AI_PROXY_URL`

Ce proxy peut ensuite brancher :

- Claude
- OpenAI
- Ollama

Il existe aussi un mode legacy :

- Claude direct
- via `VITE_CLAUDE_PROXY_URL` ou `VITE_CLAUDE_API_KEY`

### 17.7 Positionnement mobile

L'architecture recommandee pour la version mobile est clairement :

- proxy backend
- cles IA cote serveur

Et non :

- cle API exposee dans l'app

## 18. Persistance et stockage

L'application sauvegarde un snapshot complet dans `localStorage`.

### 18.1 Ce qui est persiste

- decks
- dossiers
- brouillons editeur
- progression locale
- historique
- sessions Flashcards / Learn / Test si valides
- recherche
- selection courante

### 18.2 Robustesse

Le `hydrateSnapshot` :

- verifie la validite de certaines structures
- rehydrate les langues
- securise la selection de deck
- reconstruit les etats incoherents si besoin

## 19. Mobile et iOS / Android

Le projet a une base mobile via Capacitor.

### 19.1 Scripts disponibles

- `npm run mobile:sync`
- `npm run mobile:ios`
- `npm run mobile:android`

### 19.2 iOS / clavier

Le projet a deja un reglage Capacitor clavier pour eviter que la barre basse remonte au-dessus du clavier sur iPhone.

### 19.3 Etat mobile actuel

Le mobile a commence une vraie refonte visuelle sur :

- Accueil
- Bibliotheque
- Creer / Editeur

L'objectif recent a ete de rendre ces vues :

- plus simples
- plus intuitives
- plus "app mobile"
- moins "desktop compresse"

## 20. Points forts actuels

Les points deja solides sont :

- structure de donnees claire
- progression locale par mode
- moteur Learn avec reprogrammation S+1 / S+2
- recap de fin de serie Learn
- mode Flashcards avec boucle de reprise
- import texte / PDF / TXT
- support multilingue de base
- base mobile iOS / Android via Capacitor
- architecture IA deja pensee pour un backend proxy

## 21. Limites et points perfectibles

Le projet est avance, mais pas encore "produit final".

### 21.1 Cote UI / UX

- certaines vues restent encore a unifier visuellement
- le mobile est en transition vers une vraie identite plus simple

### 21.2 Cote Learn

- TTS Learn n'est pas encore multilingue comme Flashcards
- la logique est solide, mais le moteur meriterait d'etre encore isole dans une architecture plus modulaire si migration Flutter

### 21.3 Cote Test

- la correction ecrite du mode Test est plus simple que celle de Learn
- pas de feedback progressif pendant le test

### 21.4 Cote IA

- la qualite depend entierement du provider branche
- pas de backend fourni dans ce repo
- l'UI existe, mais l'exploitation reelle depend de la config externe

### 21.5 Cote stockage

- tout est local
- pas encore de sync compte / cloud / multi-device

### 21.6 Cote analytics

- pas de statistiques avancees de temps moyen par question
- pas de tableau d'analyse poussee par type d'erreur

## 22. Conclusion

Etat actuel du projet :

- Learn App est deja bien plus qu'une maquette
- la logique metier des modes d'etude est reelle
- l'editeur est riche
- l'import et les stats locales sont en place
- l'IA est branchable
- le mobile est en cours de simplification pour devenir plus propre

Si le projet est migre vers Flutter plus tard, les parties les plus reutilisables seront :

- le modele de donnees
- les regles metier Learn / Flashcards / Test
- la structure des options
- la logique d'import
- la strategie IA

Les parties a reimplementer presque entierement seraient surtout :

- l'UI
- la navigation
- l'etat React / reducer
- le rendu mobile visuel
