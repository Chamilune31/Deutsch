import { EXPENSES_TO_FILL, simulate, validate, type Result } from './calc';
import type { Property, Scenario } from './store';

export interface Risk {
  level: 'ko' | 'warn';
  text: string;
}

/** Points de vigilance calculés à partir de la fiche et du scénario. Aucune règle de droit n'est affirmée sans renvoi à la vérification. */
export function risks(p: Property, s: Scenario | undefined, duration = 20): Risk[] {
  const out: Risk[] = [];
  if (p.dpe === 'F' || p.dpe === 'G')
    out.push({ level: 'ko', text: `DPE ${p.dpe} : la mise en location peut être interdite ou limitée (loi Climat et résilience). Calendrier à vérifier sur service-public.fr.` });
  if (p.dpe == null) out.push({ level: 'warn', text: 'DPE inconnu.' });
  if (p.renovation === 'lourde') out.push({ level: 'warn', text: 'Rénovation lourde : budget et délais incertains, devis à obtenir.' });
  if (p.price == null || p.surface == null) out.push({ level: 'warn', text: 'Prix ou surface inconnus dans l’annonce.' });
  if (!s) return out;
  if (p.bedrooms != null && s.inputs.rooms > p.bedrooms)
    out.push({ level: 'warn', text: `${s.inputs.rooms} chambres prévues pour ${p.bedrooms} existantes : faisabilité à vérifier (urbanisme, surfaces, sécurité incendie).` });
  if (Object.keys(validate(s.inputs)).length) return out;
  const r: Result = simulate(s.inputs, duration);
  if (r.cashflowMonthly < 0) out.push({ level: 'ko', text: `Cash-flow négatif sur ${duration} ans : ${Math.round(r.cashflowMonthly)} € par mois.` });
  if (r.breakEvenOccupancy != null && r.breakEvenOccupancy > 90)
    out.push({ level: 'warn', text: `Il faut plus de ${Math.round(r.breakEvenOccupancy)} % d’occupation pour ne pas perdre d’argent.` });
  const missing = EXPENSES_TO_FILL.filter((e) => s.inputs[e.key] === 0).map((e) => e.label);
  if (missing.length) out.push({ level: 'warn', text: `Charges non renseignées : ${missing.join(', ')}.` });
  return out;
}
