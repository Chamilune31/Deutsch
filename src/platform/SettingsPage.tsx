import { useRef, useState, type FormEvent } from 'react';
import { Icon } from '../components/Icons';
import { checkToken, getFile, repo, setGithubToken, uploadFile, useGithubToken } from '../lib/github';
import { exportImmo, importImmo } from '../apps/immobilier/store';
import { auth, AUTH_FILE, passwordProblem, useAuth } from './auth';
import { recheckPrivacy, syncData, useDataSyncStatus } from './dataSync';
import { setTheme, themeMode, useTheme, type ThemeMode } from './theme';

function ThemeCard() {
  useTheme();
  const mode = themeMode();
  const opts: [ThemeMode, string][] = [
    ['auto', 'Comme l’appareil'],
    ['light', 'Clair'],
    ['dark', 'Sombre'],
  ];
  return (
    <section className="p-card">
      <div className="p-card-head">
        <h2>Thème</h2>
      </div>
      <div className="p-seg" role="radiogroup" aria-label="Thème">
        {opts.map(([m, l]) => (
          <button key={m} type="button" role="radio" aria-checked={mode === m} className={mode === m ? 'on' : ''} onClick={() => setTheme(m)}>
            {l}
          </button>
        ))}
      </div>
    </section>
  );
}

function GithubCard() {
  const token = useGithubToken();
  const [value, setValue] = useState('');
  const [msg, setMsg] = useState<{ ok?: string; err?: string }>({});
  const sync = useDataSyncStatus();
  const r = repo();

  async function connect(e: FormEvent) {
    e.preventDefault();
    setGithubToken(value);
    try {
      setMsg({ ok: `Connecté à ${await checkToken()}.` });
      setValue('');
    } catch (err) {
      setGithubToken('');
      setMsg({ err: (err as Error).message });
    }
  }

  return (
    <section className="p-card">
      <div className="p-card-head">
        <h2>Connexion à GitHub</h2>
        {token ? <span className="p-tag ok">Connecté</span> : <span className="p-tag">Non connecté</span>}
      </div>
      <div className="p-stack">
        <p className="muted small">
          Le jeton (dépôt {r ? `${r.owner}/${r.name}` : '—'}, permission « Contents : Read and write ») reste dans ce navigateur. Il sert à envoyer
          tes cours, à synchroniser ta progression en allemand, tes biens immobiliers et ton mot de passe entre tes appareils.
        </p>
        {token ? (
          <div className="p-row">
            <button type="button" className="p-btn ghost sm" onClick={() => setGithubToken('')}>
              Déconnecter cet appareil
            </button>
          </div>
        ) : (
          <form className="p-row" onSubmit={connect}>
            <input type="password" placeholder="github_pat_…" value={value} onChange={(e) => setValue(e.target.value)} style={{ flex: 1, minWidth: 220 }} aria-label="Jeton GitHub" />
            <button type="submit" className="p-btn sm" disabled={!value}>
              Connecter
            </button>
          </form>
        )}
        {msg.ok && <p className="pos small">{msg.ok}</p>}
        {msg.err && <p className="p-err">{msg.err}</p>}
        {token && (
          <div className={`p-note ${sync.state === 'public' || sync.state === 'error' ? 'warn' : ''}`}>
            <Icon name={sync.state === 'ok' ? 'check' : 'alert'} />
            <div className="p-stack" style={{ gap: '0.4rem' }}>
              <p>
                {sync.state === 'ok' && `Biens immobiliers et progression Data & IA sauvegardés dans le dépôt privé (${sync.at?.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}).`}
                {sync.state === 'syncing' && 'Sauvegarde en cours…'}
                {sync.state === 'public' && sync.msg}
                {sync.state === 'error' && `Sauvegarde impossible : ${sync.msg}`}
                {sync.state === 'off' && 'Sauvegarde des biens pas encore lancée.'}
              </p>
              <div className="p-row">
                <button type="button" className="p-btn ghost sm" onClick={() => (sync.state === 'public' ? recheckPrivacy() : syncData())}>
                  {sync.state === 'public' ? 'J’ai passé le dépôt en privé : vérifier' : 'Sauvegarder maintenant'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function PasswordCard() {
  const { ref } = useAuth();
  const token = useGithubToken();
  const [cur, setCur] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [msg, setMsg] = useState<{ ok?: string; err?: string }>({});
  const [busy, setBusy] = useState(false);

  async function change(e: FormEvent) {
    e.preventDefault();
    setMsg({});
    const problem = passwordProblem(pw, pw2);
    if (problem) return setMsg({ err: problem });
    if (!(await auth.verify(cur))) return setMsg({ err: 'Mot de passe actuel incorrect.' });
    setBusy(true);
    try {
      const h = await auth.setPassword(pw);
      if (ref?.where === 'depot') {
        if (!token) throw new Error('Ton mot de passe est partagé entre appareils : connecte GitHub pour le changer partout.');
        await saveToRepo(h);
        setMsg({ ok: 'Mot de passe changé sur tous tes appareils (après la prochaine mise à jour du site).' });
      } else setMsg({ ok: 'Mot de passe changé sur cet appareil.' });
      setCur('');
      setPw('');
      setPw2('');
    } catch (err) {
      setMsg({ err: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function saveToRepo(h = JSON.parse(localStorage.getItem('plateforme-auth-v1') ?? 'null')) {
    if (!h) throw new Error('Aucun mot de passe sur cet appareil.');
    const f = await getFile(AUTH_FILE);
    await uploadFile(AUTH_FILE, JSON.stringify(h, null, 2) + '\n', 'Plateforme : empreinte du mot de passe (aucun mot de passe en clair)', f?.sha);
    auth.useRepoHash(h);
  }

  async function shareEverywhere() {
    setBusy(true);
    setMsg({});
    try {
      await saveToRepo();
      setMsg({ ok: 'Enregistré : le même mot de passe fonctionnera sur tous tes appareils après la prochaine mise à jour du site (1 à 2 minutes).' });
    } catch (err) {
      setMsg({ err: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="p-card">
      <div className="p-card-head">
        <h2>Mot de passe</h2>
        <span className={`p-tag ${ref?.where === 'depot' ? 'ok' : 'warn'}`}>{ref?.where === 'depot' ? 'Tous les appareils' : 'Cet appareil seulement'}</span>
      </div>
      <div className="p-stack" style={{ gap: '1rem' }}>
        {ref?.where !== 'depot' && (
          <div className="p-note warn">
            <Icon name="alert" />
            <div className="p-stack" style={{ gap: '0.5rem' }}>
              <p>Ton mot de passe n’existe que sur cet appareil. Pour l’utiliser aussi sur ton téléphone ou ton ordinateur, enregistre son empreinte dans ton dépôt privé.</p>
              <div className="p-row">
                <button type="button" className="p-btn sm" disabled={!token || busy} onClick={shareEverywhere}>
                  Utiliser ce mot de passe partout
                </button>
                {!token && <span className="small muted">Connecte d’abord GitHub ci-dessous.</span>}
              </div>
            </div>
          </div>
        )}
        <form className="p-form" onSubmit={change}>
          <div className="p-fieldset">
            <label className="p-field">
              <span>Mot de passe actuel</span>
              <input type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" />
            </label>
            <label className="p-field">
              <span>Nouveau mot de passe</span>
              <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
            </label>
            <label className="p-field">
              <span>Confirmation</span>
              <input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
            </label>
          </div>
          <div className="p-row">
            <button type="submit" className="p-btn ghost" disabled={busy || !cur || !pw}>
              Changer le mot de passe
            </button>
          </div>
        </form>
        {msg.ok && <p className="pos small">{msg.ok}</p>}
        {msg.err && <p className="p-err">{msg.err}</p>}
        <p className="faint small">
          Ce verrou protège l’accès à l’interface et à tes données personnelles, qui ne sont jamais dans les fichiers publics du site. Les leçons, elles,
          font partie du site lui-même.
        </p>
      </div>
    </section>
  );
}

function BackupCard() {
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  function download() {
    const blob = new Blob([exportImmo()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `immobilier-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
  async function restore(f: File) {
    try {
      const n = importImmo(await f.text());
      setMsg(`Sauvegarde fusionnée : ${n} bien(s) au total.`);
    } catch (e) {
      setMsg((e as Error).message);
    }
  }
  return (
    <section className="p-card">
      <div className="p-card-head">
        <h2>Sauvegarde manuelle de l’immobilier</h2>
      </div>
      <div className="p-stack">
        <p className="muted small">Un fichier contenant tous tes biens et scénarios. La restauration fusionne, elle n’efface rien.</p>
        <div className="p-row">
          <button type="button" className="p-btn ghost sm" onClick={download}>
            Télécharger
          </button>
          <button type="button" className="p-btn ghost sm" onClick={() => file.current?.click()}>
            Restaurer un fichier
          </button>
          <input ref={file} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} />
        </div>
        {msg && <p className="small">{msg}</p>}
      </div>
    </section>
  );
}

export function SettingsPage() {
  return (
    <>
      <div className="p-stack">
        <h1>Paramètres</h1>
        <p className="muted">Réglages communs aux quatre applications.</p>
      </div>
      <div className="p-grid">
        <section className="p-card p-row" style={{ justifyContent: 'space-between' }}>
          <div className="p-stack" style={{ gap: '0.2rem' }}>
            <h2>Session</h2>
            <p className="muted small">Ferme l’accès sur cet appareil. Tes données restent enregistrées.</p>
          </div>
          <button type="button" className="p-btn ghost" onClick={() => auth.logout()}>
            <Icon name="logout" size={18} /> Se déconnecter
          </button>
        </section>
        <PasswordCard />
        <GithubCard />
        <ThemeCard />
        <BackupCard />
      </div>
    </>
  );
}
