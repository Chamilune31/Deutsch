# Plateforme personnelle (allemand, bourse, data & IA, immobilier)

Depuis le 09/12/2026 : quatre applications derrière une connexion, voir `docs/PLATEFORME.md`.
L'allemand est servi sous `#/german` et reste fonctionnellement inchangé. Les nouvelles applications sont **entièrement en français**.
Code : `src/platform/` (coque, connexion, accueil, paramètres), `src/apps/immobilier/`, `src/apps/data-ia/` (leçons dans `src/content/data-ia/`, programme dans `docs/data-ia-programme.json` ; page Azure : catalogue `src/content/azure/ressources.json`, schémas `src/apps/data-ia/azureSchemas.tsx`, bloc de leçon `{"type": "schema", "schema": "azure-data"}`). Données personnelles : `donnees/` (dépôt privé uniquement).

## Application d'allemand (A2 → B1)

Site statique (Vite + React + TypeScript) pour une seule utilisatrice francophone. Aucune IA à l'exécution :
le contenu est écrit par Claude dans `src/content/packs/*.json`, validé au build, puis déployé.

- Format des packs : `docs/FORMAT-CONTENU.md`
- Génération automatique (tâche planifiée) : `GENERATION.md`
- Programme à venir : `docs/programme.json`
- Cours déposés par l'utilisatrice : `cours/logan/`, `cours/brayan/` (suivi dans `cours/processed.json`)
- Rédactions envoyées depuis le site : `ecrits/` ; corrections : `src/content/corrections/`
- Traductions françaises des leçons (un fichier par pack, obligatoire) : `src/content/traductions/` — `npm run traductions -- <id>`
- Progression de l'utilisatrice, synchronisée par le site : `progres/progression.json` (lecture seule pour Claude) ; `progress.read` = leçons cochées « lue »
- Sections : grammaire, verbes, vocabulaire (apprendre) ; lecture, ecoute, ecriture, oral (compétences B1) ; cours

Commandes : `npm run dev`, `npm run validate`, `npm run build`, `npm test`.
L'interface et les explications sont en français ; les exemples en allemand avec traduction.
