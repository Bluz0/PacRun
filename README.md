# 🟡 PacRun

> **Échappe aux fantômes, valide ton parcours.**
> Jeu de course à pied en extérieur inspiré du principe « mange les pastilles, fuis les fantômes » : la carte de ton quartier devient le labyrinthe, ton GPS fait avancer ton personnage.

---

## Sommaire

1. [Présentation](#-présentation)
2. [Mode d'emploi (joueur)](#-mode-demploi-joueur)
3. [Architecture du projet](#-architecture-du-projet)
4. [Installation (développement)](#-installation-développement)
5. [Déploiement](#-déploiement)
6. [API REST](#-api-rest)
7. [Configuration du gameplay](#-configuration-du-gameplay)
8. [Roadmap](#-roadmap)

---

## 📌 Présentation

| Élément        | Technologie |
|----------------|-------------|
| Application    | React Native 0.87 (Android, iOS non testé), React Navigation |
| Carte          | MapLibre GL JS dans une WebView, tuiles vectorielles **hors ligne** (PMTiles Protomaps / OpenStreetMap) |
| Géolocalisation| `react-native-geolocation-service` |
| API            | Node.js 22 + Express 5 |
| Base de données| MongoDB Atlas (Mongoose) |
| Itinéraires    | [OpenRouteService](https://openrouteservice.org/) (appelé côté serveur) |
| Hébergement    | Render — <https://pacrun.onrender.com> |

Zone couverte par la carte hors ligne : Chambéry, Le Bourget-du-Lac, Aix-les-Bains et le lac du Bourget.

---

## 🎮 Mode d'emploi (joueur)

### Premier lancement
1. Ouvre l'application et **choisis un pseudo** (demandé une seule fois, conservé sur le téléphone).
2. **Autorise la localisation** quand Android le demande : sans GPS, le jeu utilise une position par défaut.

### Lancer une partie
1. Depuis l'**Accueil**, appuie sur jouer pour ouvrir la **Sélection du parcours**.
2. Chaque carte de parcours indique : difficulté, distance 📏, temps limite ⏱️ et nombre de fantômes 👻.
3. Choisis un parcours : la carte s'ouvre centrée sur toi et le tracé jusqu'à l'arrivée s'affiche.
4. **Cours !** Ton personnage suit ta position GPS réelle.

### Règles
| Élément | Effet |
|---------|-------|
| ⚪ Pastille | +10 points, +3 s au chrono |
| 🔵 Pastille de pouvoir (1 sur 8) | +50 points, 8 s pendant lesquelles tu peux **manger les fantômes** (+200) |
| 🍒 Fruit bonus | Apparaît régulièrement dans les rues proches : +300 points, +15 s (disparaît après 30 s) |
| 👻 Fantôme | S'il t'attrape (≤ 10 m) : −50 points, −10 s, puis 4 s d'immunité |
| 🏁 Arrivée | Atteins-la (≤ 20 m) avant la fin du chrono pour **gagner** |

Les fantômes alternent entre **dispersion** (court répit) et **chasse**. Leur vitesse s'adapte à la tienne, mais plafonne à ~16 km/h : en sprintant, tu peux les semer. Ils ne s'arrêtent jamais complètement (marche rapide minimum).

Une flèche dans le HUD indique la direction à suivre, avec les étapes de navigation en français.

### Hors ligne
- La carte est intégrée à l'APK : **aucune connexion n'est nécessaire pour jouer**.
- Les parcours sont téléchargés au démarrage et gardés sur le téléphone ; le bandeau « 📡 Hors ligne » indique qu'on utilise la copie locale.
- Les parties terminées hors ligne sont envoyées au serveur au prochain lancement avec connexion.

### Profil
L'écran **Dossier Joueur** affiche tes statistiques (parties, scores…) synchronisées avec l'API.

### Tester sans courir (émulateur / Lockito)
Chaque parcours est exportable en GPX : `GET https://pacrun.onrender.com/courses/<id>/gpx`.
Importe le fichier dans une application de faux GPS (ex. **Lockito**) pour simuler le trajet.

> ⏳ L'API Render (offre gratuite) se met en veille après ~15 min d'inactivité : le premier chargement peut prendre 30 à 60 s.

---

## 🗂 Architecture du projet

```
PacRun/
├── app/                         Application React Native
│   ├── App.tsx                  Navigation (Pseudo → Accueil → Parcours → Jeu / Profil / Réglages)
│   ├── scripts/
│   │   ├── build-map.mjs        Génère la carte hors ligne + librairies (assets/web/)
│   │   └── snapshot-courses.mjs Copie les tracés depuis l'API vers src/data/courseRoutes.ts
│   ├── android/app/src/main/assets/web/   Carte .pmtiles, MapLibre, police (générés)
│   └── src/
│       ├── api/                 Client HTTP et URL de l'API (config.ts)
│       ├── screens/             Écrans : Home, Username, CourseSelect, Game, Profil, Setting
│       ├── hooks/               GPS (usePlayerLocation), parcours, tracé, stats joueur
│       ├── services/            Stockage local, joueur, parcours, envoi des parties
│       ├── data/                Parcours de secours embarqués (hors ligne)
│       └── game/
│           ├── config.ts        Tous les réglages du gameplay
│           ├── buildGameHtml.ts Assemble la page web de la carte
│           └── web/             Code exécuté DANS la WebView
│               ├── state.ts     Variables de la partie
│               ├── geo.ts       Calculs distance / angle
│               ├── graph.ts     Graphe des rues (déplacement des fantômes)
│               ├── track.ts     Position sur le tracé
│               ├── map.ts       Carte, brouillard, joueur, tracé
│               ├── hud.ts       Score, chrono, flèche
│               ├── pellets.ts   Pastilles + mode pouvoir
│               ├── fruits.ts    Fruits bonus
│               ├── ghosts.ts    IA des fantômes
│               ├── game.ts      Boucles, victoire, réception GPS
│               └── init.ts      Démarrage
│
└── server/                      API Node.js / Express
    ├── .env.example             Modèle de configuration (sans secret)
    └── src/
        ├── server.js            Point d'entrée
        ├── config.js            Lecture du .env
        ├── db.js                Connexion Mongoose
        ├── models/              Course (GeoJSON + index géo), Player, Run
        ├── routes/              courses, directions, players, runs
        ├── middleware/          requireAdmin (en-tête x-admin-key)
        ├── services/            ors.js (OpenRouteService), courseBuilder.js
        ├── data/courses.js      Définition des parcours de départ (campus USMB)
        ├── docs/openapi.js      Documentation Swagger
        └── seed.js              Calcule les tracés et les enregistre en base
```

### Fonctionnement en bref
1. L'app récupère la position GPS (`usePlayerLocation`).
2. `GameScreen` charge une WebView contenant MapLibre et la carte locale (`file:///android_asset/web/`).
3. Le tracé du parcours vient de l'API (ou du cache / des données embarquées hors ligne).
4. Les positions GPS sont transmises à la WebView par messages ; toute la logique de jeu y tourne.
5. En fin de partie, le résultat est envoyé à `POST /runs` (ou mis en file d'attente hors ligne).

---

## 🛠 Installation (développement)

### Prérequis
- **Node.js ≥ 22.11**
- **Android Studio** (SDK Android, émulateur ou téléphone en mode développeur) et JDK 17
- Un compte **MongoDB Atlas** (cluster gratuit suffisant)
- Une clé **OpenRouteService** : <https://openrouteservice.org/dev/#/signup>

### 1. Cloner le dépôt
```bash
git clone <url-du-depot> PacRun
cd PacRun
```

### 2. Lancer l'API en local (optionnel)
L'app utilise par défaut l'API hébergée sur Render. Pour travailler sur le serveur :

```bash
cd server
npm install
cp .env.example .env
```

Remplis `server/.env` :

| Variable      | Rôle |
|---------------|------|
| `MONGO_URI`   | Chaîne de connexion MongoDB Atlas (**obligatoire**) |
| `ORS_API_KEY` | Clé OpenRouteService (calcul des tracés) |
| `ADMIN_KEY`   | Clé secrète pour créer / modifier des parcours |
| `PORT`        | Port d'écoute (défaut : `3001`) |

```bash
npm run seed    # calcule les tracés et remplit la base (à relancer après modification de data/courses.js)
npm run dev     # lance l'API avec redémarrage automatique
```

Vérification : <http://localhost:3001/health> → `{"ok":true,"db":true}`
Documentation interactive : <http://localhost:3001/docs>

### 3. Lancer l'application
```bash
cd app
npm install
npm run map:build      # 1ʳᵉ fois seulement : télécharge la carte hors ligne (~1 min, Internet requis)
npm start              # serveur Metro (laisser ouvert)
npm run android        # dans un 2ᵉ terminal : compile et installe sur l'émulateur / le téléphone
```

#### Utiliser l'API locale depuis l'app
1. Dans [app/src/api/config.ts](app/src/api/config.ts), remplace `export const API_URL = PROD_URL;` par `DEV_URL`.
2. Téléphone branché en USB : `npm run api:usb` (= `adb reverse tcp:3001 tcp:3001`, à refaire à chaque branchement).

### Scripts utiles

| Dossier  | Commande                    | Effet |
|----------|-----------------------------|-------|
| `app`    | `npm start`                 | Serveur Metro |
| `app`    | `npm run android`           | Build + installation Android |
| `app`    | `npm run map:build`         | Régénère carte hors ligne, librairies et style |
| `app`    | `npm run map:style`         | Régénère uniquement le style de carte |
| `app`    | `npm run courses:snapshot`  | Copie les tracés de l'API dans l'app (ajouter `-- http://localhost:3001` pour l'API locale) |
| `app`    | `npm run api:usb`           | Redirige le port 3001 du téléphone vers le PC |
| `app`    | `npm test` / `npm run lint` | Tests Jest / ESLint |
| `server` | `npm run dev`               | API avec rechargement auto |
| `server` | `npm start`                 | API (production) |
| `server` | `npm run seed`              | (Re)calcule et enregistre les parcours |

---

## 🚀 Déploiement

### API sur Render
1. Crée un **Web Service** sur [Render](https://render.com) relié au dépôt Git.
2. Paramètres :
   - **Root Directory** : `server`
   - **Build Command** : `npm install`
   - **Start Command** : `npm start`
3. Dans **Environment**, ajoute `MONGO_URI`, `ORS_API_KEY` et `ADMIN_KEY` (Render fournit `PORT` automatiquement).
4. Dans MongoDB Atlas → *Network Access*, autorise les connexions depuis Render (`0.0.0.0/0` ou les IP de Render).
5. Une fois déployé, vérifie `https://<ton-service>.onrender.com/health`.
6. Remplis la base une première fois avec `npm run seed` (en local, avec le même `MONGO_URI`).

Si l'URL change, mets à jour `PROD_URL` dans [app/src/api/config.ts](app/src/api/config.ts) et l'URL par défaut de [app/scripts/snapshot-courses.mjs](app/scripts/snapshot-courses.mjs).

### APK Android (release)
```bash
cd app
npm run courses:snapshot      # embarque les derniers tracés pour le hors ligne
npm run map:build             # si la carte n'a pas encore été générée
cd android
./gradlew assembleRelease     # Windows : gradlew.bat assembleRelease
```
L'APK est produit dans `app/android/app/build/outputs/apk/release/app-release.apk`.
Installation sur un téléphone branché (depuis `app/android`) : `adb install -r app/build/outputs/apk/release/app-release.apk`.

> En release (`__DEV__ = false`), le JavaScript est embarqué dans l'APK : Metro n'est plus nécessaire.
> Pour une diffusion publique, configure ta propre clé de signature (le projet utilise la `debug.keystore` par défaut).

### Gérer les parcours en production
Créer ou modifier un parcours se fait via l'API avec l'en-tête `x-admin-key` (le serveur calcule lui-même le tracé avec OpenRouteService) — le plus simple est d'utiliser la page **Swagger** `/docs`. Pense ensuite à relancer `npm run courses:snapshot` avant de générer un nouvel APK.

---

## 🔌 API REST

Base : `https://pacrun.onrender.com` — documentation complète sur [`/docs`](https://pacrun.onrender.com/docs).

| Méthode | Route | Description |
|---------|-------|-------------|
| `GET`   | `/health` | État de l'API et de la base |
| `GET`   | `/courses` | Liste des parcours (sans tracé) |
| `GET`   | `/courses?near=lat,lng&km=5` | Parcours partant à moins de *km* km |
| `GET`   | `/courses/:id` | Parcours complet : tracé + étapes de navigation |
| `GET`   | `/courses/:id/gpx` | Tracé au format GPX (Lockito) |
| `POST`  | `/courses` | Crée un parcours 🔒 |
| `PATCH` | `/courses/:id` | Modifie un parcours 🔒 |
| `GET`   | `/directions` | Itinéraire entre deux points |
| `PUT`   | `/players/:id` | Crée / renomme un joueur |
| `GET`   | `/players/:id` | Infos d'un joueur |
| `POST`  | `/runs` | Enregistre une partie |
| `GET`   | `/runs` | Liste des parties |
| `GET`   | `/runs/stats/:playerId` | Statistiques d'un joueur |

🔒 = en-tête `x-admin-key` requis. Erreurs : `400` (paramètre invalide), `404` (parcours inconnu), `500`.

Exemple :
```bash
curl "https://pacrun.onrender.com/courses?near=45.6414,5.8691&km=5"
```

---

## ⚙️ Configuration du gameplay

Tous les réglages sont centralisés dans [app/src/game/config.ts](app/src/game/config.ts) : rayons de collecte, scores, bonus de temps, vitesse et comportement des fantômes, calendrier dispersion/chasse, etc. Le nombre de fantômes et leurs délais d'apparition de base sont définis par parcours côté serveur (`ghostConfig`), puis ajustés par les facteurs `GHOST_*_FACTOR` de l'app.

---

## 🧭 Roadmap

- [x] **Phase 1 — Squelette et navigation** : écrans Accueil, Profil, Sélection du parcours, routage React Navigation.
- [x] **Phase 2 — Cartographie et géolocalisation** : MapLibre dans une WebView, carte hors ligne, GPS en temps réel.
- [x] **Phase 3 — Back-end et données** : API Express + MongoDB Atlas, parcours GeoJSON, joueurs et parties, déploiement Render.
- [ ] **Phase 4 — Gamification et AR** : logique de jeu (chrono, pastilles, fantômes ✅) et surcouche ViroReact pour voir les obstacles à travers la caméra (à faire).
