import { useState, type FormEvent } from 'react';
import { Icon } from '../components/Icons';
import { auth, MIN_LENGTH, passwordProblem, REMEMBER_DAYS, SESSION_HOURS } from './auth';

function PasswordInput({ id, value, onChange, autoComplete, label }: { id: string; value: string; onChange: (v: string) => void; autoComplete: string; label: string }) {
  const [show, setShow] = useState(false);
  return (
    <label className="p-field" htmlFor={id}>
      <span>{label}</span>
      <div className="p-pw">
        <input id={id} type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} required />
        <button type="button" className="p-btn quiet sm" onClick={() => setShow((s) => !s)} aria-pressed={show}>
          {show ? 'Masquer' : 'Afficher'}
        </button>
      </div>
    </label>
  );
}

export function LoginPage({ setup }: { setup: boolean }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [remember, setRemember] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setErr('');
    if (setup) {
      const problem = passwordProblem(pw, pw2);
      if (problem) return setErr(problem);
    }
    setBusy(true);
    try {
      if (setup) {
        await auth.setPassword(pw);
        auth.openSession(remember);
      } else if (!(await auth.login(pw, remember))) {
        setErr('Mot de passe incorrect.');
        setPw('');
      }
    } catch (e2) {
      setErr((e2 as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="p">
      <div className="p-login">
        <div className="p-login-art" aria-hidden>
          <h1>Allemand, bourse, data et immobilier, au même endroit.</h1>
          <div className="p-login-tiles">
            <div className="t1">
              <Icon name="drapeau" />
              Allemand
            </div>
            <div className="t2">
              <Icon name="bourse" />
              Bourse & Trading
            </div>
            <div className="t3">
              <Icon name="ia" />
              Data & IA
            </div>
            <div className="t4">
              <Icon name="immeuble" />
              Immobilier
            </div>
          </div>
        </div>
        <div className="p-login-form">
          <div className="p-stack">
            <h2>{setup ? 'Crée ton mot de passe' : 'Connexion'}</h2>
            <p className="muted small">
              {setup
                ? `Premier lancement sur cet appareil. Choisis un mot de passe d’au moins ${MIN_LENGTH} caractères, différent de tes autres mots de passe.`
                : 'Entre ton mot de passe pour accéder à tes applications.'}
            </p>
          </div>
          <form onSubmit={submit}>
            <PasswordInput id="pw" label="Mot de passe" value={pw} onChange={setPw} autoComplete={setup ? 'new-password' : 'current-password'} />
            {setup && <PasswordInput id="pw2" label="Confirme le mot de passe" value={pw2} onChange={setPw2} autoComplete="new-password" />}
            <label className="p-check">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              Rester connectée {REMEMBER_DAYS} jours sur cet appareil
            </label>
            {err && (
              <p className="p-err" role="alert">
                {err}
              </p>
            )}
            <button type="submit" className="p-btn" disabled={busy || !pw}>
              <Icon name="lock" size={18} />
              {busy ? 'Vérification…' : setup ? 'Créer et entrer' : 'Se connecter'}
            </button>
          </form>
          <p className="faint small">
            {setup
              ? 'Le mot de passe ne quitte jamais cet appareil : seule une empreinte chiffrée est enregistrée. Tu pourras l’activer sur tous tes appareils depuis Paramètres.'
              : `Sans la case cochée, la session se ferme au bout de ${SESSION_HOURS} heures.`}
          </p>
        </div>
      </div>
    </div>
  );
}
