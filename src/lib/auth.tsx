import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Role = "admin" | "cashier";
export type User = { username: string; role: Role };

const CREDS: Array<{ username: string; password: string; role: Role }> = [
  { username: "ssb", password: "ssb@1269J", role: "cashier" },
  { username: "n1ckar", password: "n1ckar@020202", role: "admin" },
];

type Ctx = {
  user: User | null;
  login: (u: string, p: string) => boolean;
  logout: () => void;
  loading: boolean;
};

const AuthCtx = createContext<Ctx>({
  user: null,
  login: () => false,
  logout: () => {},
  loading: true,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("ssb_user");
      if (raw) setUser(JSON.parse(raw));
    } catch {}
    setLoading(false);
  }, []);

  const login = (u: string, p: string) => {
    const match = CREDS.find((c) => c.username === u && c.password === p);
    if (!match) return false;
    const next: User = { username: match.username, role: match.role };
    setUser(next);
    localStorage.setItem("ssb_user", JSON.stringify(next));
    return true;
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("ssb_user");
  };

  return <AuthCtx.Provider value={{ user, login, logout, loading }}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);