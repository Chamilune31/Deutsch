/** Laboratoires interactifs disponibles (le composant est dans labs.tsx). Fichier sans React : utilisé par la validation. */
export const LABS: Record<string, string> = {
  colonnes: 'Stockage en lignes ou en colonnes : octets lus',
  'kafka-partitions': 'Partitions Kafka et groupe de consommateurs',
  'fenetres-watermark': 'Fenêtres, retard et watermark',
  seuil: 'Seuil de décision, précision et rappel',
  gradient: 'Descente de gradient et taux d’apprentissage',
  temperature: 'Température et choix du token suivant',
  bm25: 'Recherche par mots-clés (BM25) dans un petit corpus',
};
