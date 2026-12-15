/**
 * Import de l'onglet « RECLAMATION FLUX » du fichier verif_adresse.xlsx.
 *
 * Chaque ligne du tableur devient un ticket : toutes les colonnes renseignées sont
 * concaténées dans la description, et les références (CM, CT, PDL/PCE, énergie)
 * alimentent aussi les champs dédiés du ticket. Seules les lignes dont la colonne
 * « ELD ou non » est renseignée (ELD / oui / non) sont importées.
 */

export const RECLAMATION_FLUX_SHEET = "RECLAMATION FLUX";
export const IMPORT_MAX_TICKETS = 2000;

/** Valeur d'une cellule telle que lue dans le tableur. */
export type SheetCell = string | number | boolean | Date | null | undefined;

type Column =
  | "addedAt" | "expert" | "customerReference" | "contractReference" | "pdlPce" | "energy"
  | "eld" | "city" | "caseDescription" | "expectedAction" | "processed" | "finding"
  | "ticketSentAt" | "processedAt";

/** Colonnes connues : en-tête attendu (normalisé, sans accents ni casse) et libellé dans la description. */
const COLUMNS: { key: Column; header: string; label: string }[] = [
  { key: "addedAt", header: "date d'ajout", label: "Date d'ajout" },
  { key: "expert", header: "nom de'expert", label: "Expert" },
  { key: "customerReference", header: "reference client", label: "Référence client (CM)" },
  { key: "contractReference", header: "reference contrat", label: "Référence contrat (CT)" },
  { key: "pdlPce", header: "le pdl / pce", label: "PDL / PCE" },
  { key: "energy", header: "gaz / elec", label: "Énergie" },
  { key: "eld", header: "eld ou non", label: "ELD" },
  { key: "city", header: "ville", label: "Ville" },
  { key: "caseDescription", header: "description du cas", label: "Description du cas" },
  { key: "expectedAction", header: "action attendu", label: "Action attendue" },
  { key: "processed", header: "traiter ou non", label: "Traité ou non" },
  { key: "finding", header: "constatation", label: "Constatation" },
  { key: "ticketSentAt", header: "date d'envoie du ticket", label: "Date d'envoi du ticket" },
  { key: "processedAt", header: "date traitement fini", label: "Date de fin de traitement" },
];
const DATE_COLUMNS = new Set<Column>(["addedAt", "ticketSentAt", "processedAt"]);
/** Colonnes indispensables pour reconnaître le fichier. */
const REQUIRED_COLUMNS: Column[] = ["eld", "contractReference", "caseDescription"];

/** Ticket prêt à être envoyé à l'API d'import. */
export type ImportedTicket = {
  /** Numéro de la ligne dans le tableur (1 = en-tête). */
  row: number;
  title: string;
  description: string;
  energyType: "ELEC" | "GAZ" | null;
  pdlPce: string | null;
  contractReference: string | null;
  customerReference: string | null;
  /** Identifie la ligne d'un import à l'autre pour ne pas la créer deux fois. */
  importKey: string;
  eld: boolean;
};

export type ReclamationFluxResult = {
  tickets: ImportedTicket[];
  /** Lignes ignorées car la colonne « ELD ou non » est vide ou non reconnue. */
  skipped: { row: number; reason: string }[];
};

const normalize = (value: string) =>
  value.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

const pad = (n: number) => String(n).padStart(2, "0");
/** Les dates du tableur sont lues à minuit UTC : on les formate en UTC pour ne pas changer de jour. */
const formatDate = (date: Date) => `${pad(date.getUTCDate())}/${pad(date.getUTCMonth() + 1)}/${date.getUTCFullYear()}`;

/** Texte d'une cellule, sans espaces superflus ; "" si vide. */
function cellText(value: SheetCell, asDate = false): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? "" : formatDate(value);
  if (typeof value === "number") {
    // Date restée sous forme de numéro de série Excel (jours depuis le 30/12/1899).
    if (asDate && value > 20000 && value < 80000) return formatDate(new Date(Date.UTC(1899, 11, 30) + value * 86400000));
    return String(value);
  }
  return String(value).replace(/\r\n?/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

/** Champ court du ticket (≤ 50 caractères) ; null s'il est vide ou trop long (il reste dans la description). */
const shortField = (value: string) => (value && value.length <= 50 ? value : null);

function parseEld(value: string): boolean | null {
  const v = normalize(value);
  if (v === "eld" || v === "oui") return true;
  if (v === "non" || v === "non eld") return false;
  return null;
}

function parseEnergy(value: string): "ELEC" | "GAZ" | null {
  const v = normalize(value);
  if (v.startsWith("gaz")) return "GAZ";
  if (v.startsWith("el")) return "ELEC";
  return null;
}

/** Retire un éventuel préfixe « PDL : » / « PCE : » et les espaces. */
const cleanPdlPce = (value: string) => value.replace(/^(pdl|pce)\s*:?\s*/i, "").replace(/\s+/g, "");

/** Position de chaque colonne connue d'après la ligne d'en-tête. */
function locateColumns(header: SheetCell[]) {
  const positions = new Map<Column, number>();
  header.forEach((cell, index) => {
    const column = COLUMNS.find((candidate) => candidate.header === normalize(cellText(cell)));
    if (column && !positions.has(column.key)) positions.set(column.key, index);
  });
  return positions;
}

/**
 * Transforme les lignes de l'onglet (en-tête compris) en tickets à importer.
 * Lève une erreur si l'en-tête ne correspond pas au fichier attendu.
 */
export function parseReclamationFlux(rows: SheetCell[][]): ReclamationFluxResult {
  const positions = locateColumns(rows[0] ?? []);
  const missing = REQUIRED_COLUMNS.filter((key) => !positions.has(key));
  if (missing.length) {
    const labels = missing.map((key) => `« ${COLUMNS.find((column) => column.key === key)!.header} »`).join(", ");
    throw new Error(`Colonnes introuvables dans l'onglet ${RECLAMATION_FLUX_SHEET} : ${labels}`);
  }

  const tickets: ImportedTicket[] = [];
  const skipped: ReclamationFluxResult["skipped"] = [];
  rows.slice(1).forEach((cells, index) => {
    const row = index + 2;
    const values = Object.fromEntries(
      COLUMNS.map(({ key }) => {
        const position = positions.get(key);
        return [key, position === undefined ? "" : cellText(cells[position], DATE_COLUMNS.has(key))];
      }),
    ) as Record<Column, string>;
    if (COLUMNS.every(({ key }) => !values[key])) return; // ligne vide : ignorée sans la signaler

    const eld = parseEld(values.eld);
    if (eld === null) {
      skipped.push({ row, reason: values.eld ? `valeur « ${values.eld} » non reconnue dans « ELD ou non »` : "colonne « ELD ou non » vide" });
      return;
    }

    const pdlPce = cleanPdlPce(values.pdlPce);
    const lines = [`Import ${RECLAMATION_FLUX_SHEET} (ligne ${row})`];
    for (const { key, label } of COLUMNS) {
      const value = key === "eld" ? (eld ? "ELD" : "Non ELD") : key === "pdlPce" ? pdlPce : values[key];
      if (value) lines.push(`${label} : ${value}`);
    }
    const identifier = pdlPce || values.contractReference || values.customerReference || `ligne ${row}`;
    const summary = values.caseDescription.split("\n")[0];
    const title = `Réclamation flux ${eld ? "ELD" : "non ELD"} – ${identifier}${summary ? ` – ${summary}` : ""}`;

    tickets.push({
      row,
      title: title.length > 160 ? `${title.slice(0, 159)}…` : title,
      description: lines.join("\n").slice(0, 10000),
      energyType: parseEnergy(values.energy),
      pdlPce: shortField(pdlPce),
      contractReference: shortField(values.contractReference),
      customerReference: shortField(values.customerReference),
      importKey: [RECLAMATION_FLUX_SHEET, values.addedAt, values.customerReference, values.contractReference, pdlPce, values.caseDescription]
        .map(normalize)
        .join("|"),
      eld,
    });
  });
  return { tickets, skipped };
}
