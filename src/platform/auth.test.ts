import { describe, expect, it } from 'vitest';
import { Auth, hashPassword, passwordProblem, type KV } from './auth';

function kv(): KV {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

describe('connexion', () => {
  it('demande de créer un mot de passe au premier lancement', async () => {
    const a = new Auth(kv(), {});
    expect(a.needsSetup()).toBe(true);
    expect(a.isLoggedIn()).toBe(false);
    expect(await a.login('nimporte quoi')).toBe(false);
  });

  it('refuse un mot de passe trop court ou mal confirmé', async () => {
    expect(passwordProblem('court')).toMatch(/au moins/);
    expect(passwordProblem('assez-long-1', 'assez-long-2')).toMatch(/identiques/);
    await expect(new Auth(kv(), {}).setPassword('court')).rejects.toThrow();
  });

  it('accepte le bon mot de passe et refuse les autres', async () => {
    const a = new Auth(kv(), {});
    await a.setPassword('Kartoffel-2026');
    expect(a.needsSetup()).toBe(false);
    expect(a.isLoggedIn()).toBe(false); // route protégée tant que la session n'est pas ouverte
    expect(await a.login('kartoffel-2026')).toBe(false);
    expect(await a.login('Kartoffel-2026')).toBe(true);
    expect(a.isLoggedIn()).toBe(true);
  });

  it('l’empreinte du dépôt prime sur celle de l’appareil', async () => {
    const repo = await hashPassword('mot-de-passe-du-depot', undefined, 1000);
    const a = new Auth(kv(), repo);
    await a.setPassword('mot-de-passe-local');
    expect(a.reference()?.where).toBe('depot');
    expect(await a.login('mot-de-passe-local')).toBe(false);
    expect(await a.login('mot-de-passe-du-depot')).toBe(true);
  });

  it('la session expire et la déconnexion la ferme', async () => {
    let now = 1_000_000;
    const a = new Auth(kv(), {}, () => now);
    await a.setPassword('Kartoffel-2026');
    await a.login('Kartoffel-2026');
    now += 11 * 3_600_000;
    expect(a.isLoggedIn()).toBe(true);
    now += 2 * 3_600_000;
    expect(a.isLoggedIn()).toBe(false);
    a.tick();
    expect(a.session()).toBeNull();

    await a.login('Kartoffel-2026', true);
    now += 29 * 86_400_000;
    expect(a.isLoggedIn()).toBe(true);
    a.logout();
    expect(a.isLoggedIn()).toBe(false);
  });

  it('ne stocke jamais le mot de passe en clair', async () => {
    const store = kv();
    const a = new Auth(store, {});
    await a.setPassword('Kartoffel-2026');
    expect(store.getItem('plateforme-auth-v1')).not.toContain('Kartoffel');
  });
});
