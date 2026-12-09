/** Préfixe des adresses de l'application d'allemand dans la plateforme. */
export const G = '/german';
export const g = (p: string) => (p === '/' || p === '' ? G : G + p);
