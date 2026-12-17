# CLAUDE.md

DébutantAccepté.fr est une application web qui filtre les offres France Travail afin de n'afficher que les offres correspondant au critère « Débutant accepté ».

## Style de code

- Utiliser strict mode.
- Éviter `any`. Son utilisation ne doit être autorisée qu'en cas de nécessité réelle et doit alors être justifiée.
- Utiliser un typage strict partout où le langage le permet. Ne jamais désactiver ou contourner le type checker simplement pour faire compiler le code.
- Garder les fichiers ciblés sur une responsabilité claire. Si un fichier gère deux sujets sans rapport, les séparer.
- Ajouter ou mettre à jour les tests pour toute modification concernant l'authentification, la facturation ou la gestion des données.
- Ne jamais hardcoder de secrets, clés ou identifiants. Les lire depuis les variables d'environnement.
- Toute nouvelle dépendance ou boilerplate doit faire l'objet d'une recherche préalable puis d'une demande d'accord avant son ajout.
- Respecter les conventions de nommage déjà présentes dans les fichiers voisins.
- Ne pas refactorer du code sans rapport lors de la correction d'un bug. Garder les diffs lisibles et ciblés.
- Aucun commentaire dans le code source de production, sauf s'il est réellement nécessaire à la compréhension ou à la sécurité du code.

## Contraintes techniques générales

- Aucune stack précise n'est imposée.
- La stack retenue doit rester légère côté utilisateur comme côté serveur.
- La solution doit être facilement déployable et maintenir une architecture simple, autonome et performante.
- Le projet est actuellement déployé sur un serveur Pelican via un egg Pelican.
- Le projet doit également rester utilisable avec Docker, conformément à sa structure actuelle.
- La base de données utilisée est SQLite.
- Le choix du backend reste ouvert tant qu'il respecte les contraintes de légèreté, de simplicité et de déploiement.
- Ne pas introduire de framework lourd ou de build intermédiaire inutile.
- Lorsqu'un build est pertinent ou nécessaire pour vérifier le produit, il doit être effectué.

## Limites

Ne pas modifier les éléments suivants sans décision humaine préalable :

- Ne pas modifier les fichiers de types générés.
- Ne pas modifier les migrations de base de données déjà appliquées.
- Ne pas ajouter de dépendance ou de boilerplate sans expliquer pourquoi et obtenir un accord préalable.

## Tests

- Les tests utilisent Jest lorsqu'ils sont pertinents pour la partie concernée du projet.
- Tester le produit avant de considérer une modification comme terminée.
- Après chaque étape de développement, effectuer le build et les tests pertinents lorsque cela est applicable, puis corriger les erreurs avant de poursuivre.
- Un test en échec est un blocage, pas un avertissement. Corriger la cause et ne pas ignorer ou désactiver le test.
- Tout nouveau comportement doit disposer d'un test capable d'échouer en l'absence de la modification.
- Toujours privilégier la vérification réelle du produit plutôt que de considérer une modification comme terminée sur la seule base de l'écriture du code.

## Git

- Les messages de commit suivent Conventional Commits : `feat:`, `fix:`, `chore:`, `docs:`.
- Un commit doit correspondre à une seule modification logique. Ne pas mélanger un refactor avec une correction.
- Ne pas effectuer de commit directement sur la branche par défaut sauf si cela est explicitement demandé.

## Périmètre

- Construire d'abord la plus petite version complète répondant au besoin. Ne pas ajouter de fonctionnalité qui n'est pas demandée.
- Le site doit être adapté aux mobiles et au dark mode par défaut.
- L'état pertinent doit persister après un rafraîchissement de la page.

## Garanties de qualité

- Gérer les états vides, les états de chargement et les états d'erreur pour chaque écran.
- Valider toutes les entrées utilisateur. Ne jamais faire confiance aux données provenant uniquement du client côté serveur.
- Aucun secret ni aucune clé API dans le code exécuté côté client.
- Privilégier une architecture sécurisée et éviter toute implémentation manifestement vulnérable.

## Méthode de travail

- Travailler par petites étapes.
- Après chaque étape, vérifier le produit avec les moyens pertinents : build, tests et, lorsque nécessaire, vérification fonctionnelle.
- Corriger les erreurs avant de poursuivre.
- Expliquer le plan en deux ou trois phrases avant de commencer.
- Si une exigence est ambiguë, choisir l'interprétation la plus simple et signaler la décision.
- Pour toute dépendance ou boilerplate envisagée, se renseigner au préalable notamment sur sa qualité et son adoption par la communauté, puis demander l'accord avant de l'utiliser.

# 📋 Détails du projet DébutantAccepté.fr

## 1. Vision & proposition de valeur

- **Nom du projet** : DébutantAccepté.fr
- **Vocation** : Service citoyen, indépendant et 100 % gratuit facilitant l'accès direct à l'emploi sans prérequis d'expérience ni de diplôme.
- **Promesse centrale** : Le site a pour objectif de n'afficher que les offres correspondant au critère « Débutant accepté ». Le filtrage est effectué à la source afin de ne conserver que les annonces dont l'exigence d'expérience France Travail est explicitement « Débutant accepté ».
- **Comment ?** Via l'API France Travail Recherche d'offres.
- **Modèle utilisateur** :
  - Gratuit, sans inscription, sans création de compte.
  - Zéro collecte de données personnelles, zéro traceur publicitaire.
  - Candidature directe auprès des recruteurs officiels sans intermédiaire.

---

## 2. Identité légale & hébergement

| Élément | Information officielle |
| :--- | :--- |
| **Site web** | [www.debutantaccepte.fr](https://www.debutantaccepte.fr/) |
| **Éditeur** | Éditeur du site (Auto-entrepreneur - SIRET : à compléter) |
| **Contact** | à compléter |
| **Hébergement** | Hébergeur du site (VPS situé en Allemagne) |
| **Source des offres** | Données publiques ouvertes issues de **France Travail** |
| **Conformité** | Page dédiée `legal.html` complète : mentions légales, CGU (4 articles), RGPD & politique cookies |

---

## 3. Architecture technique

- **Approche** : Stack ultra-légère, autonome et performante, sans framework lourd inutile et sans build étape intermédiaire inutile.

- **Déploiement** :
  - Le projet est actuellement déployé sur une instance Pelican via un egg Pelican.
  - Le projet doit également rester utilisable avec Docker.

- **Backend** :
  - Stack non imposée, du moment qu'elle reste légère et facilement déployable.
  - Le backend doit être compatible avec l'architecture actuelle du projet et son déploiement sur Pelican.
  - Le choix du backend reste ouvert.

- **Base de données** :
  - SQLite locale (`data/offres.db`).
  - Schéma normalisé (`id`, `intitule`, `type_contrat`, `lieu_libelle`, `lieu_lat`, `lieu_lon`, `url_postuler`, `donnees_json`, etc.).
  - Calcul de distance spatiale via formule de Haversine directement en JS/SQLite.

- **Frontend** :
  - HTML5 sémantique et accessible.
  - Responsive, avec une stack légère.
  - Fonctionnel, avec une stack légère.

- **Autocomplétion géographique** :
  - Connectée en temps réel à l'API publique de découpage administratif français (communes, départements, régions).

---

## 4. Logique métier & règles fonctionnelles

### A. Liste des offres (cartes fermées)

- **Pas de badge superflu** : le badge « Débutant accepté » est volontairement **retiré** des cartes fermées (c'est le principe fondateur du site, l'afficher sur chaque carte est redondant).

- **Pas d'adresse dans les cartes** : le corps de la carte n'affiche **que le nom de l'entreprise** (si public). Aucune adresse postale n'y figure.

- **Badges dynamiques de correspondance** :
  - **Contrat** :
    - `✔ [Type]` vert si l'offre correspond exactement au filtre choisi (ex: CDI, CDD, CCE/Freelance).
    - `❌ [Type]` rouge si l'offre porte un contrat différent mais reste affichée car d'autres critères correspondent.
  - **Localisation** :
    - `✔ [Ville]` vert pour un match parfait (commune exacte / 0 km).
    - `👀 [Ville] (+X km)` bleu pour une offre située dans le rayon kilométrique sélectionné.
    - `❌ [Ville] (+X km)` rouge pour une offre située au-delà du rayon demandé.
  - **Origine** : Badge `France Travail` (direct) ou `Partenaire (Nom)`.

### B. Fiche détaillée (modal ouvert)

- Grande fiche/grand modal.
- Badge **`✓ Débutant accepté`** bien visible en tête du modal.
- Affichage complet de l'entreprise et de sa localisation (`Nom · Ville (Dept)`).
- Métadonnées claires : rémunération, durée de travail hebdomadaire, date de publication, référence officielle.
- Description complète de l'offre préservant le formatage d'origine.
- Si le formatage d'origine contient du markdown, en faire le rendu dans l'offre (certaines offres France Travail ont des traces de markdown car les plateformes partenaires en mettent, toutefois France Travail n'en fait pas le rendu).
- **Préparation cartographique (terrain prêt pour carte)** :
  - Conteneur dédié `#modal-map-placeholder` embarquant les données `data-lat`, `data-lon`, `data-address` pour un branchement ultérieur de Leaflet / OpenStreetMap.
- **Bouton « Postuler »** :
  - **Offre directe France Travail** : lien direct vers le formulaire officiel :
    `https://candidat.francetravail.fr/offres/recherche/detail.detailstandalone.postuler.contact:chargercontact?t:ac=<ID>`
  - **Offre partenaire** : lien de redirection officiel vers la fiche de candidature du partenaire.

### C. Moteur de recherche & filtres avancés

- Recherche par mots-clés (intitulé, métier, compétences).
- Recherche géographique (commune, département, région) avec suggestions instantanées et sélecteur de rayon (0 km, 10 km, 20 km, 30 km, 50 km, 100 km).
- **Tous les filtres ci-dessous, qui sont également disponibles sur France Travail**. Les informations nécessaires à ces filtres doivent être récupérées depuis les données fournies par l'API France Travail afin de rendre le backend totalement compatible.

  - **Type d'offre**
    - ☐ Afficher uniquement les offres France Travail

  - **Date de création de l'offre**
    - ○ Un jour
    - ○ Trois jours
    - ○ Une semaine
    - ○ Deux semaines
    - ○ Un mois
    - ○ Toutes les offres

  - **Type de contrat**
    - ☐ CDI
    - ☐ CDD
    - ☐ Intérim
    - ☐ CDI Intérimaire
    - ☐ Saisonnier
    - ☐ Contrat apprentissage
    - ☐ Contrat de professionnalisation
    - ☐ Préparation opérationnelle à l'emploi
    - ☐ CDI de chantier ou d'opération
    - ☐ Contrat d'Engagement Éducatif
    - ☐ Contrat intermittent
    - ☐ Contrat pacte
    - ☐ Contrat d'usage
    - ☐ CUI - CAE
    - ☐ CUI - CIE
    - ☐ Engagement à servir dans la réserve
    - ☐ Franchise
    - ☐ Insertion par l'activité économique
    - ☐ Portage salarial
    - ☐ Profession commerciale
    - ☐ Profession libérale
    - ☐ Reprise d'entreprise

  - **Durée du contrat**
    - De **___ à ___** mois

  - **Durée hebdomadaire**
    - ☐ Temps plein
    - ☐ Temps partiel
    - ☐ Non renseignée

  - **Durée hebdomadaire personnalisée**
    - De **___ à ___** heures

  - **Expérience demandée**
    - ☐ Moins de 1 an
    - ☐ De 1 à 3 ans
    - ☐ Plus de 3 ans
    - ☐ Non renseignée

  - **Qualification**
    - ☐ Cadre
    - ☐ Non cadre
    - ☐ Non renseignée

  - **Salaire brut minimum**
    - Montant : ___
    - Périodicité :
      - Mensuel
      - Annuel
      - Horaire
      - Cachet

  - **Opportunités**
    - ☐ Soyez parmi les 1ers à postuler

  - **Handicap**
    - ☐ Employeur handi-engagé
    - ☐ Entreprise adaptée

### D. Mode maintenance & résilience de l'API

- L'API France Travail faisant l'objet d'une mesure conservatoire temporaire par l'opérateur, le site fonctionne sur sa base SQLite locale.
- Une bannière d'alerte en haut de page est pilotable via `.env` :
  - `MAINTENANCE_MODE=true` / `false`
  - `MAINTENANCE_MESSAGE="L’API France Travail est temporairement suspendue..."`

### E. Pages & composants transverses

- **FAQ intégrée** : Accordéon de 8 questions/réponses adaptées aux candidats (gratuité, explication des symboles ✔/👀/❌, candidatures directes, etc.).
- **Mentions légales & CGU** : Lien dans le footer, sinon page dédiée.

---

## 5. Règles de développement strictes (engagements)

1. **Zéro commentaire dans le code source de production** : aucun commentaire dans le code sauf si réellement nécessaire.
2. **Zéro hardcode** : aucune offre, ville, code postal ou département n'est codé en dur dans les scripts JavaScript. Toutes les offres vivent exclusivement dans la base de données SQLite `data/offres.db`.
3. **Qualité & design** : typographie Inter, contrastes conformes aux standards d'accessibilité, micro-animations douces et temps de réponse instantané.
4. **Sécurité** : éviter d'avoir une app non sécurisée.
5. **Zéro fake** : éviter de créer du contenu fake, créé de toute pièce pour me faire plaisir, ou généré sans raison apparente.
6. **Copywriting parfait** : le site web doit être attirant/attrayant, donc ça inclue d'éviter toute répétition débile, etc.
7. **Boilerplates** : tu es libre de rechercher de bonnes boilerplates, du moment que leur qualité et leur adoption par la communauté GitHub ou Reddit sont réellement établies. Toutefois, toute boilerplate envisagée doit être présentée et soumise à mon accord avant utilisation.
