import type { ReactNode } from 'react';

const PATHS: Record<string, ReactNode> = {
  cloud: <path d="M7.5 18.5h9.5a4 4 0 0 0 .55-7.96A5.5 5.5 0 0 0 7 9.2a4.65 4.65 0 0 0 .5 9.3z" />,
  book: (
    <>
      <path d="M5 4.5h5.5A2.5 2.5 0 0 1 13 7v12.5a2 2 0 0 0-2-2H5z" />
      <path d="M19 4.5h-3.5A2.5 2.5 0 0 0 13 7v12.5a2 2 0 0 1 2-2h4z" />
    </>
  ),
  pipeline: (
    <>
      <rect x="3.5" y="9" width="5" height="6" rx="1.2" />
      <rect x="15.5" y="4" width="5" height="6" rx="1.2" />
      <rect x="15.5" y="14" width="5" height="6" rx="1.2" />
      <path d="M8.5 12h3.5M12 12V7h3.5M12 12v5h3.5" />
    </>
  ),
  apps: (
    <>
      <rect x="4.5" y="4.5" width="6" height="6" rx="1.5" />
      <rect x="13.5" y="4.5" width="6" height="6" rx="1.5" />
      <rect x="4.5" y="13.5" width="6" height="6" rx="1.5" />
      <rect x="13.5" y="13.5" width="6" height="6" rx="1.5" />
    </>
  ),
  bourse: <path d="M4 18.5h16M5 15l4.5-4.5 3.5 3L19.5 7M15.5 7h4v4" />,
  ia: (
    <>
      <rect x="6.5" y="6.5" width="11" height="11" rx="2" />
      <path d="M10 10h4v4h-4zM9.5 3.5v3M14.5 3.5v3M9.5 17.5v3M14.5 17.5v3M3.5 9.5h3M3.5 14.5h3M17.5 9.5h3M17.5 14.5h3" />
    </>
  ),
  immeuble: (
    <>
      <path d="M5 20V5.5A1.5 1.5 0 0 1 6.5 4h7A1.5 1.5 0 0 1 15 5.5V20M15 10h3.5a1.5 1.5 0 0 1 1.5 1.5V20M3.5 20h17" />
      <path d="M8.5 8h3M8.5 11.5h3M8.5 15h3" />
    </>
  ),
  drapeau: (
    <>
      <path d="M5 21V4" />
      <path d="M5 4.5h12.5l-2.5 4 2.5 4H5" />
    </>
  ),
  logout: <path d="M14 5H6.5A1.5 1.5 0 0 0 5 6.5v11A1.5 1.5 0 0 0 6.5 19H14M10.5 12H20M16.5 8.5 20 12l-3.5 3.5" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M6 18l1.4-1.4M16.6 7.4 18 6" />
    </>
  ),
  moon: <path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="m15.5 15.5 4 4" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </>
  ),
  star: <path d="m12 4.5 2.3 4.7 5.2.7-3.8 3.6.9 5.1L12 16.2l-4.6 2.4.9-5.1-3.8-3.6 5.2-.7z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  trash: <path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10.5 10.5v5M13.5 10.5v5" />,
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="1.5" />
      <path d="M15.5 8.5V6A1.5 1.5 0 0 0 14 4.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </>
  ),
  alert: <path d="M12 4.5 20.5 19h-17zM12 10v4.5M12 17v.01" />,
  back: <path d="M14.5 6 8.5 12l6 6" />,
  link: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />,
  compare: <path d="M8 4v16M16 4v16M4 8h8M12 16h8" />,
  calc: (
    <>
      <rect x="5.5" y="3.5" width="13" height="17" rx="2" />
      <path d="M8.5 7.5h7M8.5 12h1M12 12h1M15 12h.5M8.5 15.5h1M12 15.5h1M15 15.5h.5" />
    </>
  ),
  home: <path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z" />,
  cours: (
    <>
      <path d="M4 6.5A1.5 1.5 0 0 1 5.5 5H10l2 2h6.5A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" />
      <path d="M12 10.5v5M9.5 13 12 10.5 14.5 13" />
    </>
  ),
  grammaire: (
    <>
      <path d="M4 18 8.5 6h1L14 18M5.6 14h6.8" />
      <path d="M16 11.5c.6-.7 1.4-1 2.3-1 1.4 0 2.2.8 2.2 2.2V18M20.5 14.6c-3.5 0-4.8.8-4.8 2 0 .9.7 1.5 1.8 1.5 1.6 0 3-1.1 3-3" />
    </>
  ),
  verbes: (
    <>
      <path d="M5 9h11.5l-3-3M19 15H7.5l3 3" />
    </>
  ),
  vocabulaire: (
    <>
      <rect x="4" y="7" width="12" height="13" rx="1.5" />
      <path d="M8 4h10.5A1.5 1.5 0 0 1 20 5.5V16" />
    </>
  ),
  lecture: (
    <>
      <path d="M12 7c-1.8-1.3-4.3-2-7.5-2v12.5c3.2 0 5.7.7 7.5 2 1.8-1.3 4.3-2 7.5-2V5c-3.2 0-5.7.7-7.5 2z" />
      <path d="M12 7v12.5" />
    </>
  ),
  ecoute: (
    <>
      <path d="M4.5 15v-3a7.5 7.5 0 0 1 15 0v3" />
      <rect x="4" y="14" width="4" height="6" rx="1.5" />
      <rect x="16" y="14" width="4" height="6" rx="1.5" />
    </>
  ),
  ecriture: (
    <>
      <path d="m14.5 5.5 4 4L9 19H5v-4z" />
      <path d="m12.5 7.5 4 4" />
    </>
  ),
  oral: (
    <>
      <rect x="9" y="4" width="6" height="10" rx="3" />
      <path d="M6 11a6 6 0 0 0 12 0M12 17v3" />
    </>
  ),
  revision: (
    <>
      <path d="M19 12a7 7 0 1 1-2.05-4.95" />
      <path d="M19.5 4.5V8h-3.5" />
    </>
  ),
  progres: <path d="M4 19h16M7 16v-4M11 16V8M15 16v-6M19 16V5" />,
  apprendre: (
    <>
      <path d="m12 4 8.5 4.5L12 13 3.5 8.5z" />
      <path d="M7 10.8V15c1.3 1.3 3 2 5 2s3.7-.7 5-2v-4.2" />
    </>
  ),
  pratiquer: (
    <>
      <circle cx="12" cy="12" r="7.5" />
      <circle cx="12" cy="12" r="3.5" />
    </>
  ),
  play: <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none" />,
  pause: <path d="M7.5 5.5h3v13h-3zM13.5 5.5h3v13h-3z" fill="currentColor" stroke="none" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  upload: <path d="M12 16V5M7.5 9.5 12 5l4.5 4.5M5 19h14" />,
};

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="icon"
    >
      {PATHS[name]}
    </svg>
  );
}
