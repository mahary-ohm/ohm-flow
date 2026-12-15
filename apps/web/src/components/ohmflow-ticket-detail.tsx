"use client";

import { useState, type Dispatch, type FormEvent, type ReactElement, type SetStateAction } from "react";
import { ArrowLeft, Check, Clock3, MessageSquareText, Paperclip, Pencil, Settings2, Trash2 } from "lucide-react";
import { AttachmentList, AttachmentPicker } from "./ohmflow-attachments";
import { statusTransitions, type TicketStatus } from "@ohmflow/shared";
import { DetailValue } from "./ohmflow-admin";
import { ConfirmDialog } from "./ohmflow-confirm-dialog";
import type { CategoryOption, TicketDetail, TicketEditForm, User, View } from "./ohmflow-types";

export type { TicketEditForm };

type AgentOption = { id: string; firstName: string; lastName: string; role: User["role"] };

export type TicketDetailViewProps = {
  user: User;
  detail: TicketDetail;
  labels: Record<TicketStatus, string>;
  Status: ({ status }: { status: TicketStatus }) => ReactElement;
  ticketCanBeEdited: boolean;
  ticketEditMode: boolean;
  setTicketEditMode: (value: boolean) => void;
  ticketEditOptionsLoading: boolean;
  ticketEditForm: TicketEditForm;
  setTicketEditForm: Dispatch<SetStateAction<TicketEditForm>>;
  ticketCells: { id: string; name: string; service: { name: string } }[];
  ticketCategories: CategoryOption[];
  ticketGrds: { id: string; name: string }[];
  saveTicketEdit: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  beginTicketEdit: () => void | Promise<void>;
  claimTicket: () => void | Promise<void>;
  /** Navigue vers un écran (l'adresse change, le ticket se ferme). */
  goTo: (view: View) => void;
  busy: boolean;
  comment: string;
  setComment: (value: string) => void;
  addComment: () => void | Promise<void>;
  agentsLoading: boolean;
  eligibleAgents: AgentOption[];
  agentsLoadError: string;
  selectedAgent: string;
  setSelectedAgent: (value: string) => void;
  assignTicket: () => void | Promise<void>;
  changeStatus: (status: TicketStatus) => void | Promise<void>;
  deleteTicket: () => Promise<boolean>;
  newFiles: File[];
  setNewFiles: (files: File[]) => void;
  addAttachments: () => void | Promise<void>;
  dateShort: (value: string) => string;
};

export function TicketDetailView(props: TicketDetailViewProps) {
  const {
    user, detail, labels, Status, ticketCanBeEdited, ticketEditMode,
    setTicketEditMode, ticketEditOptionsLoading, ticketEditForm,
    setTicketEditForm, ticketCells, ticketCategories, ticketGrds, saveTicketEdit,
    beginTicketEdit, claimTicket, goTo, busy, comment,
    setComment, addComment, agentsLoading, eligibleAgents, agentsLoadError,
    selectedAgent, setSelectedAgent, assignTicket, changeStatus, deleteTicket, dateShort,
    newFiles, setNewFiles, addAttachments,
  } = props;
  // Mêmes droits que l'API : agents et administrateurs, ou l'utilisateur créateur du ticket.
  const canAttach = user.role !== "USER" || detail.creator.id === user.id;
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Sous-catégories actives de la catégorie choisie ; celle déjà enregistrée reste proposée même désactivée.
  const editSubcategoryOptions = (() => {
    const active =
      ticketCategories
        .find((category) => category.id === ticketEditForm.categoryId)
        ?.subcategories.filter((subcategory) => subcategory.isActive) ?? [];
    const current = detail.subcategory;
    const keepCurrent = current && ticketEditForm.categoryId === detail.categoryId && !active.some((item) => item.id === current.id);
    return keepCurrent ? [...active, current] : active;
  })();

  // Même règle que l'API : pour clôturer, il faut avoir commenté depuis le dernier changement de statut
  // (normalement le passage en « Résolu »). L'historique est trié par date croissante.
  const lastStatusChange = detail.statusHistory.at(-1)?.createdAt;
  const hasClosingComment = detail.comments.some(
    (entry) =>
      entry.author.id === user.id &&
      (!lastStatusChange || new Date(entry.createdAt) > new Date(lastStatusChange)),
  );

  const statusOption = (status: TicketStatus) => {
    const blocked = status === "CLOSED" && !hasClosingComment;
    return (
      <option key={status} value={status} disabled={blocked}>
        {labels[status]}
        {blocked ? " (commentaire requis)" : ""}
      </option>
    );
  };

  const closingHint = (canBeClosed: boolean) =>
    canBeClosed && !hasClosingComment ? (
      <span className="activity-meta">
        Pour clôturer ce ticket, ajoutez d’abord un commentaire dans l’historique.
      </span>
    ) : null;

  async function confirmDelete() {
    const deleted = await deleteTicket();
    setConfirmDeleteOpen(false);
    // Le résultat est notifié par un toast ; en cas de succès, retour à la liste des tickets.
    if (deleted) goTo("tickets");
  }

  return (
    <>
{detail && (
            <>
              <div className="page-head">
                <div>
                  <div className="eyebrow">
                    {detail.cell.service.name.toUpperCase()} ·{" "}
                    {detail.cell.name.toUpperCase()}
                  </div>
                  <h1 className="page-title">{detail.title}</h1>
                  <p className="page-subtitle">
                    {detail.reference} · Créé le {dateShort(detail.createdAt)}
                  </p>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  {ticketCanBeEdited && !ticketEditMode && (
                    <button
                      className="button button-secondary"
                      onClick={() => void beginTicketEdit()}
                    >
                      <Pencil />
                      Modifier mon ticket
                    </button>
                  )}
                  <button
                    className="button button-secondary"
                    onClick={() => goTo(user.role === "AGENT" ? "agents" : "tickets")}
                  >
                    <ArrowLeft />
                    Retour
                  </button>
                  {user.role === "AGENT" && !detail.assignee && (
                    <button
                      className="button button-primary"
                      disabled={busy}
                      onClick={claimTicket}
                    >
                      <Check />
                      Prendre en charge
                    </button>
                  )}
                  {user.role === "ADMIN" && (
                    <button
                      className="button button-danger"
                      disabled={busy}
                      onClick={() => setConfirmDeleteOpen(true)}
                    >
                      <Trash2 />
                      Supprimer
                    </button>
                  )}
                </div>
              </div>
              <div className="ticket-layout">
                <div>
                  <section className="panel">
                    <div className="panel-head">
                      <div>
                        <h2 className="panel-title">
                          Description de la demande
                        </h2>
                        <div className="panel-note">
                          Informations transmises par le demandeur
                        </div>
                      </div>
                      <Status status={detail.status} />
                    </div>
                    {ticketEditMode ? (
                      <form onSubmit={saveTicketEdit} className="form-panel">
                        <div className="form-grid">
                          <div className="field full">
                            <label htmlFor="edit-ticket-title">Objet</label>
                            <input
                              id="edit-ticket-title"
                              className="control"
                              minLength={3}
                              maxLength={160}
                              required
                              value={ticketEditForm.title}
                              onChange={(event) =>
                                setTicketEditForm({
                                  ...ticketEditForm,
                                  title: event.target.value,
                                })
                              }
                            />
                          </div>
                          <div className="field full">
                            <label htmlFor="edit-ticket-description">Description</label>
                            <textarea
                              id="edit-ticket-description"
                              className="control"
                              minLength={10}
                              maxLength={10000}
                              required
                              value={ticketEditForm.description}
                              onChange={(event) =>
                                setTicketEditForm({
                                  ...ticketEditForm,
                                  description: event.target.value,
                                })
                              }
                            />
                          </div>
                          <div className="field">
                            <label htmlFor="edit-ticket-cell">Cellule concernée</label>
                            <select
                              id="edit-ticket-cell"
                              className="control"
                              required
                              value={ticketEditForm.cellId}
                              disabled={ticketEditOptionsLoading}
                              onChange={(event) =>
                                setTicketEditForm({
                                  ...ticketEditForm,
                                  cellId: event.target.value,
                                })
                              }
                            >
                              <option value="">Choisir une cellule</option>
                              {ticketCells.map((cell) => (
                                <option key={cell.id} value={cell.id}>
                                  {cell.service.name} · {cell.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="field">
                            <label htmlFor="edit-ticket-category">Catégorie</label>
                            <select
                              id="edit-ticket-category"
                              className="control"
                              required
                              value={ticketEditForm.categoryId}
                              disabled={ticketEditOptionsLoading}
                              onChange={(event) =>
                                setTicketEditForm({
                                  ...ticketEditForm,
                                  categoryId: event.target.value,
                                  // Les sous-catégories dépendent de la catégorie.
                                  subcategoryId: "",
                                })
                              }
                            >
                              <option value="">Choisir une catégorie</option>
                              {ticketCategories.map((category) => (
                                <option key={category.id} value={category.id}>
                                  {category.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="field">
                            <label htmlFor="edit-ticket-subcategory">Sous-catégorie (facultative)</label>
                            <select
                              id="edit-ticket-subcategory"
                              className="control"
                              value={ticketEditForm.subcategoryId}
                              disabled={ticketEditOptionsLoading || !editSubcategoryOptions.length}
                              onChange={(event) =>
                                setTicketEditForm({
                                  ...ticketEditForm,
                                  subcategoryId: event.target.value,
                                })
                              }
                            >
                              <option value="">
                                {editSubcategoryOptions.length ? "Aucune sous-catégorie" : "Pas de sous-catégorie pour cette catégorie"}
                              </option>
                              {editSubcategoryOptions.map((subcategory) => (
                                <option key={subcategory.id} value={subcategory.id}>
                                  {subcategory.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="field">
                            <label htmlFor="edit-ticket-energy">Type d’énergie (facultatif)</label>
                            <select
                              id="edit-ticket-energy"
                              className="control"
                              value={ticketEditForm.energyType}
                              onChange={(event) =>
                                setTicketEditForm({
                                  ...ticketEditForm,
                                  energyType: event.target.value as TicketEditForm["energyType"],
                                })
                              }
                            >
                              <option value="">Non précisé</option>
                              <option value="ELEC">Électricité (ELEC)</option>
                              <option value="GAZ">Gaz (GAZ)</option>
                            </select>
                          </div>
                          <div className="field">
                            <label htmlFor="edit-ticket-grd">GRD (facultatif)</label>
                            <select
                              id="edit-ticket-grd"
                              className="control"
                              value={ticketEditForm.grdId}
                              disabled={ticketEditOptionsLoading}
                              onChange={(event) =>
                                setTicketEditForm({
                                  ...ticketEditForm,
                                  grdId: event.target.value,
                                })
                              }
                            >
                              <option value="">Aucun GRD</option>
                              {ticketGrds.map((grd) => (
                                <option key={grd.id} value={grd.id}>
                                  {grd.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="field">
                            <label htmlFor="edit-ticket-pdl-pce">PDL / PCE (facultatif)</label>
                            <input
                              id="edit-ticket-pdl-pce"
                              className="control"
                              maxLength={50}
                              value={ticketEditForm.pdlPce}
                              onChange={(event) =>
                                setTicketEditForm({
                                  ...ticketEditForm,
                                  pdlPce: event.target.value,
                                })
                              }
                            />
                          </div>
                          <div className="field">
                            <label htmlFor="edit-ticket-haulogy">N° ticket Haulogy (facultatif)</label>
                            <input
                              id="edit-ticket-haulogy"
                              className="control"
                              maxLength={50}
                              value={ticketEditForm.haulogyTicketNumber}
                              onChange={(event) =>
                                setTicketEditForm({
                                  ...ticketEditForm,
                                  haulogyTicketNumber: event.target.value,
                                })
                              }
                            />
                          </div>
                          <div className="field">
                            <label htmlFor="edit-ticket-contract-ref">Référence contrat CT (facultatif)</label>
                            <input
                              id="edit-ticket-contract-ref"
                              className="control"
                              maxLength={50}
                              value={ticketEditForm.contractReference}
                              onChange={(event) =>
                                setTicketEditForm({
                                  ...ticketEditForm,
                                  contractReference: event.target.value,
                                })
                              }
                            />
                          </div>
                          <div className="field">
                            <label htmlFor="edit-ticket-customer-ref">Référence client CM (facultatif)</label>
                            <input
                              id="edit-ticket-customer-ref"
                              className="control"
                              maxLength={50}
                              value={ticketEditForm.customerReference}
                              onChange={(event) =>
                                setTicketEditForm({
                                  ...ticketEditForm,
                                  customerReference: event.target.value,
                                })
                              }
                            />
                          </div>
                        </div>
                        <div className="form-actions">
                          <button
                            type="button"
                            className="button button-secondary"
                            onClick={() => setTicketEditMode(false)}
                          >
                            Annuler
                          </button>
                          <button
                            className="button button-primary"
                            disabled={busy || ticketEditOptionsLoading}
                          >
                            {busy ? "Enregistrement…" : "Enregistrer"}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="ticket-description">{detail.description}</div>
                    )}
                  </section>
                  <section className="panel" style={{ marginTop: 15 }}>
                    <div className="panel-head">
                      <div>
                        <h2 className="panel-title">
                          Pièces jointes{detail.attachments.length ? ` (${detail.attachments.length})` : ""}
                        </h2>
                        <div className="panel-note">Fichiers transmis avec la demande et pendant son traitement</div>
                      </div>
                      <Paperclip size={16} color="#78857c" />
                    </div>
                    <div className="detail-meta" style={{ display: "grid", gap: 14 }}>
                      <AttachmentList ticketId={detail.id} attachments={detail.attachments} dateShort={dateShort} />
                      {canAttach && (
                        <div style={{ display: "grid", gap: 10, borderTop: "1px solid #eff2ee", paddingTop: 14 }}>
                          <AttachmentPicker files={newFiles} onChange={setNewFiles} disabled={busy} />
                          {newFiles.length > 0 && (
                            <div>
                              <button className="button button-primary" disabled={busy} onClick={() => void addAttachments()}>
                                <Paperclip />
                                {busy ? "Envoi…" : `Joindre ${newFiles.length > 1 ? `les ${newFiles.length} fichiers` : "le fichier"}`}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </section>
                  <section className="panel" style={{ marginTop: 15 }}>
                    <div className="panel-head">
                      <div>
                        <h2 className="panel-title">Historique</h2>
                        <div className="panel-note">
                          Suivi des changements et actions
                        </div>
                      </div>
                      <Clock3 size={16} color="#78857c" />
                    </div>
                    <div className="detail-meta">
                      {detail.statusHistory.map((entry) => (
                        <div className="history-item" key={entry.id}>
                          <div className="history-dot" />
                          <div className="history-line">
                            <strong>
                              {entry.actor.firstName} {entry.actor.lastName}
                            </strong>{" "}
                            {entry.from
                              ? `a changé le statut en ${labels[entry.to]}`
                              : "a créé le ticket"}
                            {entry.comment && (
                              <div className="muted">{entry.comment}</div>
                            )}
                            <div className="activity-meta">
                              {new Intl.DateTimeFormat("fr-FR", {
                                dateStyle: "medium",
                                timeStyle: "short",
                              }).format(new Date(entry.createdAt))}
                            </div>
                          </div>
                        </div>
                      ))}
                      {detail.comments.map((entry) => (
                        <div className="history-item" key={entry.id}>
                          <div
                            className="history-dot"
                            style={{ background: "#91a7b3" }}
                          />
                          <div className="history-line">
                            <strong>
                              {entry.author.firstName} {entry.author.lastName}
                            </strong>{" "}
                            a commenté
                            <div style={{ marginTop: 4 }}>{entry.content}</div>
                            <div className="activity-meta">
                              {new Intl.DateTimeFormat("fr-FR", {
                                dateStyle: "medium",
                                timeStyle: "short",
                              }).format(new Date(entry.createdAt))}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                    {(user.role === "AGENT" || user.role === "ADMIN") && (
                      <div className="comment-box">
                        <textarea
                          className="control"
                          aria-label="Ajouter un commentaire"
                          placeholder="Ajouter une note de traitement…"
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                        />
                        <button
                          className="button button-primary"
                          aria-label="Envoyer le commentaire"
                          disabled={busy || !comment.trim()}
                          onClick={addComment}
                        >
                          <MessageSquareText />
                        </button>
                      </div>
                    )}
                  </section>
                </div>
                <aside>
                  <section className="panel">
                    <div className="panel-head">
                      <h2 className="panel-title">Détails</h2>
                      <Settings2 size={16} color="#78857c" />
                    </div>
                    <div className="detail-meta">
                      <DetailValue
                        label="Statut"
                        value={<Status status={detail.status} />}
                      />
                      <DetailValue label="Référence" value={detail.reference} />
                      <DetailValue
                        label="Créateur"
                        value={`${detail.creator.firstName} ${detail.creator.lastName}`}
                      />
                      <DetailValue
                        label="Agent responsable"
                        value={
                          detail.assignee
                            ? `${detail.assignee.firstName} ${detail.assignee.lastName}`
                            : "Non attribué"
                        }
                      />
                      <DetailValue label="Cellule" value={detail.cell.name} />
                      <DetailValue
                        label="Catégorie"
                        value={detail.category?.name ?? "Sans catégorie"}
                      />
                      <DetailValue
                        label="Sous-catégorie"
                        value={detail.subcategory?.name ?? "Aucune"}
                      />
                      <DetailValue
                        label="Type d’énergie"
                        value={detail.energyType === "ELEC" ? "Électricité (ELEC)" : detail.energyType === "GAZ" ? "Gaz (GAZ)" : "Non précisé"}
                      />
                      <DetailValue label="GRD"value={detail.grd?.name ?? "Non renseigné"} />
                      <DetailValue label="PDL / PCE" value={detail.pdlPce ?? "Non renseigné"} />
                      <DetailValue
                        label="N° ticket Haulogy"
                        value={detail.haulogyTicketNumber ?? "Non renseigné"}
                      />
                      <DetailValue label="Référence contrat (CT)" value={detail.contractReference ?? "Non renseignée"} />
                      <DetailValue label="Référence client (CM)" value={detail.customerReference ?? "Non renseignée"} />
                      <DetailValue
                        label="Service"
                        value={detail.cell.service.name}
                      />
                      <DetailValue
                        label="Résolu le"
                        value={detail.resolvedAt ? dateShort(detail.resolvedAt) : "Non résolu"}
                      />
                      <DetailValue
                        label="Dernière mise à jour"
                        value={dateShort(detail.updatedAt)}
                      />
                      {user.role === "ADMIN" && (
                        <div
                          style={{ paddingTop: 13, display: "grid", gap: 8 }}
                        >
                          <label className="field">
                            <span className="detail-label">
                              AFFECTER À UN AGENT OU UN ADMINISTRATEUR
                            </span>
                            <select
                              className="control"
                              value={selectedAgent}
                              disabled={agentsLoading || eligibleAgents.length === 0}
                              onChange={(e) => setSelectedAgent(e.target.value)}
                            >
                              <option value="">
                                {agentsLoading
                                  ? "Chargement des agents…"
                                  : "Choisir un agent ou un administrateur…"}
                              </option>
                              {(["AGENT", "ADMIN"] as const).map((role) => {
                                const people = eligibleAgents.filter((person) => person.role === role);
                                if (!people.length) return null;
                                return (
                                  <optgroup
                                    key={role}
                                    label={role === "AGENT" ? `Agents de la cellule ${detail.cell.name}` : "Administrateurs"}
                                  >
                                    {people.map((person) => (
                                      <option key={person.id} value={person.id}>
                                        {person.firstName} {person.lastName}
                                        {person.id === user.id ? " (moi)" : ""}
                                        {detail.assignee?.id === person.id ? " (actuel)" : ""}
                                      </option>
                                    ))}
                                  </optgroup>
                                );
                              })}
                            </select>
                          </label>
                          {agentsLoadError ? (
                            <span className="field-error">{agentsLoadError}</span>
                          ) : !agentsLoading && !eligibleAgents.some((person) => person.role === "AGENT") ? (
                            <span className="activity-meta">
                              Aucun agent actif n’est autorisé pour la cellule {detail.cell.name}.
                              Vous pouvez affecter un administrateur, ou vérifier les cellules de traitement dans la fiche utilisateur de l’agent.
                            </span>
                          ) : null}
                          <button
                            className="button button-secondary"
                            disabled={busy || !selectedAgent}
                            onClick={assignTicket}
                          >
                            Confirmer l’affectation
                          </button>
                        </div>
                      )}
                      {user.role === "AGENT" &&
                        detail.assignee?.id === user.id && (
                          <div
                            style={{ paddingTop: 14, display: "grid", gap: 8 }}
                          >
                            <label className="field">
                              <span className="detail-label">
                                FAIRE ÉVOLUER LE TICKET
                              </span>
                              <select
                                className="control"
                                value=""
                                disabled={busy}
                                onChange={(e) =>
                                  e.target.value &&
                                  void changeStatus(
                                    e.target.value as TicketStatus,
                                  )
                                }
                              >
                                <option value="">Choisir une action…</option>
                                {(detail.status === "IN_PROGRESS"
                                  ? ["WAITING", "RESOLVED"]
                                  : detail.status === "WAITING"
                                    ? ["IN_PROGRESS", "RESOLVED", "OPEN"]
                                    : detail.status === "RESOLVED"
                                      ? ["CLOSED", "IN_PROGRESS"]
                                      : detail.status === "CLOSED"
                                        ? ["IN_PROGRESS"]
                                        : ["IN_PROGRESS"]
                                ).map((status) => statusOption(status as TicketStatus))}
                              </select>
                            </label>
                            {closingHint(detail.status === "RESOLVED")}
                          </div>
                        )}
                      {user.role === "ADMIN" && (
                        <div
                          style={{ paddingTop: 13, display: "grid", gap: 8 }}
                        >
                          <label className="field">
                            <span className="detail-label">
                              MODIFIER LE STATUT
                            </span>
                            <select
                              className="control"
                              value=""
                              disabled={busy}
                              onChange={(e) =>
                                e.target.value &&
                                void changeStatus(
                                  e.target.value as TicketStatus,
                                )
                              }
                            >
                              <option value="">Choisir une action…</option>
                              {statusTransitions[detail.status].map(statusOption)}
                            </select>
                          </label>
                          {closingHint(statusTransitions[detail.status].includes("CLOSED"))}
                        </div>
                      )}
                    </div>
                  </section>
                </aside>
              </div>
              {user.role === "ADMIN" && (
                <ConfirmDialog
                  open={confirmDeleteOpen}
                  title="Supprimer ce ticket ?"
                  confirmLabel="Supprimer le ticket"
                  busyLabel="Suppression…"
                  busy={busy}
                  onConfirm={() => void confirmDelete()}
                  onCancel={() => setConfirmDeleteOpen(false)}
                >
                  <p>
                    <strong>{detail.reference}</strong> · {detail.title}
                  </p>
                  <p>
                    Le ticket ne sera plus affiché pour personne. Il reste conservé en base avec son
                    historique et ses commentaires.
                  </p>
                </ConfirmDialog>
              )}
            </>
          )}

    </>
  );
}
