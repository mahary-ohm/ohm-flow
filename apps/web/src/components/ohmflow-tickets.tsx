import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpDown, BriefcaseBusiness, Filter, Search } from "lucide-react";
import { type ReactElement, type ReactNode } from "react";
import { type TicketSort, type TicketStatus } from "@ohmflow/shared";
import type { Ticket, User } from "./ohmflow-types";
import { DEFAULT_SORTING, type DateRange, type TicketSorting } from "../hooks/use-ticket-list";

const sortLabels: Record<TicketSort, string> = {
  reference: "Référence",
  createdAt: "Date de création",
  updatedAt: "Date de mise à jour",
};
export type { Ticket, User };

const shortDate = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric" });

export function Empty({ title, text }: { title: string; text?: string }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <BriefcaseBusiness size={16} />
      </div>
      <strong>{title}</strong>
      {text && <div style={{ marginTop: 5 }}>{text}</div>}
    </div>
  );
}

export function DetailValue({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="detail-row">
      <div className="detail-label">{label}</div>
      <div className="detail-value">{value}</div>
    </div>
  );
}

export function TicketTable({
  tickets,
  onOpen,
  labels,
  Status,
  Empty,
  sorting,
  onSort,
}: {
  tickets: Ticket[];
  onOpen: (ticket: Ticket) => void;
  labels: Record<TicketStatus, string>;
  Status: ({ status }: { status: TicketStatus }) => ReactElement;
  Empty: ({ title, text }: { title: string; text?: string }) => ReactElement;
  /** Tri courant : sans lui (ex. tableau de bord), les en-têtes ne sont pas cliquables. */
  sorting?: TicketSorting;
  onSort?: (value: TicketSorting) => void;
}) {
  /** En-tête de colonne triable : un clic sur la colonne active inverse le sens, sinon trie en décroissant. */
  const sortHeader = (field: TicketSort, label: string) => {
    if (!sorting || !onSort) return <th>{label}</th>;
    const active = sorting.sort === field;
    const ascending = active && sorting.order === "asc";
    const Icon = !active ? ArrowUpDown : ascending ? ArrowUp : ArrowDown;
    return (
      <th aria-sort={active ? (ascending ? "ascending" : "descending") : "none"}>
        <button
          type="button"
          className={`sort-header${active ? " active" : ""}`}
          title={`Trier par ${sortLabels[field].toLowerCase()}`}
          onClick={() => onSort({ sort: field, order: active && !ascending ? "asc" : "desc" })}
        >
          {label}
          <Icon size={12} />
        </button>
      </th>
    );
  };

  if (!tickets.length) {
    return (
      <Empty
        title="Aucun ticket à afficher"
        text="Les demandes correspondant à vos critères apparaîtront ici."
      />
    );
  }

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {sortHeader("reference", "Référence")}
            <th>Demande</th>
            <th>Catégorie</th>
            <th>Cellule</th>
            <th>Demandeur</th>
            <th>Responsable</th>
            <th>Statut</th>
            {sortHeader("createdAt", "Créé le")}
            {sortHeader("updatedAt", "Mis à jour")}
            <th>Résolu le</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {tickets.map((ticket) => (
            <tr key={ticket.id}>
              <td>
                <button
                  className="table-link ref"
                  onClick={() => onOpen(ticket)}
                >
                  {ticket.reference}
                </button>
              </td>
              <td>
                <div className="ticket-title" title={ticket.title}>
                  {ticket.title}
                </div>
              </td>
              <td>
                {ticket.category?.name ?? "—"}
                {ticket.subcategory && <span className="muted"> › {ticket.subcategory.name}</span>}
              </td>
              <td>
                {ticket.cell.name}
                <div className="activity-meta">{ticket.cell.service.name}</div>
              </td>
              <td>
                {ticket.creator.firstName} {ticket.creator.lastName}
              </td>
              <td className="muted">
                {ticket.assignee
                  ? `${ticket.assignee.firstName} ${ticket.assignee.lastName}`
                  : "—"}
              </td>
              <td>
                <Status status={ticket.status} />
              </td>
              <td>{shortDate.format(new Date(ticket.createdAt))}</td>
              <td>{shortDate.format(new Date(ticket.updatedAt))}</td>
              <td className={ticket.resolvedAt ? undefined : "muted"}>
                {ticket.resolvedAt ? shortDate.format(new Date(ticket.resolvedAt)) : "—"}
              </td>
              <td>
                <button
                  className="table-link"
                  title="Ouvrir le ticket"
                  aria-label={`Ouvrir ${ticket.reference}`}
                  onClick={() => onOpen(ticket)}
                >
                  <ArrowRight size={15} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function TicketFilters({
  search,
  setSearch,
  status,
  setStatus,
  dateRange,
  setDateRange,
  setSorting,
  labels,
}: {
  search: string;
  setSearch: (value: string) => void;
  status: string;
  setStatus: (value: string) => void;
  /** Intervalle de création (AAAA-MM-JJ, bornes incluses). */
  dateRange: DateRange;
  setDateRange: (value: DateRange) => void;
  /** Utilisé par « Réinitialiser » pour revenir au tri par défaut (le tri se choisit dans les en-têtes du tableau). */
  setSorting: (value: TicketSorting) => void;
  labels: Record<TicketStatus, string>;
}) {
  const rangeInverted = Boolean(dateRange.from && dateRange.to && dateRange.from > dateRange.to);
  return (
    <div className="panel" style={{ marginBottom: 13 }}>
      <div className="filter-bar">
        <div className="search-field">
          <Search />
          <input
            className="control"
            placeholder="Rechercher une référence ou une demande…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="control"
          aria-label="Filtrer par statut"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">Tous les statuts</option>
          {Object.entries(labels).map(([key, label]) => (
            <option value={key} key={key}>
              {label}
            </option>
          ))}
        </select>
        <div className="date-range" role="group" aria-label="Date de création">
          <label htmlFor="filter-from">Du</label>
          <input
            id="filter-from"
            type="date"
            className="control"
            value={dateRange.from}
            max={dateRange.to || undefined}
            onChange={(e) => setDateRange({ ...dateRange, from: e.target.value })}
          />
          <label htmlFor="filter-to">au</label>
          <input
            id="filter-to"
            type="date"
            className="control"
            value={dateRange.to}
            min={dateRange.from || undefined}
            onChange={(e) => setDateRange({ ...dateRange, to: e.target.value })}
          />
        </div>
        {rangeInverted && <span className="field-error">La date de début doit précéder la date de fin.</span>}
        <button
          className="button button-secondary"
          onClick={() => {
            setSearch("");
            setStatus("");
            setDateRange({ from: "", to: "" });
            setSorting(DEFAULT_SORTING);
          }}
        >
          <Filter />
          Réinitialiser
        </button>
      </div>
    </div>
  );
}

export function Pagination({
  page,
  total,
  onPage,
}: {
  page: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / 20));
  return (
    <div className="pagination">
      <span>
        Affichage de {total ? (page - 1) * 20 + 1 : 0} à {Math.min(page * 20, total)} sur {total} résultats
      </span>
      <div className="page-buttons">
        <button
          aria-label="Page précédente"
          disabled={page <= 1}
          onClick={() => onPage(Math.max(1, page - 1))}
        >
          <ArrowLeft size={13} />
        </button>
        <button className="active">{page}</button>
        <button
          aria-label="Page suivante"
          disabled={page >= pages}
          onClick={() => onPage(Math.min(pages, page + 1))}
        >
          <ArrowRight size={13} />
        </button>
      </div>
    </div>
  );
}

