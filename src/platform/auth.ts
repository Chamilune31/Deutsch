import { useSyncExternalStore } from 'react';
import repoAuth from '../content/auth.json';

/**
 * Connexion par mot de passe, sans serveur.
 *
 * Le mot de passe n'est jamais stocké : seule son empreinte PBKDF2 (SHA-256, sel aléatoire) l'est,
 * dans `src/content/auth.json` (pour tous les appareils) ou, à défaut, dans ce navigateur.
 * Limite assumée d'un site statique : ce verrou protège l'interface et les données personnelles
 * (qui ne sont jamais dans les fichiers du site), pas les leçons, qui sont publiques dans le code du site.
 */

export interface PasswordHash {
  salt: string;
  hash: string;
  iterations: number;
}

export interface Session {
  exp: number;
}

export const ITERATIONS = 310_000;
export const SESSION_HOURS = 12;
export const REMEMBER_DAYS = 30;
export const MIN_LENGTH = 8;

const KEY_HASH = 'plateforme-auth-v1';
const KEY_SESSION = 'plateforme-session-v1';

export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

const memory = new Map<string, string>();
const memoryKV: KV = {
  getItem: (k) => memory.get(k) ?? null,
  setItem: (k, v) => void memory.set(k, v),
  removeItem: (k) => void memory.delete(k),
};
function defaultKV(): KV {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    /* navigateur sans stockage */
  }
  return memoryKV;
}

function b64(bytes: Uint8Array): string {
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin);
}
function unb64(s: string): Uint8Array {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

export async function hashPassword(password: string, salt?: string, iterations = ITERATIONS): Promise<PasswordHash> {
  const saltBytes = salt ? unb64(salt) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes as BufferSource, iterations },
    key,
    256,
  );
  return { salt: b64(saltBytes), hash: b64(new Uint8Array(bits)), iterations };
}

function isHash(x: unknown): x is PasswordHash {
  const h = x as PasswordHash;
  return !!h && typeof h.salt === 'string' && typeof h.hash === 'string' && typeof h.iterations === 'number' && h.hash.length > 10;
}

/** Comparaison en temps constant (évite de révéler la longueur du préfixe commun). */
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export function passwordProblem(pw: string, confirm?: string): string | null {
  if (pw.length < MIN_LENGTH) return `Le mot de passe doit contenir au moins ${MIN_LENGTH} caractères.`;
  if (confirm !== undefined && pw !== confirm) return 'Les deux mots de passe ne sont pas identiques.';
  return null;
}

export class Auth {
  private listeners = new Set<() => void>();
  private version = 0;
  constructor(
    private kv: KV = defaultKV(),
    private repoHash: unknown = repoAuth,
    private now: () => number = () => Date.now(),
  ) {}

  /** Empreinte de référence : celle du dépôt (tous les appareils) en priorité, sinon celle du navigateur. */
  reference(): { hash: PasswordHash; where: 'depot' | 'appareil' } | null {
    if (isHash(this.repoHash)) return { hash: this.repoHash, where: 'depot' };
    try {
      const local = JSON.parse(this.kv.getItem(KEY_HASH) ?? 'null');
      if (isHash(local)) return { hash: local, where: 'appareil' };
    } catch {
      /* valeur corrompue */
    }
    return null;
  }

  needsSetup() {
    return this.reference() === null;
  }

  async verify(password: string): Promise<boolean> {
    const ref = this.reference();
    if (!ref) return false;
    const h = await hashPassword(password, ref.hash.salt, ref.hash.iterations);
    return same(h.hash, ref.hash.hash);
  }

  /** Premier lancement (ou changement) : enregistre l'empreinte dans ce navigateur et ouvre la session. */
  async setPassword(password: string): Promise<PasswordHash> {
    const problem = passwordProblem(password);
    if (problem) throw new Error(problem);
    const h = await hashPassword(password);
    this.kv.setItem(KEY_HASH, JSON.stringify(h));
    return h;
  }

  /** Après l'enregistrement dans le dépôt, l'empreinte du dépôt sert de référence pour cette session. */
  useRepoHash(h: PasswordHash) {
    this.repoHash = h;
    this.emit();
  }

  async login(password: string, remember = false): Promise<boolean> {
    if (!(await this.verify(password))) return false;
    this.openSession(remember);
    return true;
  }

  openSession(remember = false) {
    const ms = remember ? REMEMBER_DAYS * 86_400_000 : SESSION_HOURS * 3_600_000;
    const s: Session = { exp: this.now() + ms };
    this.kv.setItem(KEY_SESSION, JSON.stringify(s));
    this.emit();
  }

  session(): Session | null {
    try {
      const s = JSON.parse(this.kv.getItem(KEY_SESSION) ?? 'null') as Session | null;
      return s && typeof s.exp === 'number' ? s : null;
    } catch {
      return null;
    }
  }

  isLoggedIn(): boolean {
    if (this.needsSetup()) return false;
    const s = this.session();
    return !!s && s.exp > this.now();
  }

  logout() {
    this.kv.removeItem(KEY_SESSION);
    this.emit();
  }

  /** Vérification périodique : ferme la session expirée. */
  tick() {
    const s = this.session();
    if (s && s.exp <= this.now()) this.logout();
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };
  snapshot = () => this.version;
  private emit() {
    this.version++;
    this.listeners.forEach((l) => l());
  }
}

export const auth = new Auth();

export function useAuth() {
  useSyncExternalStore(auth.subscribe, auth.snapshot, auth.snapshot);
  return { loggedIn: auth.isLoggedIn(), needsSetup: auth.needsSetup(), ref: auth.reference() };
}

export const AUTH_FILE = 'src/content/auth.json';
