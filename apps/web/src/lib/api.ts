/**
 * URL de l'API. Par défaut vide : les appels partent vers /api/v1 sur l'hôte de la page,
 * et Next.js les relaie vers l'API (voir rewrites dans next.config.ts).
 * NEXT_PUBLIC_API_URL permet encore de viser directement une API externe (CORS requis).
 */
const API = process.env.NEXT_PUBLIC_API_URL ?? "";

export type ApiClient = <T>(path: string, init?: RequestInit) => Promise<T>;

/** Adresse complète d'une ressource de l'API (liens de téléchargement des pièces jointes…). */
export const apiUrl = (path: string) => `${API}/api/v1${path}`;

/** Appel à l'API OhmFlow avec le cookie de session ; lève une Error portant le message de l'API. */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(path), {
    ...init,
    credentials: "include",
    // Content-Type JSON seulement pour un corps JSON (texte) : Fastify rejette un corps vide déclaré en JSON
    // (DELETE, POST /claim, POST /auth/logout), et un envoi de fichiers (FormData) fixe lui-même son en-tête multipart.
    headers: { ...(typeof init?.body === "string" ? { "Content-Type": "application/json" } : {}), ...init?.headers },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Erreur ${response.status}`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}
