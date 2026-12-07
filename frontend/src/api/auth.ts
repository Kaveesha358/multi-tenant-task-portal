import { api, tokenStore } from "./client";

export interface User {
  id: string;
  email: string;
  name: string;
}

interface LoginResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
}

export async function login(email: string, password: string) {
  const data = await api<LoginResponse>("/api/auth/login", {
    method: "POST",
    body: { email, password },
    auth: false,
  });
  tokenStore.set(data.accessToken, data.refreshToken);
  return data.user;
}

export async function register(email: string, name: string, password: string) {
  await api("/api/auth/register", {
    method: "POST",
    body: { email, name, password },
    auth: false,
  });
  return login(email, password);
}

export async function logout() {
  const refresh = tokenStore.refresh;
  tokenStore.clear();
  if (refresh) {
    try {
      await api("/api/auth/logout", {
        method: "POST",
        body: { refreshToken: refresh },
        auth: false,
      });
    } catch {
      // the local session is already gone; nothing else to do
    }
  }
}

export function fetchMe() {
  return api<User>("/api/auth/me");
}