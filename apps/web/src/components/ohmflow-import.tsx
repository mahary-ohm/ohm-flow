"use client";

import { useState, type ChangeEvent } from "react";
import { FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import { readSheet } from "read-excel-file/browser";
import { IMPORT_MAX_TICKETS, parseReclamationFlux, RECLAMATION_FLUX_SHEET, type ReclamationFluxResult, type SheetCell } from "@ohmflow/shared";
import { errorMessage } from "../lib/api";
import type { CategoryOption, CellOption } from "./ohmflow-types";

const energyLabels = { ELEC: "Électricité", GAZ: "Gaz" } as const;
const PREVIEW_ROWS = 20;

type Props = {
  api: <T>(path: string, init?: RequestInit) => Promise<T>;
  cells: CellOption[];
  categories: CategoryOption[];
  /** Appelé après un import réussi (rafraîchit les listes et ouvre la liste des tickets). */
  onImported: () => void | Promise<void>;
};

/** Import de l'onglet RECLAMATION FLUX : lecture dans le navigateur, aperçu, puis création des tickets. */
export function ReclamationFluxImport({ api, cells, categories, onImported }: Props) {
  const [fileName, setFileName] = useState("");
  const [result, setResult] = useState<ReclamationFluxResult | null>(null);
  const [readError, setReadError] = useState("");
  const [reading, setReading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [cellId, setCellId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");

  const subcategories = categories.find((category) => category.id === categoryId)?.subcategories.filter((item) => item.isActive) ?? [];
  const tickets = result?.tickets ?? [];
  const eldCount = tickets.filter((ticket) => ticket.eld).length;
  const tooMany = tickets.length > IMPORT_MAX_TICKETS;
  const canImport = Boolean(tickets.length && cellId && categoryId && !tooMany && !importing);

  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setFileName(file.name);
    setResult(null);
    setReadError("");
    setReading(true);
    try {
      const rows = (await readSheet(file, RECLAMATION_FLUX_SHEET)) as SheetCell[][];
      setResult(parseReclamationFlux(rows));
    } catch (e) {
      setReadError(
        e instanceof Error && e.name === "SheetNotFoundError"
          ? `Onglet « ${RECLAMATION_FLUX_SHEET} » introuvable dans ce fichier.`
          : errorMessage(e, "Lecture du fichier impossible. Vérifiez qu’il s’agit d’un fichier Excel (.xlsx)."),
      );
    } finally {
      setReading(false);
    }
  }

  async function importTickets() {
    if (!canImport) return;
    setImporting(true);
    try {
      const data = await api<{ created: number; duplicates: number }>("/tickets/import", {
        method: "POST",
        body: JSON.stringify({
          cellId,
          categoryId,
          subcategoryId: subcategoryId || null,
          tickets: tickets.map(({ title, description, energyType, pdlPce, contractReference, customerReference, importKey }) => ({
            title, description, energyType, pdlPce, contractReference, customerReference, importKey,
          })),
        }),
      });
      const plural = (n: number) => (n > 1 ? "s" : "");
      const duplicates = data.duplicates ? `${data.duplicates} ligne${plural(data.duplicates)} déjà importée${plural(data.duplicates)} ignorée${plural(data.duplicates)}.` : undefined;
      if (data.created) toast.success(`${data.created} ticket${plural(data.created)} créé${plural(data.created)}.`, { description: duplicates });
      else toast.info("Aucun nouveau ticket : toutes les lignes ont déjà été importées.");
      setResult(null);
      setFileName("");
      if (data.created) await onImported();
    } catch (e) {
      toast.error("Import impossible", { description: errorMessage(e, "Erreur inattendue") });
    } finally {
      setImporting(false);
    }
  }

  return (
    <>
      <div className="page-head">
        <div>
          <div className="eyebrow">IMPORT DE TICKETS</div>
          <h1 className="page-title">Import RECLAMATION FLUX</h1>
          <p className="page-subtitle">
            Chargez le fichier verif_adresse.xlsx : chaque ligne de l’onglet « {RECLAMATION_FLUX_SHEET} » dont la colonne « ELD ou non »
            est renseignée devient un ticket, créé à votre nom.
          </p>
        </div>
      </div>

      <section className="panel form-panel" style={{ marginBottom: 14 }}>
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="import-file">Fichier Excel</label>
            <label className="button button-secondary" htmlFor="import-file" style={{ width: "fit-content", cursor: "pointer" }}>
              <FileSpreadsheet />
              {reading ? "Lecture…" : fileName ? "Choisir un autre fichier" : "Choisir le fichier .xlsx"}
            </label>
            <input id="import-file" type="file" accept=".xlsx" hidden onChange={(event) => void readFile(event)} disabled={reading || importing} />
            {fileName && <span className="activity-meta">{fileName}</span>}
            {readError && <span className="field-error">{readError}</span>}
          </div>
          <div className="field">
            <label htmlFor="import-cell">Cellule des tickets</label>
            <select id="import-cell" className="control" value={cellId} onChange={(event) => setCellId(event.target.value)}>
              <option value="">Choisir une cellule</option>
              {cells.map((cell) => (
                <option key={cell.id} value={cell.id}>
                  {cell.service.name} › {cell.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="import-category">Catégorie</label>
            <select
              id="import-category"
              className="control"
              value={categoryId}
              onChange={(event) => {
                setCategoryId(event.target.value);
                setSubcategoryId("");
              }}
            >
              <option value="">Choisir une catégorie</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          {subcategories.length > 0 && (
            <div className="field">
              <label htmlFor="import-subcategory">Sous-catégorie (facultative)</label>
              <select id="import-subcategory" className="control" value={subcategoryId} onChange={(event) => setSubcategoryId(event.target.value)}>
                <option value="">Aucune</option>
                {subcategories.map((subcategory) => (
                  <option key={subcategory.id} value={subcategory.id}>
                    {subcategory.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        {result && (
          <div className="form-actions" style={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <span className="activity-meta">
              {tickets.length} ligne{tickets.length > 1 ? "s" : ""} à importer ({eldCount} ELD, {tickets.length - eldCount} non ELD)
              {result.skipped.length > 0 && ` · ${result.skipped.length} ignorée${result.skipped.length > 1 ? "s" : ""} (colonne « ELD ou non » vide ou non reconnue)`}
              {tooMany && ` · au plus ${IMPORT_MAX_TICKETS} lignes par import`}
            </span>
            <button className="button button-primary" disabled={!canImport} onClick={() => void importTickets()}>
              <Upload />
              {importing ? "Import en cours…" : `Créer ${tickets.length} ticket${tickets.length > 1 ? "s" : ""}`}
            </button>
          </div>
        )}
      </section>

      {result && tickets.length > 0 && (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Aperçu</h2>
              <div className="panel-note">
                {tickets.length > PREVIEW_ROWS ? `${PREVIEW_ROWS} premières lignes sur ${tickets.length}. ` : ""}
                Les lignes déjà importées lors d’un précédent import seront ignorées.
              </div>
            </div>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Ligne</th>
                  <th>Titre</th>
                  <th>ELD</th>
                  <th>Énergie</th>
                  <th>CT / CM</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                {tickets.slice(0, PREVIEW_ROWS).map((ticket) => (
                  <tr key={ticket.row}>
                    <td className="muted">{ticket.row}</td>
                    <td style={{ whiteSpace: "normal", minWidth: 240 }}><strong>{ticket.title}</strong></td>
                    <td>{ticket.eld ? "ELD" : "Non ELD"}</td>
                    <td>{ticket.energyType ? energyLabels[ticket.energyType] : "—"}</td>
                    <td className="muted">
                      {ticket.contractReference ?? "—"}
                      <br />
                      {ticket.customerReference ?? "—"}
                    </td>
                    <td className="muted" style={{ whiteSpace: "pre-line", minWidth: 320 }}>{ticket.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
