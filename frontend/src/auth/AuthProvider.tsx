import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import * as authApi from "../api/auth";
import { setSessionExpiredHandler, tokenStore } from "../api/client";
import { AuthContext } from "./auth-context";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<authApi.User | null>(null);
  // Only wait for the server if there is a saved session to restore
  const [loading, setLoading] = useState(
    () => tokenStore.access !== null || tokenStore.refresh !== null
  );

  useEffect(() => {
    setSessionExpiredHandler(() => setUser(null));

    if (!tokenStore.access && !tokenStore.refresh) return;

    let cancelled = false;
    authApi
      .fetchMe()
      .then((u) => {
        if (!cancelled) setUser(u);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function signIn(email: string, password: string) {
    setUser(await authApi.login(email, password));
  }

  async function signUp(email: string, name: string, password: string) {
    setUser(await authApi.register(email, name, password));
  }

  async function signOut() {
    await authApi.logout();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}