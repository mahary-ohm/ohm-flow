"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "../lib/api";
import type { SortOrder, TicketSort } from "@ohmflow/shared";
import type { Ticket, View } from "../components/ohmflow-types";

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 220;

export type DateRange = { from: string; to: string };
export type TicketSorting = { sort: TicketSort; order: SortOrder };
export const DEFAULT_SORTING: TicketSorting = { sort: "reference", order: "desc" };

/** Liste paginée des tickets avec recherche, filtre de statut et intervalle de dates. */
export function useTicketList(userId: string | undefined, view: View, onError: (message: string) => void) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  /** Intervalle de création (AAAA-MM-JJ, bornes incluses) ; vide = sans limite. */
  const [dateRange, setDateRange] = useState<DateRange>({ from: "", to: "" });
  /** Tri de la liste : par référence décroissante par défaut. */
  const [sorting, setSorting] = useState<TicketSorting>(DEFAULT_SORTING);

  const reload = useCallback(async () => {
    // Intervalle inversé en cours de saisie : on garde la liste actuelle plutôt que d'afficher une erreur.
    if (dateRange.from && dateRange.to && dateRange.from > dateRange.to) return;
    const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE), sort: sorting.sort, order: sorting.order });
    if (search.trim()) params.set("q", search.trim());
    if (statusFilter) params.set("status", statusFilter);
    if (dateRange.from) params.set("from", dateRange.from);
    if (dateRange.to) params.set("to", dateRange.to);
    // Vue agents : tickets libres ou déjà attribués à l'agent, filtrés côté serveur
    // pour que la pagination et le total restent exacts.
    if (view === "agents") params.set("available", "true");
    const data = await api<{ items: Ticket[]; total: number }>(`/tickets?${params}`);
    setTickets(data.items);
    setTotal(data.total);
  }, [page, search, statusFilter, dateRange, sorting, view]);

  // Un seul chargement (avec anti-rebond pour la saisie) pour tous les critères de liste.
  useEffect(() => {
    if (!userId) return;
    const timer = setTimeout(() => {
      reload().catch((e: unknown) => onError(errorMessage(e, "Erreur")));
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [userId, reload, onError]);

  // Tout changement de critère ramène à la première page.
  const changeSearch = useCallback((value: string) => {
    setSearch(value);
    setPage(1);
  }, []);
  const changeStatusFilter = useCallback((value: string) => {
    setStatusFilter(value);
    setPage(1);
  }, []);

  const changeDateRange = useCallback((value: DateRange) => {
    setDateRange(value);
    setPage(1);
  }, []);

  const changeSorting = useCallback((value: TicketSorting) => {
    setSorting(value);
    setPage(1);
  }, []);

  return { tickets, total, page, setPage, search, changeSearch, statusFilter, changeStatusFilter, dateRange, changeDateRange, sorting, changeSorting, reload };
}
