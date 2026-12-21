import type { Prisma } from "@prisma/client";
import type { Role, TicketStatus } from "@ohmflow/shared";

type ScopeUser = { id: string; role: Role; cellId: string | null };

/** Exclut les tickets supprimés logiquement par un administrateur (conservés en base). */
export const notDeleted = { deletedAt: null } as const satisfies Prisma.TicketWhereInput;

/** Tickets visibles par l'utilisateur selon son rôle. Les tickets supprimés ne sont visibles par personne. */
export function ticketVisibilityScope(user: ScopeUser): Prisma.TicketWhereInput {
  if (user.role === "ADMIN") return { ...notDeleted };
  if (user.role === "USER") return { ...notDeleted, OR: [{ cellId: user.cellId ?? "" }, { creatorId: user.id }] };
  return { ...notDeleted, OR: [{ cell: { agents: { some: { agentId: user.id } } } }, { assigneeId: user.id }, { creatorId: user.id }] };
}

/** Minuit (heure locale du serveur) du jour AAAA-MM-JJ. */
function startOfDay(day: string) {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
}

/**
 * Filtre de liste. Chaque critère est combiné dans un AND explicite afin qu'aucun
 * filtre (recherche, disponibilité) ne puisse écraser le périmètre de visibilité.
 */
export function buildTicketListWhere(
  user: ScopeUser,
  query: { q?: string; status?: TicketStatus; available?: boolean; from?: string; to?: string },
): Prisma.TicketWhereInput {
  const conditions: Prisma.TicketWhereInput[] = [ticketVisibilityScope(user)];
  if (query.status) conditions.push({ status: query.status });
  // Intervalle de création, bornes incluses ; les jours sont ceux du fuseau du serveur.
  if (query.from) conditions.push({ createdAt: { gte: startOfDay(query.from) } });
  if (query.to) {
    const end = startOfDay(query.to);
    end.setDate(end.getDate() + 1);
    conditions.push({ createdAt: { lt: end } });
  }
  if (query.q) {
    conditions.push({
      OR: [
        { reference: { contains: query.q, mode: "insensitive" } },
        { title: { contains: query.q, mode: "insensitive" } },
        { pdlPce: { contains: query.q, mode: "insensitive" } },
        { haulogyTicketNumber: { contains: query.q, mode: "insensitive" } },
        { contractReference: { contains: query.q, mode: "insensitive" } },
        { customerReference: { contains: query.q, mode: "insensitive" } },
      ],
    });
  }
  if (query.available) conditions.push({ OR: [{ assigneeId: null }, { assigneeId: user.id }] });
  return { AND: conditions };
}
