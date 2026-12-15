import { describe, expect, it } from "vitest";
import { ImportTicketsSchema, parseReclamationFlux, type SheetCell } from "@ohmflow/shared";

const header: SheetCell[] = [
  "Date d'ajout", "Nom de'expert", "Référence client", "Référence contrat", "le PDL / PCE", "Gaz / Elec",
  "ELD ou non", "Ville", "Description du cas", "action attendu", "Traiter ou non", "Constatation",
  "Date d'envoie du ticket", "date traitement fini",
];
const row = (overrides: Record<number, SheetCell>): SheetCell[] => header.map((_, index) => overrides[index] ?? null);

describe("import RECLAMATION FLUX", () => {
  it("n'importe que les lignes dont la colonne « ELD ou non » est renseignée", () => {
    const result = parseReclamationFlux([
      header,
      row({ 3: "CT-1", 6: "ELD" }),
      row({ 3: "CT-2", 6: " Non " }),
      row({ 3: "CT-3", 6: "oui" }),
      row({ 3: "CT-4" }),
      row({ 3: "CT-5", 6: "peut-être" }),
      row({}),
    ]);
    expect(result.tickets.map((ticket) => [ticket.row, ticket.eld])).toEqual([[2, true], [3, false], [4, true]]);
    expect(result.skipped.map((skip) => skip.row)).toEqual([5, 6]);
  });

  it("concatène toutes les colonnes renseignées dans la description et remplit les champs du ticket", () => {
    const [ticket] = parseReclamationFlux([
      header,
      row({
        0: new Date(Date.UTC(2026, 1, 23)), 1: "Johary", 2: "CM-123", 3: "CT-456", 4: "PDL : 1954 1533948403",
        5: "Eletricicté", 6: "ELD", 8: "Absence d'index\r\nstatut bloqué", 9: "Intégration des flux", 10: "KO",
        12: "demande flux C15",
      }),
    ]).tickets;
    expect(ticket.description).toBe([
      "Import RECLAMATION FLUX (ligne 2)",
      "Date d'ajout : 23/02/2026",
      "Expert : Johary",
      "Référence client (CM) : CM-123",
      "Référence contrat (CT) : CT-456",
      "PDL / PCE : 19541533948403",
      "Énergie : Eletricicté",
      "ELD : ELD",
      "Description du cas : Absence d'index\nstatut bloqué",
      "Action attendue : Intégration des flux",
      "Traité ou non : KO",
      "Date d'envoi du ticket : demande flux C15",
    ].join("\n"));
    expect(ticket).toMatchObject({
      title: "Réclamation flux ELD – 19541533948403 – Absence d'index",
      energyType: "ELEC",
      pdlPce: "19541533948403",
      contractReference: "CT-456",
      customerReference: "CM-123",
    });
  });

  it("reconnaît le gaz, les PDL numériques et produit une clé stable indépendante du numéro de ligne", () => {
    const line = row({ 3: "CT-9", 4: 72603354100077, 5: "  GAZ ", 6: "non", 8: "Flux en quarantaine" });
    const first = parseReclamationFlux([header, line]).tickets[0];
    const moved = parseReclamationFlux([header, row({ 3: "CT-0", 6: "ELD" }), line]).tickets[1];
    expect(first.energyType).toBe("GAZ");
    expect(first.pdlPce).toBe("72603354100077");
    expect(moved.importKey).toBe(first.importKey);
  });

  it("refuse un onglet sans les colonnes attendues", () => {
    expect(() => parseReclamationFlux([["Nom", "Prénom"]])).toThrow(/ELD ou non/i);
  });

  it("valide le corps de l'import", () => {
    const tickets = parseReclamationFlux([header, row({ 3: "CT-1", 6: "ELD" })]).tickets;
    expect(ImportTicketsSchema.safeParse({ cellId: "c", categoryId: "k", tickets }).success).toBe(true);
    expect(ImportTicketsSchema.safeParse({ cellId: "c", categoryId: "k", tickets: [] }).success).toBe(false);
  });
});
