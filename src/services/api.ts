/**
 * Camada HTTP base.
 *
 * Todas as chamadas de rede passam por aqui.
 * - Se `VITE_API_URL` estiver definida, usa a API real automaticamente.
 * - Defina `VITE_USE_MOCKS=true` explicitamente para forçar mocks localmente.
 */

import { supabase } from "../lib/supabase";

const rawApiUrl = (import.meta.env["VITE_API_URL"] as string | undefined)?.trim();
const isBrowserNonLocalhost =
  typeof window !== "undefined" &&
  window.location.hostname !== "localhost" &&
  window.location.hostname !== "127.0.0.1";
const isLocalApiUrl = Boolean(
  rawApiUrl && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(rawApiUrl),
);
const hasUsableApiUrl = Boolean(rawApiUrl) && !(isBrowserNonLocalhost && isLocalApiUrl);

let baseUrl = hasUsableApiUrl ? rawApiUrl! : "/api";
if (baseUrl.endsWith("/")) baseUrl = baseUrl.slice(0, -1);
if (baseUrl.startsWith("http") && !baseUrl.endsWith("/api")) {
  baseUrl += "/api";
}
export const API_BASE_URL: string = baseUrl;

// Usa mocks quando VITE_USE_MOCKS=true ou quando nenhuma API remota utilizável está configurada.
const explicitMocks = import.meta.env["VITE_USE_MOCKS"] as string | undefined;
export const USE_MOCKS: boolean = explicitMocks === "true" || !hasUsableApiUrl;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
}

export async function apiRequest<T>(
  path: string,
  { body, headers, ...init }: RequestOptions = {},
): Promise<T> {
  let response: Response;

  try {
    let token: string | undefined;
    if (supabase) {
      try {
        const { data } = await supabase.auth.getSession();
        token = data.session?.access_token;
      } catch {
        token = undefined;
      }
    }

    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(headers ?? {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor.", 0);
  }

  if (!response.ok) {
    throw new ApiError(`A requisição falhou (${response.status}).`, response.status);
  }

  const payload = (await response.json()) as { data?: T } | T;
  if (payload && typeof payload === "object" && "data" in payload) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

/** Simula latência de rede enquanto usamos mocks. */
export function delay<T>(value: T, ms = 450): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}
