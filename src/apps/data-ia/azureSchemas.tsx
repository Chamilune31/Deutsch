import type { ReactNode } from 'react';
import { SCHEMAS } from './schemaIds';
import { RES_BY_ID } from './azureData';

/**
 * Schémas d'architecture Azure, dessinés en SVG. Chaque boîte liée à une ressource du catalogue
 * est cliquable : `onPick(id)` ouvre sa fiche.
 */

type Pick = (id: string) => void;
interface Ctx {
  onPick?: Pick;
  active?: string;
}

function Box({
  x,
  y,
  w,
  h = 58,
  title,
  sub,
  res,
  tone,
  ctx,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  title: string;
  sub?: string;
  res?: string;
  tone?: string;
  ctx: Ctx;
}) {
  const cat = tone ?? (res ? RES_BY_ID.get(res)?.categorie : undefined) ?? 'neutre';
  const click = res && ctx.onPick ? () => ctx.onPick!(res) : undefined;
  const lines = sub ? sub.split('\n') : [];
  const titleY = y + h / 2 - (lines.length * 8) + 4;
  return (
    <g
      className={`az-node c-${cat} ${click ? 'clickable' : ''} ${ctx.active && ctx.active === res ? 'active' : ''}`}
      onClick={click}
      onKeyDown={click ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), click()) : undefined}
      role={click ? 'button' : undefined}
      tabIndex={click ? 0 : undefined}
      aria-label={click ? `${title} : ouvrir la fiche` : undefined}
    >
      <rect x={x} y={y} width={w} height={h} rx={10} />
      <text x={x + w / 2} y={titleY} className="t">
        {title}
      </text>
      {lines.map((l, i) => (
        <text key={i} x={x + w / 2} y={titleY + 16 + i * 14} className="s">
          {l}
        </text>
      ))}
    </g>
  );
}

function Zone({ x, y, w, h, label, res, ctx, tone = 'zone' }: { x: number; y: number; w: number; h: number; label: string; res?: string; ctx: Ctx; tone?: string }) {
  const click = res && ctx.onPick ? () => ctx.onPick!(res) : undefined;
  return (
    <g className={`az-zone ${tone}`}>
      <rect x={x} y={y} width={w} height={h} rx={14} />
      <text
        x={x + 12}
        y={y + 20}
        className={`zl ${click ? 'clickable' : ''}`}
        onClick={click}
        role={click ? 'button' : undefined}
        tabIndex={click ? 0 : undefined}
        onKeyDown={click ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), click()) : undefined}
      >
        {label}
      </text>
    </g>
  );
}

function Arrow({
  d,
  label,
  lx,
  ly,
  dashed,
  ko,
  both,
}: {
  d: string;
  label?: string;
  lx?: number;
  ly?: number;
  dashed?: boolean;
  ko?: boolean;
  both?: boolean;
}) {
  return (
    <g className={`az-arrow ${dashed ? 'dashed' : ''} ${ko ? 'ko' : ''}`}>
      <path d={d} markerEnd={ko ? 'url(#az-head-ko)' : 'url(#az-head)'} markerStart={both ? 'url(#az-head-start)' : undefined} />
      {label && lx !== undefined && ly !== undefined && (
        <text x={lx} y={ly} className="al">
          {label}
        </text>
      )}
    </g>
  );
}

function Frame({ w, h, title, children }: { w: number; h: number; title: string; children: ReactNode }) {
  return (
    <div className="az-svg-wrap">
      <svg viewBox={`0 0 ${w} ${h}`} className="az-svg" role="img" aria-label={title} style={{ minWidth: Math.min(w, 760) }}>
        <defs>
          <marker id="az-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" className="az-head" />
          </marker>
          <marker id="az-head-start" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" className="az-head" />
          </marker>
          <marker id="az-head-ko" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" className="az-head-ko" />
          </marker>
        </defs>
        {children}
      </svg>
    </div>
  );
}

/* ---------- 1. Organisation : tenant → groupe d'administration → abonnements → groupes de ressources → ressources ---------- */

function Organisation(ctx: Ctx) {
  const rg = (x: number, y: number, name: string, items: [string, string][]) => (
    <>
      <Zone x={x} y={y} w={370} h={128} label={`Groupe de ressources « ${name} »`} res="groupe-ressources" ctx={ctx} tone="zone rg" />
      {items.map(([t, r], i) => (
        <Box key={t} x={x + 14 + i * 118} y={y + 44} w={108} h={64} title={t} res={r} ctx={ctx} />
      ))}
    </>
  );
  return (
    <Frame w={900} h={500} title={SCHEMAS['azure-organisation']}>
      <Zone x={8} y={8} w={884} h={484} label="Tenant Microsoft Entra ID : l’annuaire de l’entreprise (personnes, groupes, applications)" res="entra-id" ctx={ctx} tone="zone tenant" />
      <Zone x={24} y={42} w={852} h={438} label="Groupe d’administration « Entreprise »" res="groupe-administration" ctx={ctx} tone="zone mg" />
      <Zone x={40} y={76} w={400} h={392} label="Abonnement « sub-data-prod » (facture, quotas)" res="abonnement" ctx={ctx} tone="zone sub" />
      <Zone x={460} y={76} w={400} h={392} label="Abonnement « sub-data-dev »" res="abonnement" ctx={ctx} tone="zone sub" />
      {rg(55, 108, 'rg-ventes-prod', [
        ['Data Lake', 'adls'],
        ['Data Factory', 'data-factory'],
        ['Key Vault', 'key-vault'],
      ])}
      {rg(55, 252, 'rg-assistant-prod', [
        ['Foundry', 'foundry'],
        ['AI Search', 'ai-search'],
        ['Container App', 'container-apps'],
      ])}
      {rg(475, 108, 'rg-ventes-dev', [
        ['Data Lake', 'adls'],
        ['Data Factory', 'data-factory'],
        ['Key Vault', 'key-vault'],
      ])}
      <Box x={475} y={252} w={370} h={58} title="Droits (RBAC) et règles (Policy) posés en haut" sub="sont hérités par tout ce qui est en dessous" res="rbac" ctx={ctx} />
      <Box x={475} y={322} w={370} h={58} title="Chaque ressource vit dans une région" sub="France Central, West Europe… (même région = moins cher)" res="region" ctx={ctx} />
      <Box x={475} y={392} w={370} h={58} title="Dev et prod créés par le même fichier Bicep" sub="l’infrastructure est décrite dans du code" res="arm-bicep" ctx={ctx} />
      <text x={70} y={410} className="az-note">
        Supprimer un groupe de ressources
      </text>
      <text x={70} y={426} className="az-note">
        supprime tout ce qu’il contient.
      </text>
    </Frame>
  );
}

/* ---------- 2. Plateforme data ---------- */

function Data(ctx: Ctx) {
  return (
    <Frame w={1000} h={540} title={SCHEMAS['azure-data']}>
      <text x={90} y={26} className="az-col">Sources</text>
      <text x={285} y={26} className="az-col">Ingestion</text>
      <text x={525} y={26} className="az-col">Stockage</text>
      <text x={760} y={26} className="az-col">Traitement et service</text>

      <Box x={20} y={60} w={140} h={60} title="Appli métier" sub="Azure SQL" res="azure-sql" ctx={ctx} />
      <Box x={20} y={160} w={140} h={60} title="Fichiers, API" sub="partenaires, ERP" tone="neutre" ctx={ctx} />
      <Box x={20} y={290} w={140} h={60} title="Site web, capteurs" sub="événements" tone="neutre" ctx={ctx} />

      <Box x={210} y={110} w={150} h={64} title="Data Factory" sub={'lots planifiés\n(chaque nuit)'} res="data-factory" ctx={ctx} />
      <Box x={210} y={290} w={150} h={60} title="Event Hubs" sub="flux continu" res="event-hubs" ctx={ctx} />

      <Arrow d="M160,90 C185,90 185,130 208,132" />
      <Arrow d="M160,190 C185,190 185,160 208,158" />
      <Arrow d="M160,320 L208,320" />

      <Zone x={410} y={56} w={230} h={328} label="Data Lake (ADLS Gen2)" res="adls" ctx={ctx} tone="zone lake" />
      <Box x={430} y={88} w={190} h={62} title="Bronze" sub="brut, tel que reçu" tone="bronze" ctx={ctx} />
      <Box x={430} y={190} w={190} h={62} title="Silver" sub="nettoyé, dédoublonné" tone="silver" ctx={ctx} />
      <Box x={430} y={300} w={190} h={62} title="Gold" sub="agrégé, prêt pour l’analyse" tone="gold" ctx={ctx} />
      <Arrow d="M525,150 L525,188" />
      <Arrow d="M525,252 L525,298" />

      <Arrow d="M360,142 C385,142 400,119 428,119" label="copie" lx={392} ly={126} />
      <Arrow d="M360,320 C390,320 380,135 428,132" dashed label="Capture" lx={367} ly={235} />

      <Box x={690} y={150} w={160} h={64} title="Databricks" sub={'ou Spark dans Fabric\nbronze → silver → gold'} res="databricks" ctx={ctx} />
      <Arrow d="M688,170 L624,170" both label="lit, écrit" lx={656} ly={160} />
      <Arrow d="M285,108 L285,44 L770,44 L770,146" dashed label="déclenche le notebook" lx={620} ly={40} />

      <Box x={690} y={300} w={160} h={64} title="Entrepôt SQL" sub={'Fabric Warehouse\n(ou Synapse)'} res="fabric" ctx={ctx} />
      <Box x={880} y={300} w={105} h={64} title="Power BI" sub="tableaux de bord" res="power-bi" ctx={ctx} />
      <Arrow d="M622,331 L688,331" />
      <Arrow d="M850,331 L878,331" />

      <Zone x={20} y={412} w={965} h={116} label="Transverse : pour toutes les ressources" ctx={ctx} tone="zone cross" />
      <Box x={40} y={446} w={220} h={62} title="Entra ID + identités managées" sub="qui a accès, sans mot de passe" res="identite-managee" ctx={ctx} />
      <Box x={280} y={446} w={210} h={62} title="Key Vault" sub="les secrets restants" res="key-vault" ctx={ctx} />
      <Box x={510} y={446} w={220} h={62} title="Azure Monitor" sub="journaux, alertes d’échec" res="monitor" ctx={ctx} />
      <Box x={750} y={446} w={215} h={62} title="Microsoft Purview" sub="catalogue, lignage, RGPD" res="purview" ctx={ctx} />
    </Frame>
  );
}

/* ---------- 3. Assistant IA (RAG) ---------- */

function Rag(ctx: Ctx) {
  return (
    <Frame w={1000} h={470} title={SCHEMAS['azure-rag']}>
      <text x={20} y={26} className="az-col left">À chaque question</text>
      <text x={980} y={26} className="az-col right">Une fois par nuit : l’indexation</text>

      <Box x={20} y={170} w={130} h={62} title="Utilisatrice" sub="pose une question" tone="neutre" ctx={ctx} />
      <Box x={230} y={170} w={190} h={62} title="API de l’assistant" sub="Container Apps (Python)" res="container-apps" ctx={ctx} />
      <Box x={520} y={60} w={200} h={64} title="Azure AI Search" sub={'index hybride\n(mots-clés + vecteurs)'} res="ai-search" ctx={ctx} />
      <Box x={520} y={290} w={200} h={64} title="Microsoft Foundry" sub={'modèle GPT déployé\n+ modèle d’embeddings'} res="foundry" ctx={ctx} />
      <Box x={230} y={360} w={190} h={60} title="Cosmos DB" sub="historique des conversations" res="cosmos" ctx={ctx} />

      <Arrow d="M150,190 L228,190" label="① question" lx={189} ly={182} />
      <Arrow d="M228,214 L152,214" label="⑥ réponse + sources" lx={189} ly={232} />
      <Arrow d="M380,168 C400,95 460,90 518,88" label="② recherche" lx={430} ly={86} />
      <Arrow d="M518,108 C470,112 430,150 410,166" label="③ 3 passages" lx={492} ly={146} />
      <Arrow d="M380,234 C400,300 460,312 518,312" label="④ question + passages" lx={430} ly={300} />
      <Arrow d="M518,332 C460,335 410,290 400,236" label="⑤ réponse" lx={470} ly={350} />
      <Arrow d="M325,234 L325,358" both dashed />

      <Box x={800} y={60} w={180} h={64} title="Stockage Blob" sub={'PDF, Word, pages\ndes procédures'} res="storage-account" ctx={ctx} />
      <Arrow d="M798,92 L722,92" label="indexeur" lx={760} ly={84} />
      <Arrow d="M620,124 L620,288" dashed both label="embeddings" lx={655} ly={210} />

      <Box x={800} y={250} w={180} h={62} title="Key Vault, identité" sub="aucune clé dans le code" res="identite-managee" ctx={ctx} />
      <Box x={800} y={340} w={180} h={62} title="Application Insights" sub="traces, temps, coûts" res="monitor" ctx={ctx} />
    </Frame>
  );
}

/* ---------- 4. Sécurité ---------- */

function Securite(ctx: Ctx) {
  return (
    <Frame w={1000} h={470} title={SCHEMAS['azure-securite']}>
      <Zone x={20} y={30} w={580} h={420} label="VNet « vnet-data-prod » 10.0.0.0/16" res="vnet" ctx={ctx} tone="zone vnet" />
      <Zone x={40} y={70} w={250} h={360} label="Sous-réseau apps (+ NSG)" res="vnet" ctx={ctx} tone="zone subnet" />
      <Zone x={320} y={70} w={260} h={360} label="Sous-réseau points de terminaison" res="private-endpoint" ctx={ctx} tone="zone subnet" />

      <Box x={60} y={120} w={210} h={64} title="Container App" sub={'avec identité managée'} res="container-apps" ctx={ctx} />
      <Box x={60} y={300} w={210} h={64} title="Function" sub={'avec identité managée'} res="functions" ctx={ctx} />

      <Box x={340} y={110} w={220} h={56} title="Point privé : stockage" sub="10.0.2.4" res="private-endpoint" ctx={ctx} />
      <Box x={340} y={220} w={220} h={56} title="Point privé : Key Vault" sub="10.0.2.5" res="private-endpoint" ctx={ctx} />
      <Box x={340} y={330} w={220} h={56} title="Point privé : Azure SQL" sub="10.0.2.6" res="private-endpoint" ctx={ctx} />

      <Arrow d="M270,145 L338,138" />
      <Arrow d="M270,160 C300,190 310,240 338,246" />
      <Arrow d="M270,332 L338,356" />

      <Box x={680} y={110} w={180} h={56} title="Data Lake" sub="accès public désactivé" res="adls" ctx={ctx} />
      <Box x={680} y={220} w={180} h={56} title="Key Vault" sub="accès public désactivé" res="key-vault" ctx={ctx} />
      <Box x={680} y={330} w={180} h={56} title="Azure SQL" sub="accès public désactivé" res="azure-sql" ctx={ctx} />
      <Arrow d="M560,138 L678,138" label="Private Link" lx={619} ly={130} />
      <Arrow d="M560,248 L678,248" />
      <Arrow d="M560,358 L678,358" />

      <Box x={680} y={18} w={300} h={58} title="Entra ID" sub="donne un jeton à l’identité managée" res="entra-id" ctx={ctx} />
      <Arrow d="M250,118 C262,62 420,44 678,46" dashed label="① demande un jeton, sans mot de passe" lx={470} ly={38} />

      <Box x={890} y={180} w={95} h={56} title="Internet" tone="ko" ctx={ctx} />
      <Arrow d="M888,200 C875,175 875,150 862,145" ko label="refusé" lx={905} ly={160} />
      <Arrow d="M888,220 C875,230 875,245 862,248" ko />
      <Box x={660} y={400} w={320} h={58} title="RBAC : rôle « Lecteur des données »" sub="attribué à l’identité managée de l’appli" res="rbac" ctx={ctx} />
    </Frame>
  );
}

export const SCHEMA_STEPS: Record<string, { intro: string; etapes: string[] }> = {
  'azure-organisation': {
    intro: 'Tout ce que tu crées dans Azure est rangé dans une hiérarchie à quatre niveaux. Les droits et les règles posés à un niveau descendent vers tout ce qu’il contient.',
    etapes: [
      'Le **tenant Entra ID** est l’annuaire de l’entreprise : il connaît les personnes, les groupes et les applications.',
      'Les **groupes d’administration** rangent les abonnements (Production, Bac à sable…) pour leur appliquer les mêmes règles.',
      'Un **abonnement** reçoit la facture : on sépare souvent la production et le développement.',
      'Un **groupe de ressources** rassemble ce qui vit et meurt ensemble (le lac, la Data Factory et le Key Vault d’un projet).',
      'Chaque **ressource** est créée dans une **région** et appartient à un seul groupe de ressources.',
    ],
  },
  'azure-data': {
    intro: 'L’architecture la plus répandue pour une plateforme de données sur Azure : un lac en trois zones (médaillon), alimenté par lots et en flux, transformé avec Spark, servi à Power BI.',
    etapes: [
      '**Data Factory** copie chaque nuit les données des applications et des partenaires vers la zone **bronze**, telles quelles.',
      '**Event Hubs** reçoit les événements en continu (clics, capteurs) ; *Capture* les dépose aussi dans le lac.',
      '**Databricks** (ou Spark dans Fabric), lancé par Data Factory, nettoie bronze → **silver**, puis agrège silver → **gold**.',
      'Les tables **gold** alimentent un **entrepôt SQL** et les tableaux de bord **Power BI**.',
      'Sous tout ça : **identités managées** et **Key Vault** pour les accès, **Monitor** pour les alertes, **Purview** pour le catalogue et le lignage.',
    ],
  },
  'azure-rag': {
    intro: 'Un assistant qui répond à partir des documents de l’entreprise (RAG : génération augmentée par la recherche). À gauche, ce qui se passe à chaque question ; à droite, la préparation des documents.',
    etapes: [
      'La nuit, un **indexeur** lit les documents du **stockage Blob**, les découpe et fait calculer leurs **embeddings** par Foundry ; **AI Search** les range dans un index.',
      '① L’utilisatrice pose une question à l’**API** (Container Apps).',
      '② ③ L’API interroge **AI Search** (recherche hybride : mots-clés + vecteurs) et récupère les passages les plus pertinents.',
      '④ ⑤ Elle envoie la question **et** ces passages au **modèle** déployé dans **Microsoft Foundry**, qui rédige la réponse.',
      '⑥ La réponse revient avec ses sources ; la conversation est gardée dans **Cosmos DB**, les traces dans **Application Insights**.',
    ],
  },
  'azure-securite': {
    intro: 'Deux protections qui se complètent : **qui** a le droit (identité et RBAC) et **d’où** on peut se connecter (réseau privé).',
    etapes: [
      'L’application n’a **aucun mot de passe** : son **identité managée** demande un jeton à **Entra ID**.',
      'Le **RBAC** donne à cette identité un rôle précis, par exemple « Lecteur des données Blob » sur le lac.',
      'Les services de données ont un **point de terminaison privé** : une adresse IP dans le réseau virtuel.',
      'Leur **accès public est désactivé** : depuis Internet, la connexion est refusée, même avec une clé volée.',
      'Les **NSG** filtrent le trafic entre sous-réseaux, et une zone **DNS privée** fait pointer les noms habituels vers les adresses privées.',
    ],
  },
};

const DRAW: Record<string, (ctx: Ctx) => ReactNode> = {
  'azure-organisation': Organisation,
  'azure-data': Data,
  'azure-rag': Rag,
  'azure-securite': Securite,
};

export function AzureSchema({ id, onPick, active }: { id: string; onPick?: Pick; active?: string }) {
  const draw = DRAW[id];
  return draw ? <>{draw({ onPick, active })}</> : null;
}
