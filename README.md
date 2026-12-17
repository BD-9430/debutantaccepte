# 🎯 DébutantAccepté.fr

**Un seul critère : l'offre accepte les débutants. Rien d'autre.**

Le site longe l'API **France Travail** et ne garde que les annonces dont l'exigence d'expérience est explicitement `D — Débutant accepté`. Pas de compte, pas de traceur, pas de CV à uploader : tu arrives, tu filtres, tu postules chez le recruteur.

[![Node.js 22.5+](https://img.shields.io/badge/Node.js-22.5%2B-3ce071?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Zéro dépendance](https://img.shields.io/badge/d%C3%A9pendances-0-blue)](package.json)
[![Docker](https://img.shields.io/badge/Docker-pr%C3%AAt-2496ed?logo=docker&logoColor=white)](Dockerfile)
[![Licence MIT](https://img.shields.io/badge/licence-MIT-green)](package.json)

---

## ⚡ Le problème

France Travail affiche des dizaines de milliers d'offres. Une bonne partie exige « 2 ans d'expérience » pour un poste qui n'en a pas besoin. Chercher sa première vraie expérience devient un parcours du combattant : tu lis, tu ouvres, tu refermes.

**Ici, le filtre est fait à la source.** Si l'offre n'est pas taguée « Débutant accepté », elle n'entre même pas en base.

---

## ✨ Ce qui distingue le projet

| | |
|---|---|
| 🎯 **Filtrage à la source** | Seules les offres `experienceExigence = D` sont stockées. Le tri n'est pas cosmétique. |
| 📍 **Géographie réelle** | Autocomplétion sur l'API officielle `geo.api.gouv.fr` + rayon 0/10/20/30/50/100 km via formule de Haversine. |
| 🧭 **Badges honnêtes** | `✔` match exact, `👀` dans le rayon, `❌` hors périmètre. Tu vois tout de suite ce qui colle. |
| 🔌 **Tient sans l'API** | L'API France Travail est suspendue ? Le site bascule sur son cache SQLite + bannière de maintenance pilotée par `.env`. |
| 🪶 **Zéro dépendance npm** | `node:http`, `node:sqlite`, `node:test`. Rien à installer, rien à patcher. |
| 🔒 **Sans collecte** | Aucune inscription, aucun cookie publicitaire, aucune donnée personnelle stockée. |

---

## 🚀 Démarrage

Prérequis : **Node.js 22.5 ou supérieur** (le projet utilise `node:sqlite`, aucune dépendance à installer).

```bash
cp .env.example .env
npm start          # http://localhost:3500
```

### Obtenir les clés France Travail

1. Crée une application sur [francetravail.io](https://francetravail.io/) → *Mes applications*.
2. Renseigne `FT_CLIENT_ID` et `FT_CLIENT_SECRET` dans `.env`.
3. Sans clés, le site fonctionne **en lecture seule** sur le cache local `data/offres.db`.

### Variables d'environnement

| Variable | Rôle | Défaut |
|---|---|---|
| `FT_CLIENT_ID` / `FT_CLIENT_SECRET` | Identifiants OAuth2 France Travail | *(vide)* |
| `PORT` / `HOST` | Écoute du serveur | `3500` / `0.0.0.0` |
| `MAINTENANCE_MODE` | `true` = cache SQLite seul + bannière d'alerte | `true` |
| `MAINTENANCE_MESSAGE` | Texte affiché dans la bannière | *(message par défaut)* |

### Docker

```bash
docker compose up -d --build
```

Le port est publié sur `127.0.0.1:3500` uniquement, la base est montée depuis `./data`, et le conteneur est plafonné à **128 Mo** de RAM.

---

## 🗂️ Architecture

```text
server.js        Serveur HTTP natif : routes API, cache de token OAuth2, rate-limit, anti-scraping
db.js            SQLite (node:sqlite) : schéma, upsert des offres, recherche, Haversine
filters.js       Contrats, durées, salaires, horaires : parsing et correspondance
freshness.js     Péremption des annonces (30 jours) et vérification de disponibilité
public/          Front statique : accueil, recherche, mentions légales, CSS, JS
tests/           Tests natifs node:test (filtres, fraîcheur, recherche SQLite)
```

### API interne

| Route | Description |
|---|---|
| `GET /api/status` | État de l'API live, mode maintenance, nombre d'offres en cache |
| `GET /api/offres` | Recherche filtrée (mots-clés, géo, contrat, salaire, horaires…) |
| `GET /api/geo-suggest?q=` | Autocomplétion communes / départements / régions |

Protégée par **120 requêtes/minute par IP** et un rejet des user-agents de scraping.

---

## 🧪 Tests

```bash
npm test           # node --test
```

25 tests couvrant le matching des contrats, les seuils de salaire, les plages horaires, la péremption des offres et la recherche SQLite.

---

## 🔍 Filtres disponibles

Mots-clés · commune + rayon · fraîcheur (1 j → 1 mois) · 22 types de contrat · durée en mois · temps plein/partiel · horaires personnalisés · salaire brut minimum + périodicité · qualification · employeur handi-engagé.

Tous les filtres sont calculés **côté serveur** à partir des données brutes de l'API, jamais dans le navigateur.

---

## 📄 Licence

MIT — le code est libre, le service est gratuit et le restera.
