import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/lib/auth";
import { useI18n, type Lang } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import logo from "@/assets/logo.jpg";

export const Route = createFileRoute("/login")({
  component: LoginPage,
});

function LoginPage() {
  const { user, login } = useAuth();
  const { t, lang, setLang } = useI18n();
  const navigate = useNavigate();
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (user) navigate({ to: "/" });
  }, [user, navigate]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    if (!login(u.trim(), p)) {
      setErr(t.invalid);
      return;
    }
    navigate({ to: "/" });
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden" style={{ background: "var(--gradient-dark)" }}>
      <div className="absolute inset-0 opacity-20 pointer-events-none" style={{
        background: "radial-gradient(ellipse at top, var(--gold) 0%, transparent 60%)"
      }} />
      <div className="absolute top-4 right-4 flex rounded-full border border-border bg-secondary p-0.5 z-10">
        {(["en", "ru"] as Lang[]).map((l) => (
          <button
            key={l}
            onClick={() => setLang(l)}
            className={`px-3 py-1 text-xs font-semibold uppercase rounded-full ${
              lang === l ? "bg-gold-gradient text-primary-foreground" : "text-muted-foreground"
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-8">
          <div className="h-24 w-24 mx-auto mb-4 rounded-full overflow-hidden ring-4 ring-[var(--gold)]/30 shadow-gold">
            <img src={logo} alt="SSB" className="h-full w-full object-cover" />
          </div>
          <h1 className="font-display text-4xl text-gold-gradient font-bold">{t.appName}</h1>
          <p className="text-sm text-muted-foreground mt-2">{t.tagline}</p>
        </div>

        <form onSubmit={onSubmit} className="bg-card border border-border rounded-2xl p-8 shadow-2xl space-y-4">
          <div>
            <h2 className="font-display text-2xl text-foreground">{t.welcome}</h2>
            <p className="text-sm text-muted-foreground">{t.welcomeSub}</p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="u">{t.username}</Label>
            <Input id="u" value={u} onChange={(e) => setU(e.target.value)} autoFocus required className="bg-input" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="p">{t.password}</Label>
            <Input id="p" type="password" value={p} onChange={(e) => setP(e.target.value)} required className="bg-input" />
          </div>

          {err && <div className="text-sm text-destructive">{err}</div>}

          <Button type="submit" className="w-full bg-gold-gradient text-primary-foreground hover:opacity-90 h-11 font-semibold shadow-gold">
            {t.login}
          </Button>
        </form>
      </div>
    </div>
  );
}