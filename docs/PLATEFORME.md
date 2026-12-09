# Plateforme personnelle : quatre applications, un seul site

Site statique (Vite + React + TypeScript) déployé sur Vercel. **Pas de serveur, pas de base de données, pas d'IA à l'exécution.**
Choix confirmés par l'utilisatrice le 09/12/2026 : rester 100 % statique, prix de bourse saisis à la main, dépôt GitHub privé.

## Adresses

| Adresse | Application | État |
|---|---|---|
| `#/` | Accueil : 4 cartes avec l'état réel de chaque application | prêt |
| `#/german/…` | Allemand (inchangé ; anciennes adresses `#/pack/…`, `#/grammaire`… redirigées) | prêt |
| `#/immobilier/…` | Investissement immobilier | prêt (sans l'Académie) |
| `#/bourse` | Bourse & Trading | page « en préparation », aucune fonction simulée |
| `#/data-ia/…` | Data Engineering & IA : parcours, leçons, quiz, exercices SQL, bibliothèque | prêt |
| `#/parametres` | Mot de passe, GitHub, thème, sauvegarde | prêt |

## Connexion (`src/platform/auth.ts`)

- Empreinte PBKDF2-SHA256 (310 000 itérations, sel aléatoire), jamais le mot de passe.
- Référence : `src/content/auth.json` (tous les appareils, écrit depuis Paramètres avec le jeton GitHub), sinon l'empreinte locale.
- Session de 12 h, ou 30 jours avec « Rester connectée » ; vérification chaque minute ; déconnexion.
- **Limite d'un site statique** : le verrou protège l'interface et les données personnelles (qui ne sont jamais dans les fichiers du site) ;
  les leçons font partie du code du site et restent techniquement lisibles par qui obtient l'adresse.

## Données personnelles

| Donnée | Où | Synchronisation |
|---|---|---|
| Progression en allemand | `localStorage` `deutsch-progress-v1` | `progres/progression.json` (existant) |
| Biens et scénarios immobiliers | `localStorage` `plateforme-immobilier-v1` | `donnees/immobilier.json`, **uniquement si le dépôt est privé** (vérifié via l'API) |
| Progression Data & IA | `localStorage` `plateforme-data-ia-v1` | `donnees/data-ia.json`, **uniquement si le dépôt est privé** |
| Thème, session, empreinte locale | `localStorage` `plateforme-*` | non |

Fusion sans perte : par bien, la version la plus récente gagne ; les suppressions sont conservées (`deleted: true`).

## Immobilier (`src/apps/immobilier/`)

- `calc.ts` : crédit amortissable (mensualité, capital/intérêts/assurance séparés, capital restant dû, taux zéro), coût total du projet,
  colocation (loyers potentiels et encaissés, vacance, gestion en % des loyers encaissés, charges), cash-flow **avant impôt**, rendements brut
  (sur coût total et sur prix) et net, cash-on-cash, rendement de l'apport, occupation et loyer d'équilibre, projection indexée,
  comparaison 20 / 25 ans (+ durée personnalisée), scénarios 10 / 15 / 20 / 25 chambres. Tests : `calc.test.ts`.
- Aucun calcul après impôt (pas de modèle fiscal fiable).
- Annonces : saisie manuelle depuis l'adresse de l'annonce (pas de collecte automatique : aucune source gratuite autorisée).
  Valeurs absentes = `null`, affichées « inconnu ». Doublons : même adresse normalisée, ou même commune avec prix et surface à 2 % près.
- Nombres de chambres toujours présentés comme hypothétiques, avec la liste des vérifications (urbanisme, surfaces, décence, incendie,
  permis, sanitaires, DPE, baux).

## Data Engineering & IA (`src/apps/data-ia/`)

- Contenu : `src/content/data-ia/*.json` (une leçon par fichier), validé par `validate.ts` et `npm run validate`.
- Bibliothèque : `books.ts` (ouvrages de référence, éditions vérifiées le 09/12/2026, ordre de lecture par parcours).
  Les leçons sont des textes originaux qui renvoient aux passages des livres, sans les reproduire.
- 2 parcours : Data Engineering (10 leçons) et IA (9 leçons) ; quiz de 5 à 6 questions (options mélangées à chaque tentative,
  réussite à 80 %) ; 13 exercices SQL exécutés dans le navigateur avec sql.js (SQLite en WebAssembly), comparaison des résultats
  sans tenir compte des noms de colonnes ni, sauf mention, de l'ordre des lignes.
- Laboratoires interactifs (`labs.tsx`, identifiants dans `labIds.ts`) : stockage en colonnes, partitions Kafka, fenêtres et watermark,
  seuil de décision, descente de gradient, température, BM25. Calculs réels sur de petits jeux de données d'exemple signalés comme tels.
- Exercices Python (`python` dans une leçon) exécutés dans un worker avec Pyodide, copié depuis node_modules dans `public/pyodide`
  au build (`scripts/copy-pyodide.mjs`, non versionné), chargé au premier usage (~12 Mo), arrêt après 6 s d'exécution.
- Révision espacée des questions ratées (quiz et examens) : boîtes de Leitner à 1, 3, 7, 14, 30 jours. Examens de synthèse de
  15 questions tirées au hasard par parcours. Glossaire : `src/content/glossaire-data-ia.json`.
- Renouvellement : une leçon par parcours et par passage de la tâche planifiée, à partir de `docs/data-ia-programme.json` (voir `GENERATION.md`).

## À venir

1. Réutiliser le moteur Data & IA (leçons, quiz, sources, dates) pour les académies Immobilier et Bourse.
2. Académie de l'investissement immobilier (France, Luxembourg, Belgique), changements juridiques en brouillon à valider.
3. Bourse & Trading : portefeuille avec prix saisis, EUR/USD, liste de suivi, Académie.
4. Page d’administration du contenu des académies.
