/** Les quatre applications de la plateforme. `ready` = fonctionnelle aujourd'hui. */
export interface AppDef {
  key: 'de' | 'bourse' | 'data' | 'immo';
  path: string;
  name: string;
  short: string;
  icon: string;
  description: string;
  ready: boolean;
  planned?: string[];
}

export const APPS: AppDef[] = [
  {
    key: 'de',
    path: '/german',
    name: 'Allemand',
    short: 'Allemand',
    icon: 'drapeau',
    description: 'Continuer l’allemand : leçons, révisions, cours de Logan et Brayan.',
    ready: true,
  },
  {
    key: 'bourse',
    path: '/bourse',
    name: 'Bourse & Trading',
    short: 'Bourse',
    icon: 'bourse',
    description: 'Suivre les marchés financiers et apprendre à investir.',
    ready: false,
    planned: [
      'Portefeuille : achats, ventes, frais, plus-values latentes et réalisées, en EUR et USD',
      'Liste de suivi avec historique des prix que tu saisis',
      'Académie Bourse & Trading : débutant, intermédiaire, avancé, avec quiz',
      'Nouvelles leçons sourcées tous les 3 jours',
    ],
  },
  {
    key: 'data',
    path: '/data-ia',
    name: 'Data Engineering & Intelligence Artificielle',
    short: 'Data & IA',
    icon: 'ia',
    description: 'Développer mes compétences en Data Engineering et Intelligence Artificielle.',
    ready: false,
    planned: [
      'Parcours Data Engineering : fondamentaux, Spark, Airflow, Kafka, lakehouse, Azure',
      'Parcours IA : machine learning, LLM, RAG, agents, MCP, LLMOps',
      'Exercices de code exécutés dans ton navigateur, quiz et mini-projets',
      'Nouvelles leçons tous les 3 jours, sources officielles et dates',
    ],
  },
  {
    key: 'immo',
    path: '/immobilier',
    name: 'Investissement Immobilier',
    short: 'Immobilier',
    icon: 'immeuble',
    description: 'Analyser des opportunités immobilières et calculer leur rentabilité.',
    ready: true,
  },
];

export const appByKey = (k: AppDef['key']) => APPS.find((a) => a.key === k)!;
