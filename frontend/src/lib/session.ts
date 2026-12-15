import { API_URL } from "@/lib/api";
import { demoCall, demoMode } from "@/lib/demo";
import { publicPath } from "@/lib/public-path";

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  createdAt: string;
};

type AuthResponse = {
  token: string;
  user: SessionUser;
};

const TOKEN_KEY = "rosi-token";
const ROLE_KEY = "rosi-role";

export function readToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function readRole() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ROLE_KEY);
}

export function accountPath(role: string | null | undefined) {
  return publicPath(role === "Admin" ? "/admin/" : "/profil/");
}

export function saveToken(token: string, role?: string) {
  localStorage.setItem(TOKEN_KEY, token);
  if (role) localStorage.setItem(ROLE_KEY, role);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ROLE_KEY);
}

export function isAdmin(user: SessionUser | null) {
  return user?.role === "Admin";
}

export async function api<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  if (demoMode) return (await demoCall(path, init)) as T;

  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = auth ? readToken() : null;
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (!response.ok) {
    let message = "Заявката не мина.";
    try {
      const body = (await response.json()) as { message?: string };
      if (body.message) message = body.message;
    } catch {
      /* empty body */
    }
    throw new Error(message);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export function login(email: string, password: string) {
  return api<AuthResponse>(
    "/api/auth/login",
    {
      method: "POST",
      body: JSON.stringify({ email, password }),
    },
    false,
  );
}

export function register(name: string, email: string, password: string) {
  return api<AuthResponse>(
    "/api/auth/register",
    {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    },
    false,
  );
}

export function currentUser() {
  return api<SessionUser>("/api/auth/me");
}
