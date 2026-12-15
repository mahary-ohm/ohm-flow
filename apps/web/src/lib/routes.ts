import type { Role } from "@ohmflow/shared";
import type { View } from "../components/ohmflow-types";

/** Adresse de chaque écran. Un ticket ouvert a sa propre adresse : /tickets/<id>. */
const viewPaths: Record<View, string> = {
  dashboard: "/",
  tickets: "/tickets",
  new: "/tickets/nouveau",
  import: "/tickets/import",
  agents: "/file-de-traitement",
  users: "/admin/utilisateurs",
  services: "/admin/services",
  categories: "/admin/categories",
  grds: "/admin/grd",
  profile: "/profil",
};

/** Écrans réservés à certains rôles (les autres sont ouverts à tous les utilisateurs connectés). */
const viewRoles: Partial<Record<View, Role[]>> = {
  agents: ["AGENT", "ADMIN"],
  import: ["AGENT", "ADMIN"],
  users: ["ADMIN"],
  services: ["ADMIN"],
  categories: ["ADMIN"],
  grds: ["ADMIN"],
};

export type Route = { view: View; ticketId: string | null };

export const pathForView = (view: View) => viewPaths[view];
export const pathForTicket = (ticketId: string) => `/tickets/${encodeURIComponent(ticketId)}`;

export const canOpenView = (view: View, role: Role) => viewRoles[view]?.includes(role) ?? true;

/** Écran correspondant à une adresse ; null si l'adresse est inconnue. */
export function parseRoute(pathname: string): Route | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  const view = (Object.keys(viewPaths) as View[]).find((candidate) => viewPaths[candidate] === path);
  if (view) return { view, ticketId: null };
  const ticket = /^\/tickets\/([^/]+)$/.exec(path);
  if (ticket) return { view: "tickets", ticketId: decodeURIComponent(ticket[1]) };
  return null;
}
