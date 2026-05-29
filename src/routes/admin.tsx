import { createFileRoute, Outlet, useNavigate, Link, useLocation } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { AppShell } from "@/components/AppShell";

export const Route = createFileRoute("/admin")({
  component: AdminLayout,
});

function AdminLayout() {
  const { user, loading } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const loc = useLocation();

  useEffect(() => {
    if (!loading) {
      if (!user) navigate({ to: "/login" });
      else if (user.role !== "admin") navigate({ to: "/" });
    }
  }, [user, loading, navigate]);

  if (!user || user.role !== "admin") return null;

  const tabs = [
    { to: "/admin", label: t.stats },
    { to: "/admin/orders", label: t.orders },
    { to: "/admin/menu", label: t.menu },
    { to: "/admin/reservations", label: t.reservations },
  ];

  return (
    <AppShell>
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 py-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="font-display text-3xl text-gold-gradient">{t.admin}</h1>
        </div>
        <div className="flex gap-1 border-b border-border mb-6">
          {tabs.map((tab) => {
            const active = loc.pathname === tab.to;
            return (
              <Link
                key={tab.to}
                to={tab.to}
                className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition ${
                  active
                    ? "border-[var(--gold)] text-gold"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
        <Outlet />
      </div>
    </AppShell>
  );
}