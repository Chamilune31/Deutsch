import { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import GermanApp, { OLD_GERMAN_PATHS } from './GermanApp';
import { g } from './germanPath';
import { auth, useAuth } from './platform/auth';
import { LoginPage } from './platform/LoginPage';
import { PlatformShell } from './platform/Shell';
import { Dashboard, PlannedApp } from './platform/Dashboard';
import { SettingsPage } from './platform/SettingsPage';
import { appByKey } from './platform/apps';
import { ImmoApp } from './apps/immobilier/ImmoApp';
import { DataIaApp } from './apps/data-ia/DataIaApp';

/** Anciennes adresses de l'allemand (#/pack/…, #/grammaire…) : redirigées vers #/german/…, rien n'est perdu. */
function OldGermanPath() {
  const { pathname } = useLocation();
  return <Navigate to={g(pathname)} replace />;
}
function OldPack() {
  const { id } = useParams();
  return <Navigate to={g(`/pack/${id}`)} replace />;
}

function Platform({ children }: { children: React.ReactNode }) {
  return <PlatformShell>{children}</PlatformShell>;
}

function Gate() {
  const { loggedIn, needsSetup } = useAuth();
  useEffect(() => {
    const t = setInterval(() => auth.tick(), 60_000);
    return () => clearInterval(t);
  }, []);
  if (!loggedIn) return <LoginPage setup={needsSetup} />;
  return (
    <Routes>
      <Route path="/german/*" element={<GermanApp />} />
      <Route path="/" element={<Platform><Dashboard /></Platform>} />
      <Route path="/immobilier/*" element={<Platform><ImmoApp /></Platform>} />
      <Route path="/bourse" element={<Platform><PlannedApp app={appByKey('bourse')} /></Platform>} />
      <Route path="/data-ia/*" element={<Platform><DataIaApp /></Platform>} />
      <Route path="/parametres" element={<Platform><SettingsPage /></Platform>} />
      <Route path="/pack/:id" element={<OldPack />} />
      {OLD_GERMAN_PATHS.map((p) => (
        <Route key={p} path={`/${p}`} element={<OldGermanPath />} />
      ))}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <HashRouter>
      <Gate />
    </HashRouter>
  );
}
