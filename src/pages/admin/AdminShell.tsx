import { ReactNode, useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Tags,
  FolderKanban,
  GitPullRequest,
  FileText,
  Search,
  Mail,
  Lock,
  Loader2,
  LogOut,
  AlertTriangle,
  WifiOff,
  ShieldAlert,
  Inbox,
  Menu,
  X,
  Sparkles,
  BarChart3,
  PackageCheck,
  Radar,
  MessageCircle,
  ShoppingBag,
  PlugZap,
  Bot,
  PackageSearch,
  Accessibility,
} from "lucide-react";
import { setSEOMeta } from "@/lib/seoHelpers";
import { getFunctionUrl } from "@/lib/functionUrl";
import "@/styles/verkstad.css";
import "@/styles/admin-base.css";


import { AdminError, type AdminErrorKind } from "@/lib/adminClient";
import { useAdminSession } from "./AdminAccess";
export { adminFetch, AdminError, getAdminCredential } from "@/lib/adminClient";

const KIND_META: Record<AdminErrorKind, { label: string; Icon: typeof AlertTriangle; color: string }> = {
  auth: { label: "Autentiseringsfel", Icon: ShieldAlert, color: "#B4531A" },
  network: { label: "Nätverksfel", Icon: WifiOff, color: "#B4531A" },
  server: { label: "Serverfel", Icon: AlertTriangle, color: "#B4531A" },
  notfound: { label: "Saknad endpoint", Icon: AlertTriangle, color: "#B4531A" },
  parse: { label: "Ogiltigt svar", Icon: AlertTriangle, color: "#B4531A" },
  empty: { label: "Tom data", Icon: Inbox, color: "#6b6b6b" },
};

export function AdminStatus({
  error,
  loading,
  empty,
  onRetry,
  loadingLabel = "Laddar…",
}: {
  error?: unknown;
  loading?: boolean;
  empty?: boolean;
  onRetry?: () => void;
  loadingLabel?: string;
}) {
  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 10, color: "var(--granbark-mut)" }}>
        <Loader2 size={16} className="animate-spin" /> {loadingLabel}
      </div>
    );
  }
  if (error) {
    const e = error instanceof AdminError ? error : new AdminError("server", error instanceof Error ? error.message : String(error));
    const meta = KIND_META[e.kind];
    return (
      <div
        role="alert"
        style={{
          border: `1px solid ${meta.color}33`,
          background: `${meta.color}0d`,
          borderRadius: 12,
          padding: 16,
          display: "grid",
          gap: 8,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, color: meta.color, fontWeight: 600 }}>
          <meta.Icon size={16} /> {meta.label}
          {e.status ? <span style={{ fontFamily: "var(--font-mono)", fontSize: 12, opacity: 0.7 }}>HTTP {e.status}</span> : null}
        </div>
        <p style={{ margin: 0, fontSize: 14 }}>{e.message}</p>
        {e.path && (
          <p style={{ margin: 0, fontSize: 12, fontFamily: "var(--font-mono)", color: "var(--granbark-mut)" }}>
            endpoint: /{e.path}
          </p>
        )}
        {e.detail && (
          <details style={{ fontSize: 12, color: "var(--granbark-mut)" }}>
            <summary style={{ cursor: "pointer" }}>Teknisk detalj</summary>
            <pre style={{ whiteSpace: "pre-wrap", margin: "6px 0 0", fontFamily: "var(--font-mono)" }}>{e.detail}</pre>
          </details>
        )}
        <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
          {onRetry && (
            <button className="vk-btn" onClick={onRetry} style={{ fontSize: 13 }}>Försök igen</button>
          )}
          {e.kind === "auth" && e.status !== 403 && (
            <button
              className="vk-btn vk-btn-primary"
              onClick={() => { window.location.reload(); }}
              style={{ fontSize: 13 }}
            >
              Logga in igen
            </button>
          )}
        </div>
      </div>
    );
  }
  if (empty) {
    const meta = KIND_META.empty;
    return (
      <div style={{
        border: "1px dashed var(--linje)",
        borderRadius: 12,
        padding: 20,
        display: "flex",
        alignItems: "center",
        gap: 10,
        color: meta.color,
      }}>
        <meta.Icon size={16} /> Ingen data att visa än.
      </div>
    );
  }
  return null;
}

type NavLinkItem = { to: string; label: string; icon: typeof AlertTriangle };
const NAV: { group: string; items: NavLinkItem[] }[] = [
  { group: "Sälj", items: [
    { to: "/admin/salj", label: "Sälj och offert", icon: Tags },
    { to: "/admin/leads", label: "Förfrågningar", icon: Users },
    { to: "/admin/prospektering", label: "Hitta kunder", icon: Radar },
    { to: "/admin/butiker", label: "Butiker", icon: ShoppingBag },
    { to: "/admin/ai-kontoret", label: "AI-KONTORET", icon: PackageCheck },
    { to: "/admin/whatsapp", label: "Aurora Inbox", icon: MessageCircle },
  ] },
  { group: "Kunder", items: [
    { to: "/admin/mejl", label: "Mejl", icon: Mail },
    { to: "/admin/arenden", label: "Ärenden", icon: Inbox },
    { to: "/portal", label: "Aurora-tjänster", icon: PackageCheck },
    { to: "/admin/website-guardian", label: "Aurora Watch", icon: ShieldAlert },
    { to: "/admin/accessibility", label: "Accessibility Care", icon: Accessibility },
    { to: "/admin/ai-visibility", label: "AI Visibility", icon: Radar },
    { to: "/admin/voice-pilots", label: "Voice Pilots", icon: MessageCircle },
  ] },
  { group: "Projekt", items: [
    { to: "/admin/projekt", label: "Alla projekt", icon: FolderKanban },
    { to: "/admin/utveckling", label: "Utveckling", icon: GitPullRequest },
  ] },
  { group: "Rapporter", items: [
    { to: "/admin/rapporter", label: "Rapporter", icon: BarChart3 },
    { to: "/admin/seo", label: "SEO", icon: Search },
    { to: "/admin/faq-rapport", label: "FAQ-rapport", icon: BarChart3 },
  ] },
  { group: "Innehåll", items: [
    { to: "/admin/content", label: "Innehåll", icon: FileText },
    { to: "/admin/text-generator", label: "Textgenerator", icon: Sparkles },
    { to: "/admin/email", label: "E-post", icon: Mail },
    { to: "/admin/ai-kontoret/forhandsgranskning", label: "Förhandsgranska PDF", icon: FileText },
  ] },
  { group: "Fler verktyg", items: [
    { to: "/admin/commerce", label: "Commerce Ops", icon: ShoppingBag },
    { to: "/admin/commerce-agent", label: "Commerce Agent", icon: PackageSearch },
    { to: "/admin/integrationer", label: "Integrationer", icon: PlugZap },
    { to: "/admin/coworkers", label: "AI Coworkers", icon: Bot },
  ] },
];
const HOME: NavLinkItem = { to: "/admin", label: "Idag", icon: LayoutDashboard };
// Alltid synligt längst ned på mobilen.
const TABS: NavLinkItem[] = [HOME, { to: "/admin/salj", label: "Sälj", icon: Tags }, { to: "/admin/mejl", label: "Mejl", icon: Mail }, { to: "/admin/arenden", label: "Ärenden", icon: Inbox }, { to: "/admin/rapporter", label: "Rapporter", icon: BarChart3 }];

function AdminNav({ pathname, onNavigate }: { pathname: string; onNavigate: () => void }) {
  const link = (item: NavLinkItem) => <NavLink key={item.to} to={item.to} end onClick={onNavigate}><item.icon size={16} aria-hidden="true" />{item.label}</NavLink>;
  return <nav className="ab-nav" aria-label="Admin">
    {link(HOME)}
    {NAV.map(({ group, items }) => <details key={group} open={group === "Sälj" || items.some(item => item.to === pathname)}><summary>{group}</summary>{items.map(link)}</details>)}
  </nav>;
}

type Props = { children: ReactNode; title: string; kicker?: string };

export default function AdminShell({ children, title, kicker = "Admin" }: Props) {
  const { pathname } = useLocation();
  const { logout } = useAdminSession();
  useEffect(() => {
    setSEOMeta({ title: `${title} · Admin · Aurora Media`, description: "Internt.", noindex: true });
  }, [title]);
  return <AdminLayout pathname={pathname} onLogout={logout} title={title} kicker={kicker}>{children}</AdminLayout>;
}

function useIsMobile(breakpoint = 900) {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < breakpoint : false
  );
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const handler = (e: MediaQueryListEvent | MediaQueryList) => setIsMobile((e as MediaQueryList).matches);
    handler(mq);
    mq.addEventListener("change", handler as (e: MediaQueryListEvent) => void);
    return () => mq.removeEventListener("change", handler as (e: MediaQueryListEvent) => void);
  }, [breakpoint]);
  return isMobile;
}

function AdminLayout({
  children,
  pathname,
  onLogout,
  title,
  kicker,
}: {
  children: ReactNode;
  pathname: string;
  onLogout: () => void;
  title: string;
  kicker: string;
}) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);

  // Close drawer on route change
  useEffect(() => { setOpen(false); }, [pathname]);
  // Lock scroll while drawer is open
  useEffect(() => {
    if (!isMobile) return;
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open, isMobile]);

  const Brand = () => (
    <div style={{ padding: "0 8px 20px" }}>
      <p style={{ fontFamily: "var(--font-mono)", fontSize: 11, letterSpacing: "0.1em", color: "#fff", opacity: 0.75, margin: 0 }}>
        AURORA MEDIA
      </p>
      <p style={{ fontFamily: "var(--font-mono)", fontSize: 11, letterSpacing: "0.1em", color: "#fff", opacity: 0.75, margin: "4px 0 0" }}>
        ADMIN
      </p>
    </div>
  );

  const LogoutBtn = () => (
    <button
      onClick={onLogout}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "10px 12px",
        borderRadius: 8,
        fontSize: 13,
        color: "rgba(255,255,255,.5)",
        background: "transparent",
        border: 0,
        cursor: "pointer",
        textAlign: "left",
      }}
    >
      <LogOut size={14} /> Logga ut
    </button>
  );

  if (isMobile) {
    return (
      <div className="verkstad" style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
        <header
          style={{
            position: "sticky",
            top: 0,
            zIndex: 30,
            background: "#14171A",
            color: "#fff",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "12px 16px",
            borderBottom: "1px solid rgba(255,255,255,.08)",
          }}
        >
          <div>
            <p style={{ fontFamily: "var(--font-mono)", fontSize: 10, letterSpacing: "0.1em", color: "#fff", opacity: 0.75, margin: 0 }}>
              AURORA · ADMIN
            </p>
            <p style={{ color: "#fff", margin: "2px 0 0", fontSize: 15, fontWeight: 600 }}>{title}</p>
          </div>
          <button
            onClick={() => setOpen(true)}
            aria-label="Öppna meny"
            style={{
              display: "flex", alignItems: "center", justifyContent: "center",
              width: 40, height: 40, borderRadius: 8, border: 0,
              background: "rgba(255,255,255,.08)", color: "#fff", cursor: "pointer",
            }}
          >
            <Menu size={20} />
          </button>
        </header>

        {open && (
          <div
            onClick={() => setOpen(false)}
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.55)", zIndex: 40 }}
          />
        )}
        <aside
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            bottom: 0,
            width: "min(320px, 88vw)",
            background: "#14171A",
            color: "#fff",
            padding: "20px 16px",
            display: "flex",
            flexDirection: "column",
            gap: 14,
            transform: open ? "translateX(0)" : "translateX(-100%)",
            transition: "transform .25s ease",
            zIndex: 50,
            boxShadow: open ? "0 10px 40px rgba(0,0,0,.4)" : "none",
            overflowY: "auto",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <Brand />
            <button
              onClick={() => setOpen(false)}
              aria-label="Stäng meny"
              style={{
                width: 36, height: 36, borderRadius: 8, border: 0,
                background: "rgba(255,255,255,.08)", color: "#fff", cursor: "pointer",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}
            >
              <X size={18} />
            </button>
          </div>

          <AdminNav pathname={pathname} onNavigate={() => setOpen(false)} />

          <div style={{ flex: 1 }} />
          <LogoutBtn />
        </aside>



        <main style={{ minWidth: 0, flex: 1 }}>
          <div className="vk-wrap" style={{ paddingBlock: "24px 104px", paddingInline: 16 }}>
            <p className="vk-mono" style={{ color: "var(--granbark-mut)", fontSize: 12 }}>{kicker}</p>
            <h1 style={{ marginTop: 6, fontSize: "clamp(24px, 6vw, 32px)", lineHeight: 1.15 }}>{title}</h1>
            <div style={{ marginTop: 20 }}>{children}</div>
          </div>
        </main>
        <nav className="ab-tabbar" aria-label="Genvägar">{TABS.map(item => <NavLink key={item.to} to={item.to} end><item.icon size={20} aria-hidden="true" />{item.label}</NavLink>)}</nav>
      </div>
    );
  }

  return (
    <div className="verkstad" style={{ minHeight: "100vh", display: "grid", gridTemplateColumns: "220px 1fr" }}>
      <aside
        style={{
          background: "#14171A",
          color: "#fff",
          padding: "28px 16px",
          position: "sticky",
          top: 0,
          height: "100vh",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 6,
        }}
      >
        <Brand />
        <AdminNav pathname={pathname} onNavigate={() => {}} />
        <div style={{ flex: 1 }} />
        <LogoutBtn />
      </aside>
      <main style={{ minWidth: 0 }}>
        <div className="vk-wrap" style={{ paddingBlock: 40 }}>
          <p className="vk-mono" style={{ color: "var(--granbark-mut)" }}>{kicker}</p>
          <h1 style={{ marginTop: 8, fontSize: "clamp(32px, 4vw, 44px)" }}>{title}</h1>
          <div style={{ marginTop: 28 }}>{children}</div>
        </div>
      </main>
    </div>
  );
}
