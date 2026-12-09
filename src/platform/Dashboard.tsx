import { Link } from 'react-router-dom';
import { Icon } from '../components/Icons';
import { dueItems, streak, useProgress } from '../lib/storage';
import { nextUnlock } from '../lib/packs';
import { useImmo, visible } from '../apps/immobilier/store';
import { compareDurations, fmtEur } from '../apps/immobilier/calc';
import { APPS, type AppDef } from './apps';
import { useDataIa } from '../apps/data-ia/progress';
import { nextLesson, trackStats } from '../apps/data-ia/DataIaApp';
import { sqlCount } from '../apps/data-ia/content';

function hello() {
  const h = new Date().getHours();
  return h < 5 ? 'Bonne nuit' : h < 18 ? 'Bonjour' : 'Bonsoir';
}

function GermanStats() {
  const p = useProgress();
  const due = dueItems(p).length;
  const s = streak(p);
  const next = nextUnlock();
  return (
    <div className="p-app-stats">
      <div>
        <b>{due}</b>
        <span>{due > 1 ? 'révisions dues' : 'révision due'}</span>
      </div>
      <div>
        <b>{s}</b>
        <span>{s > 1 ? 'jours de suite' : 'jour de suite'}</span>
      </div>
      <div>
        <b>{next.inDays === 0 ? 'auj.' : `J-${next.inDays}`}</b>
        <span>nouveau contenu</span>
      </div>
    </div>
  );
}

function ImmoStats() {
  const props = visible(useImmo());
  const scenarios = props.reduce((n, p) => n + p.scenarios.length, 0);
  const best = props
    .flatMap((p) => p.scenarios.map((s) => compareDurations(s.inputs, [s.inputs.durationYears])[0].cashflowMonthly))
    .filter((v) => Number.isFinite(v))
    .sort((a, b) => b - a)[0];
  return (
    <div className="p-app-stats">
      <div>
        <b>{props.length}</b>
        <span>{props.length > 1 ? 'biens suivis' : 'bien suivi'}</span>
      </div>
      <div>
        <b>{scenarios}</b>
        <span>{scenarios > 1 ? 'scénarios' : 'scénario'}</span>
      </div>
      <div>
        <b>{best === undefined ? '—' : fmtEur(best)}</b>
        <span>meilleur cash-flow / mois</span>
      </div>
    </div>
  );
}

function DataStats() {
  const s = useDataIa();
  const de = trackStats(s, 'de');
  const ia = trackStats(s, 'ia');
  const next = nextLesson(s);
  return (
    <>
      <div className="p-app-stats">
        <div>
          <b>
            {de.done}/{de.total}
          </b>
          <span>Data Engineering</span>
        </div>
        <div>
          <b>
            {ia.done}/{ia.total}
          </b>
          <span>IA</span>
        </div>
        <div>
          <b>
            {Object.keys(s.sql).length}/{sqlCount()}
          </b>
          <span>exercices SQL</span>
        </div>
      </div>
      {next && <p className="small muted">Prochaine leçon : {next.title}</p>}
    </>
  );
}

function AppCard({ app }: { app: AppDef }) {
  return (
    <Link to={app.path} className={`p-app a-${app.key} ${app.ready ? '' : 'soon'}`}>
      <div className="p-app-band">
        <Icon name={app.icon} size={26} />
        <h2>{app.name}</h2>
        <span className="p-app-glyph" aria-hidden>
          <Icon name={app.icon} />
        </span>
      </div>
      <div className="p-app-body">
        <p className="muted">{app.description}</p>
        {app.key === 'de' && <GermanStats />}
        {app.key === 'immo' && <ImmoStats />}
        {app.key === 'data' && <DataStats />}
        {!app.ready && (
          <ul className="p-planned">
            {app.planned!.slice(0, 3).map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        )}
        <div className="p-app-foot">
          {app.ready ? <span className="p-app-open">Ouvrir {app.short.toLowerCase() === 'allemand' ? 'l’allemand' : 'l’application'}</span> : <span className="p-tag warn">En préparation</span>}
        </div>
      </div>
    </Link>
  );
}

export function Dashboard() {
  const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <>
      <div className="p-hello">
        <div className="p-stack">
          <p className="muted" style={{ textTransform: 'capitalize' }}>
            {date}
          </p>
          <h1>{hello()} Chamila</h1>
        </div>
      </div>
      <div className="p-apps">
        {APPS.map((a) => (
          <AppCard key={a.key} app={a} />
        ))}
      </div>
    </>
  );
}

/** Page honnête pour une application pas encore construite : aucun bouton factice. */
export function PlannedApp({ app }: { app: AppDef }) {
  return (
    <div className={`p-stack a-${app.key}`} style={{ gap: '1.2rem' }}>
      <div className="p-stack">
        <span className="p-tag warn" style={{ alignSelf: 'flex-start' }}>
          En préparation
        </span>
        <h1>{app.name}</h1>
        <p className="muted">{app.description}</p>
      </div>
      <div className="p-card">
        <h2 style={{ marginBottom: '0.6rem' }}>Ce qui arrive dans cette application</h2>
        <ul className="p-planned">
          {app.planned!.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </div>
      <div className="p-note">
        <Icon name="alert" />
        <p>
          Cette application n’est pas encore disponible. Rien ici n’est simulé : elle apparaîtra quand ses fonctions seront prêtes et testées.
        </p>
      </div>
    </div>
  );
}
