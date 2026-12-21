import { describe, expect, it } from "vitest";
import { statusTransitions } from "@ohmflow/shared";
import { buildTicketListWhere, ticketVisibilityScope } from "./ticket-scope.js";

const user = { id: "user-1", role: "USER" as const, cellId: "cell-1" };
const agent = { id: "agent-1", role: "AGENT" as const, cellId: null };
const admin = { id: "admin-1", role: "ADMIN" as const, cellId: null };

describe("périmètre de visibilité des tickets", () => {
  it("conserve le périmètre quand une recherche est appliquée", () => {
    const where = buildTicketListWhere(user, { q: "imprimante" });
    expect(where.AND).toEqual(expect.arrayContaining([ticketVisibilityScope(user)]));
    expect(where.OR).toBeUndefined();
  });

  it("conserve le périmètre de l'agent avec recherche, statut et disponibilité", () => {
    const where = buildTicketListWhere(agent, { q: "TCK", status: "OPEN", available: true });
    const conditions = where.AND as unknown[];
    expect(conditions[0]).toEqual(ticketVisibilityScope(agent));
    expect(conditions).toContainEqual({ status: "OPEN" });
    expect(conditions).toContainEqual({ OR: [{ assigneeId: null }, { assigneeId: "agent-1" }] });
    expect(conditions).toHaveLength(4);
  });

  it("permet à l'agent de voir les tickets qu'il a créés", () => {
    expect(ticketVisibilityScope(agent).OR).toContainEqual({ creatorId: "agent-1" });
  });

  it("ne restreint l'administrateur qu'aux tickets non supprimés", () => {
    expect(ticketVisibilityScope(admin)).toEqual({ deletedAt: null });
  });

  it("masque les tickets supprimés pour tous les rôles, même avec des filtres", () => {
    for (const someone of [user, agent, admin]) {
      expect(ticketVisibilityScope(someone)).toMatchObject({ deletedAt: null });
      expect(buildTicketListWhere(someone, { q: "TCK", status: "OPEN" }).AND).toContainEqual(expect.objectContaining({ deletedAt: null }));
    }
  });
});

describe("transitions de statut", () => {
  it("ne propose jamais de transition vers le statut courant", () => {
    for (const [from, targets] of Object.entries(statusTransitions)) expect(targets).not.toContain(from);
  });
});

describe("filtre par intervalle de dates de création", () => {
  it("inclut le jour de début et le jour de fin entiers", () => {
    const conditions = buildTicketListWhere(admin, { from: "2026-12-01", to: "2026-12-15" }).AND as unknown[];
    expect(conditions).toContainEqual({ createdAt: { gte: new Date(2026, 11, 1) } });
    expect(conditions).toContainEqual({ createdAt: { lt: new Date(2026, 11, 16) } });
  });

  it("accepte une seule borne et passe correctement au mois suivant", () => {
    const conditions = buildTicketListWhere(user, { to: "2026-12-31" }).AND as unknown[];
    expect(conditions).toContainEqual({ createdAt: { lt: new Date(2027, 0, 1) } });
    expect(conditions).not.toContainEqual(expect.objectContaining({ createdAt: expect.objectContaining({ gte: expect.anything() }) }));
    expect(conditions[0]).toEqual(ticketVisibilityScope(user));
  });
});
