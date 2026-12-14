import { Pencil, Plus } from "lucide-react";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import { errorMessage, type ApiClient } from "../lib/api";
import type { ReferenceItem } from "../hooks/use-reference-list";
import { Empty } from "./ohmflow-tickets";

type Subcategory = NonNullable<ReferenceItem["subcategories"]>[number];

/**
 * Sous-catégories de tickets (administrateur) : création rattachée à une catégorie,
 * modification du nom et de la description, activation / désactivation.
 * `categories` et `reload` viennent de la liste des catégories, qui contient les sous-catégories.
 */
export function AdminTicketSubcategories({ api, categories, reload }: { api: ApiClient; categories: ReferenceItem[]; reload: () => Promise<void> }) {
  const [categoryId, setCategoryId] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string; description: string } | null>(null);

  const rows = categories.flatMap((category) => (category.subcategories ?? []).map((subcategory) => ({ category, subcategory })));

  /** Exécute un appel d'API puis recharge la liste ; renvoie false en cas d'échec. */
  async function run(action: () => Promise<unknown>, successMessage: string, fallbackError: string) {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await action();
      await reload();
      setSuccess(successMessage);
      return true;
    } catch (e) {
      setError(errorMessage(e, fallbackError));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    const created = await run(
      () => api("/ticket-subcategories", { method: "POST", body: JSON.stringify({ categoryId, name: name.trim(), description: description.trim() || undefined }) }),
      "La sous-catégorie a été créée.",
      "Création de la sous-catégorie impossible",
    );
    if (created) {
      // La catégorie reste sélectionnée pour enchaîner plusieurs sous-catégories.
      setName("");
      setDescription("");
    }
  }

  const toggle = (subcategory: Subcategory) =>
    run(
      () => api(`/ticket-subcategories/${subcategory.id}`, { method: "PATCH", body: JSON.stringify({ isActive: !subcategory.isActive }) }),
      subcategory.isActive ? "La sous-catégorie a été désactivée." : "La sous-catégorie a été réactivée.",
      "Modification de la sous-catégorie impossible",
    );

  const canSave = Boolean(editing && editing.name.trim().length >= 2 && !busy);
  async function saveEdit() {
    if (!editing || !canSave) return;
    const saved = await run(
      () => api(`/ticket-subcategories/${editing.id}`, { method: "PATCH", body: JSON.stringify({ name: editing.name.trim(), description: editing.description.trim() || null }) }),
      "La sous-catégorie a été modifiée.",
      "Modification de la sous-catégorie impossible",
    );
    if (saved) setEditing(null);
  }
  // Entrée enregistre, Échap annule (pas de <form> possible autour d'une ligne de tableau).
  const editKeys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') void saveEdit();
    if (event.key === 'Escape') setEditing(null);
  };

  const status = (isActive: boolean) => (
    <span className={`status ${isActive ? 'status-RESOLVED' : 'status-CLOSED'}`}>{isActive ? 'Active' : 'Désactivée'}</span>
  );

  return (
    <section className="panel" style={{ marginTop: 14 }}>
      <div className="panel-head">
        <div>
          <h2 className="panel-title">Sous-catégories</h2>
          <div className="panel-note">Proposées après le choix de leur catégorie lors de la création d’un ticket. Facultatives.</div>
        </div>
      </div>
      <form className="form-panel" style={{ maxWidth: 'none' }} onSubmit={(event) => void create(event)}>
        {error && <div className="error-banner">{error}</div>}
        {success && <div className="success-banner">{success}</div>}
        <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
          <div className="field">
            <label htmlFor="subcategory-category">Catégorie</label>
            <select id="subcategory-category" className="control" required value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
              <option value="">Choisir une catégorie</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}{category.isActive ? '' : ' (désactivée)'}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="subcategory-name">Nom de la sous-catégorie</label>
            <input id="subcategory-name" className="control" minLength={2} maxLength={80} required placeholder="Ex. Mise en service, Résiliation" value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="subcategory-description">Description (facultative)</label>
            <input id="subcategory-description" className="control" maxLength={500} value={description} onChange={(event) => setDescription(event.target.value)} />
          </div>
        </div>
        <div className="form-actions">
          <button className="button button-primary" disabled={busy || !categoryId || name.trim().length < 2}>
            <Plus />
            {busy ? 'Création…' : 'Créer la sous-catégorie'}
          </button>
        </div>
      </form>
      {!rows.length ? (
        <Empty title="Aucune sous-catégorie" text="Créez une sous-catégorie pour affiner une catégorie." />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Catégorie</th>
                <th>Nom</th>
                <th>Description</th>
                <th>État</th>
                <th>Modification</th>
                <th>Activation</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ category, subcategory }) => {
                const isEditing = editing?.id === subcategory.id;
                return (
                  <tr key={subcategory.id}>
                    <td className="muted">{category.name}</td>
                    <td>
                      {isEditing ? (
                        <input className="control" aria-label="Nom de la sous-catégorie" autoFocus maxLength={80} value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} onKeyDown={editKeys} />
                      ) : (
                        <strong>{subcategory.name}</strong>
                      )}
                    </td>
                    <td className={isEditing ? undefined : 'muted'}>
                      {isEditing ? (
                        <input className="control" aria-label="Description de la sous-catégorie" maxLength={500} placeholder="Description (facultative)" value={editing.description} onChange={(event) => setEditing({ ...editing, description: event.target.value })} onKeyDown={editKeys} style={{ width: '100%', minWidth: 200 }} />
                      ) : (
                        subcategory.description || '—'
                      )}
                    </td>
                    <td>{status(subcategory.isActive)}</td>
                    <td>
                      {isEditing ? (
                        <>
                          <button className="table-link" disabled={!canSave} onClick={() => void saveEdit()}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
                          <button className="table-link" style={{ color: '#68756d' }} onClick={() => setEditing(null)}>Annuler</button>
                        </>
                      ) : (
                        <button
                          className="table-link"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 4, whiteSpace: 'nowrap' }}
                          onClick={() => setEditing({ id: subcategory.id, name: subcategory.name, description: subcategory.description ?? '' })}
                        >
                          <Pencil size={11} style={{ flex: 'none' }} />
                          Modifier
                        </button>
                      )}
                    </td>
                    <td>
                      <button className="table-link" disabled={busy} onClick={() => void toggle(subcategory)}>{subcategory.isActive ? 'Désactiver' : 'Réactiver'}</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
