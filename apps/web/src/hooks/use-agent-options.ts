"use client";

import { useEffect, useState } from "react";
import type { Role } from "@ohmflow/shared";
import { api, errorMessage } from "../lib/api";
import type { AgentOption } from "../components/ohmflow-types";

type UserPage = { items: AgentOption[]; total: number; page: number };

async function fetchAllUsers(role: Role) {
  const firstPage = await api<UserPage>(`/users?role=${role}&page=1`);
  const users = [...firstPage.items];
  let currentPage = firstPage.page + 1;
  while (users.length < firstPage.total) {
    const nextPage = await api<UserPage>(`/users?role=${role}&page=${currentPage}`);
    if (!nextPage.items.length) break;
    users.push(...nextPage.items);
    currentPage += 1;
  }
  return users;
}

/**
 * Personnes affectables au ticket ouvert, pour l'affectation par un administrateur :
 * les agents actifs autorisés sur la cellule du ticket, puis les administrateurs actifs
 * (affectables à tout ticket, quelle que soit la cellule). Ne charge rien si `enabled` est faux.
 */
export function useAgentOptions(enabled: boolean, ticketId: string | undefined, cellId: string | undefined) {
  const [agents, setAgents] = useState<AgentOption[]>([]);
  const [admins, setAdmins] = useState<AgentOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!enabled || !ticketId) {
      setAgents([]);
      setAdmins([]);
      setError("");
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError("");
    Promise.all([fetchAllUsers("AGENT"), fetchAllUsers("ADMIN")])
      .then(([agentItems, adminItems]) => {
        if (cancelled) return;
        setAgents(agentItems);
        setAdmins(adminItems);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setAgents([]);
        setAdmins([]);
        setError(errorMessage(e, "Chargement des agents impossible"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, ticketId]);

  const eligibleAgents = cellId
    ? [
        ...agents.filter((agent) => agent.isActive && agent.agentCells.some((membership) => membership.cellId === cellId)),
        ...admins.filter((admin) => admin.isActive),
      ]
    : [];

  return { eligibleAgents, loading, error };
}
