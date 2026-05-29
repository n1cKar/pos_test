import { Link, useNavigate, useLocation } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { useI18n, type Lang } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import logo from "@/assets/logo.jpg";
import { LogOut, ShoppingBag, ShieldCheck } from "lucide-react";
import { type ReactNode } from "react";

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { lang, setLang, t } = useI18n();
  const navigate = useNavigate();
  const loc = useLocation();

  const onLogout = () => {
    logout();
    navigate({ to: "/login" });
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "var(--gradient-dark)" }}>
      <header className="border-b border-border/50 backdrop-blur-md bg-background/80 sticky top-0 z-40 no-print">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 h-16 flex items-center gap-4">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="h-10 w-10 rounded-full overflow-hidden ring-2 ring-[var(--gold)]/40 group-hover:ring-[var(--gold)] transition">
              <img src={logo} alt="SSB" className="h-full w-full object-cover" />
            </div>
            <div className="hidden sm:block leading-tight">
              <div className="font-display text-lg text-gold-gradient font-bold">{t.appName}</div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">POS System</div>
            </div>
          </Link>

          {user && (
            <nav className="flex items-center gap-1 ml-4">
              <Link to="/">
                <Button variant={loc.pathname === "/" ? "default" : "ghost"} size="sm" className="gap-2">
                  <ShoppingBag className="h-4 w-4" /> {t.pos}
                </Button>
              </Link>
              {user.role === "admin" && (
                <Link to="/admin">
                  <Button
                    variant={loc.pathname.startsWith("/admin") ? "default" : "ghost"}
                    size="sm"
                    className="gap-2"
                  >
                    <ShieldCheck className="h-4 w-4" /> {t.admin}
                  </Button>
                </Link>
              )}
            </nav>
          )}

          <div className="ml-auto flex items-center gap-2">
            <div className="flex rounded-full border border-border bg-secondary p-0.5">
              {(["en", "ru"] as Lang[]).map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  className={`px-3 py-1 text-xs font-semibold uppercase rounded-full transition ${
                    lang === l ? "bg-gold-gradient text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
            {user && (
              <>
                <div className="hidden md:flex flex-col items-end leading-tight px-2">
                  <span className="text-xs text-gold font-semibold">{user.username}</span>
                  <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{user.role}</span>
                </div>
                <Button variant="ghost" size="icon" onClick={onLogout} aria-label={t.logout}>
                  <LogOut className="h-4 w-4" />
                </Button>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}