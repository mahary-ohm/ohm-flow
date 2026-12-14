import { BriefcaseBusiness, Check, Pencil, Plus, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useAdminServices } from "../hooks/use-admin-services";
import type { ApiClient } from "../lib/api";
import { Empty } from "./ohmflow-tickets";

export function AdminServices({ api }: { api: ApiClient }) {
  const {
    items, error, serviceName, setServiceName, cellName, setCellName,
    serviceId, setServiceId, createService, createCell, toggleCell, rename,
  } = useAdminServices(api);
  // Service ou cellule en cours de renommage (un seul à la fois).
  const [editing, setEditing] = useState<{ kind: "service" | "cell"; id: string; name: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const startEdit = (kind: "service" | "cell", item: { id: string; name: string }) => setEditing({ kind, id: item.id, name: item.name });
  const submitRename = async (event: FormEvent) => {
    event.preventDefault();
    if (!editing || editing.name.trim().length < 2) return;
    setSaving(true);
    const renamed = await rename(editing.kind, editing.id, editing.name);
    setSaving(false);
    if (renamed) setEditing(null);
  };
  const isEditing = (kind: "service" | "cell", id: string) => editing?.kind === kind && editing.id === id;

  const renameForm = (label: string) =>
    editing && (
      <form onSubmit={(event) => void submitRename(event)} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <input
          className="control"
          aria-label={label}
          autoFocus
          minLength={2}
          required
          value={editing.name}
          onChange={(event) => setEditing({ ...editing, name: event.target.value })}
          onKeyDown={(event) => event.key === 'Escape' && setEditing(null)}
          style={{ height: 30 }}
        />
        <button className="button button-primary" style={{ padding: '6px 9px' }} aria-label="Enregistrer le nom" disabled={saving || editing.name.trim().length < 2}>
          <Check />
        </button>
        <button type="button" className="button button-secondary" style={{ padding: '6px 9px' }} aria-label="Annuler la modification" onClick={() => setEditing(null)}>
          <X />
        </button>
      </form>
    );
  const [openForm, setOpenForm] = useState<"service" | "cell" | null>(null);
  const toggleForm = (form: "service" | "cell") => setOpenForm((current) => (current === form ? null : form));

  const submitService = (event: FormEvent) => {
    event.preventDefault();
    void createService();
  };
  const submitCell = (event: FormEvent) => {
    event.preventDefault();
    void createCell();
  };

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">STRUCTURE ORGANISATIONNELLE</div>
          <h1 className="page-title">Services & cellules</h1>
          <p className="page-subtitle">Organisez les équipes et leurs périmètres d’intervention.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className={`button ${openForm === 'service' ? 'button-primary' : 'button-secondary'}`}
            aria-expanded={openForm === 'service'}
            onClick={() => toggleForm('service')}
          >
            <BriefcaseBusiness />
            Nouveau service
          </button>
          <button
            className={`button ${openForm === 'cell' ? 'button-primary' : 'button-secondary'}`}
            aria-expanded={openForm === 'cell'}
            onClick={() => toggleForm('cell')}
          >
            <Plus />
            Nouvelle cellule
          </button>
        </div>
      </div>
      {error && <div className="error-banner">{error}</div>}
      {openForm === 'service' && (
        <section className="panel" style={{ marginBottom: 14 }}>
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Nouveau service</h2>
              <div className="panel-note">Un service regroupe une ou plusieurs cellules.</div>
            </div>
          </div>
          <form className="form-panel" onSubmit={submitService}>
            <div className="field">
              <label htmlFor="service-name">Nom du service</label>
              <input id="service-name" className="control" autoFocus minLength={2} required value={serviceName} onChange={(e) => setServiceName(e.target.value)} placeholder="Ex. Relation client" />
            </div>
            <div className="form-actions">
              <button type="button" className="button button-secondary" onClick={() => setOpenForm(null)}>Annuler</button>
              <button className="button button-primary" disabled={serviceName.trim().length < 2}>
                <Plus />
                Créer le service
              </button>
            </div>
          </form>
        </section>
      )}
      {openForm === 'cell' && (
        <section className="panel" style={{ marginBottom: 14 }}>
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Nouvelle cellule</h2>
              <div className="panel-note">Une cellule est rattachée à un service.</div>
            </div>
          </div>
          <form className="form-panel" onSubmit={submitCell}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="cell-service">Service de rattachement</label>
                <select id="cell-service" className="control" required value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
                  <option value="">Choisir un service</option>
                  {items.map((item) => (
                    <option value={item.id} key={item.id}>{item.name}{item.isActive ? '' : ' (inactif)'}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="cell-name">Nom de la cellule</label>
                <input id="cell-name" className="control" minLength={2} required value={cellName} onChange={(e) => setCellName(e.target.value)} placeholder="Ex. Équipe Nord" />
              </div>
            </div>
            {!items.length && (
              <p className="activity-meta">Créez d’abord un service pour pouvoir y rattacher une cellule.</p>
            )}
            <div className="form-actions">
              <button type="button" className="button button-secondary" onClick={() => setOpenForm(null)}>Annuler</button>
              <button className="button button-primary" disabled={cellName.trim().length < 2 || !serviceId}>
                <Plus />
                Créer la cellule
              </button>
            </div>
          </form>
        </section>
      )}
      <div style={{ display: 'grid', gap: 12 }}>
        {items.map((item) => (
          <section className="panel" key={item.id}>
            <div className="panel-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                <span className="metric-icon"><BriefcaseBusiness size={15} /></span>
                <div>
                  {isEditing('service', item.id) ? (
                    renameForm(`Nouveau nom du service ${item.name}`)
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <h2 className="panel-title">{item.name}</h2>
                      <button className="table-link" aria-label={`Renommer le service ${item.name}`} title="Renommer" onClick={() => startEdit('service', item)}>
                        <Pencil size={13} />
                      </button>
                    </div>
                  )}
                  <div className="panel-note">{item.cells.length} cellule{item.cells.length !== 1 ? 's' : ''}</div>
                </div>
              </div>
              <span className={`status ${item.isActive ? 'status-RESOLVED' : 'status-CLOSED'}`}>{item.isActive ? 'Actif' : 'Inactif'}</span>
            </div>
            <div className="detail-meta" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {item.cells.map((cell) => (
                <div key={cell.id} style={{ display: 'flex', alignItems: 'center', gap: 8, border: '1px solid var(--line)', borderRadius: 6, padding: '7px 9px', fontSize: 11 }}>
                  {isEditing('cell', cell.id) ? (
                    renameForm(`Nouveau nom de la cellule ${cell.name}`)
                  ) : (
                    <>
                      {cell.name}
                      <button className="table-link" aria-label={`Renommer la cellule ${cell.name}`} title="Renommer" onClick={() => startEdit('cell', cell)}>
                        <Pencil size={12} />
                      </button>
                      <button className="table-link" onClick={() => void toggleCell(cell)}>{cell.isActive ? 'Désactiver' : 'Activer'}</button>
                    </>
                  )}
                </div>
              ))}
              {!item.cells.length && <span className="muted" style={{ fontSize: 11 }}>Aucune cellule associée</span>}
            </div>
          </section>
        ))}
        {!items.length && (
          <div className="panel">
            <Empty title="Aucun service actif" text="Ajoutez un service pour commencer à organiser vos cellules." />
          </div>
        )}
      </div>
    </>
  );
}

