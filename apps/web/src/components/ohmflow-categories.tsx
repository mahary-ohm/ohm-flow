import { Pencil, Plus } from "lucide-react";
import { useState, type KeyboardEvent } from "react";
import { useReferenceList, type ReferenceItem } from "../hooks/use-reference-list";
import type { ApiClient } from "../lib/api";
import { Empty } from "./ohmflow-tickets";
import { AdminTicketSubcategories } from "./ohmflow-subcategories";

const messages = {
  loadError: "Chargement des catégories impossible",
  created: "La catégorie a été créée.",
  createError: "Création de la catégorie impossible",
  deactivated: "La catégorie a été désactivée.",
  updated: "La catégorie a été modifiée.",
  reactivated: "La catégorie a été réactivée.",
  updateError: "Modification de la catégorie impossible",
};

export function AdminTicketCategories({ api }: { api: ApiClient }) {
  const {
    items, name, setName, description, setDescription, error, success, busy,
    create: createCategory, toggle: toggleCategory, update: updateCategory, reload,
  } = useReferenceList(api, "/ticket-categories", messages);
  // Catégorie en cours de modification (une seule à la fois).
  const [editing, setEditing] = useState<{ item: ReferenceItem; name: string; description: string } | null>(null);
  const canSave = Boolean(editing && editing.name.trim().length >= 2 && !busy);

  const saveEdit = async () => {
    if (!editing || !canSave) return;
    if (await updateCategory(editing.item, editing)) setEditing(null);
  };
  // Entrée enregistre, Échap annule (pas de <form> possible autour d'une ligne de tableau).
  const editKeys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') void saveEdit();
    if (event.key === 'Escape') setEditing(null);
  };

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">PARAMÈTRES DES TICKETS</div>
          <h1 className="page-title">Catégories de tickets</h1>
          <p className="page-subtitle">Définissez les catégories proposées lors de la création d’un ticket.</p>
        </div>
        <button className="button button-primary" onClick={() => document.getElementById('category-name')?.focus()}>
          <Plus />
          Nouvelle catégorie
        </button>
      </div>
      {error && <div className="error-banner">{error}</div>}
      {success && <div className="success-banner">{success}</div>}
      <section className="panel form-panel" style={{ marginBottom: 14 }}>
        <form onSubmit={createCategory}>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="category-name">Nom de la catégorie</label>
              <input id="category-name" className="control" minLength={2} maxLength={80} required placeholder="Ex. Accès, Facturation, Incident technique" value={name} onChange={(event) => setName(event.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="category-description">Description (facultative)</label>
              <input id="category-description" className="control" maxLength={500} placeholder="Courte indication pour les utilisateurs" value={description} onChange={(event) => setDescription(event.target.value)} />
            </div>
          </div>
          <div className="form-actions">
            <button className="button button-primary" disabled={busy || name.trim().length < 2}>
              <Plus />
              {busy ? 'Création…' : 'Créer la catégorie'}
            </button>
          </div>
        </form>
      </section>
      <section className="panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">Catégories disponibles</h2>
            <div className="panel-note">Les catégories désactivées restent associées aux tickets existants.</div>
          </div>
        </div>
        {!items.length ? (
          <Empty title="Aucune catégorie" text="Créez une catégorie pour la proposer lors de la création des tickets." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Description</th>
                  <th>État</th>
                  <th>Modification</th>
                  <th>Activation</th>
                </tr>
              </thead>
              <tbody>
                {items.map((category) =>
                  editing?.item.id === category.id ? (
                    <tr key={category.id}>
                      <td>
                        <input
                          className="control"
                          aria-label="Nom de la catégorie"
                          autoFocus
                          maxLength={80}
                          value={editing.name}
                          onChange={(event) => setEditing({ ...editing, name: event.target.value })}
                          onKeyDown={editKeys}
                        />
                      </td>
                      <td>
                        <input
                          className="control"
                          aria-label="Description de la catégorie"
                          maxLength={500}
                          placeholder="Description (facultative)"
                          value={editing.description}
                          onChange={(event) => setEditing({ ...editing, description: event.target.value })}
                          onKeyDown={editKeys}
                          style={{ width: '100%', minWidth: 220 }}
                        />
                      </td>
                      <td>
                        <span className={`status ${category.isActive ? 'status-RESOLVED' : 'status-CLOSED'}`}>{category.isActive ? 'Active' : 'Désactivée'}</span>
                      </td>
                      <td>
                        <button className="table-link" disabled={!canSave} onClick={() => void saveEdit()}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
                        <button className="table-link" style={{ color: '#68756d' }} onClick={() => setEditing(null)}>Annuler</button>
                      </td>
                      <td>
                        <button className="table-link" onClick={() => void toggleCategory(category)}>{category.isActive ? 'Désactiver' : 'Réactiver'}</button>
                      </td>
                    </tr>
                  ) : (
                    <tr key={category.id}>
                      <td><strong>{category.name}</strong></td>
                      <td className="muted">{category.description || '—'}</td>
                      <td>
                        <span className={`status ${category.isActive ? 'status-RESOLVED' : 'status-CLOSED'}`}>{category.isActive ? 'Active' : 'Désactivée'}</span>
                      </td>
                      <td>
                        <button
                          className="table-link"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}
                          onClick={() => setEditing({ item: category, name: category.name, description: category.description ?? '' })}
                        >
                          <Pencil size={11} style={{ flex: 'none' }} />
                          Modifier
                        </button>
                      </td>
                      <td>
                        <button className="table-link" onClick={() => void toggleCategory(category)}>{category.isActive ? 'Désactiver' : 'Réactiver'}</button>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <AdminTicketSubcategories api={api} categories={items} reload={reload} />
    </>
  );
}
