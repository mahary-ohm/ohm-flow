import { describe, expect, it } from "vitest";
import { ATTACHMENT_MAX_SIZE, attachmentError, ChangeStatusSchema, CreateGrdSchema, CreateTicketCategorySchema, CreateTicketSchema, CreateTicketSubcategorySchema, TicketQuerySchema, UpdateTicketSchema } from "@ohmflow/shared";

describe("validation des contrats de tickets", () => {
  it("refuse les tickets trop courts", () => {
    expect(CreateTicketSchema.safeParse({ title: "ok", description: "short" }).success).toBe(false);
  });
  it("exige une cellule choisie pour créer le ticket", () => {
    expect(CreateTicketSchema.safeParse({ title: "Demande valide", description: "Description suffisamment longue", categoryId: "category-1", grdId: "grd-1" }).success).toBe(false);
    expect(CreateTicketSchema.safeParse({ title: "Demande valide", description: "Description suffisamment longue", cellId: "cell-1", categoryId: "category-1", grdId: "grd-1" }).success).toBe(true);
  });
  it("exige une catégorie choisie pour créer le ticket", () => {
    expect(CreateTicketSchema.safeParse({ title: "Demande valide", description: "Description suffisamment longue", cellId: "cell-1", grdId: "grd-1" }).success).toBe(false);
    expect(CreateTicketSchema.safeParse({ title: "Demande valide", description: "Description suffisamment longue", cellId: "cell-1", categoryId: "category-1", grdId: "grd-1" }).success).toBe(true);
  });
  it("accepte GRD, PDL/PCE, numéro Haulogy, références CT et CM facultatifs", () => {
    const base = { title: "Demande valide", description: "Description suffisamment longue", cellId: "cell-1", categoryId: "category-1" };
    const minimal = CreateTicketSchema.parse(base);
    expect(minimal.grdId).toBeNull();
    expect(minimal.contractReference).toBeNull();
    expect(minimal.customerReference).toBeNull();
    expect(CreateTicketSchema.parse({ ...base, grdId: "" }).grdId).toBeNull();
    const parsed = CreateTicketSchema.parse({ ...base, grdId: "grd-1", pdlPce: "  ", haulogyTicketNumber: " HAU-123 ", contractReference: " CT-42 ", customerReference: "" });
    expect(parsed.grdId).toBe("grd-1");
    expect(parsed.pdlPce).toBeNull();
    expect(parsed.haulogyTicketNumber).toBe("HAU-123");
    expect(parsed.contractReference).toBe("CT-42");
    expect(parsed.customerReference).toBeNull();
    expect(CreateTicketSchema.safeParse({ ...base, contractReference: "x".repeat(51) }).success).toBe(false);
    expect(minimal.energyType).toBeNull();
    expect(CreateTicketSchema.parse({ ...base, energyType: "" }).energyType).toBeNull();
    expect(CreateTicketSchema.parse({ ...base, energyType: "GAZ" }).energyType).toBe("GAZ");
    expect(CreateTicketSchema.safeParse({ ...base, energyType: "FIOUL" }).success).toBe(false);
  });
  it("accepte une sous-catégorie facultative, vide enregistrée comme null", () => {
    const base = { title: "Demande valide", description: "Description suffisamment longue", cellId: "cell-1", categoryId: "category-1", grdId: "grd-1" };
    expect(CreateTicketSchema.parse(base).subcategoryId).toBeNull();
    expect(CreateTicketSchema.parse({ ...base, subcategoryId: "" }).subcategoryId).toBeNull();
    expect(CreateTicketSchema.parse({ ...base, subcategoryId: "sub-1" }).subcategoryId).toBe("sub-1");
    expect(UpdateTicketSchema.parse({ ...base, subcategoryId: "", version: 1 }).subcategoryId).toBeNull();
  });
  it("exige une catégorie et un nom valide pour une sous-catégorie", () => {
    expect(CreateTicketSubcategorySchema.safeParse({ name: "Résiliation" }).success).toBe(false);
    expect(CreateTicketSubcategorySchema.safeParse({ name: "R", categoryId: "category-1" }).success).toBe(false);
    expect(CreateTicketSubcategorySchema.safeParse({ name: "Résiliation", categoryId: "category-1" }).success).toBe(true);
  });
  it("filtre les pièces jointes par type et par taille", () => {
    expect(attachmentError({ name: "Rapport.PDF", size: 1000 })).toBeNull();
    expect(attachmentError({ name: "page.html", size: 1000 })).toMatch(/non autorisé/);
    expect(attachmentError({ name: "sans-extension", size: 1000 })).toMatch(/non autorisé/);
    expect(attachmentError({ name: "gros.pdf", size: ATTACHMENT_MAX_SIZE + 1 })).toMatch(/dépasse/);
    expect(attachmentError({ name: "vide.txt", size: 0 })).toMatch(/vide/);
  });
  it("valide le nom de GRD administrateur", () => {
    expect(CreateGrdSchema.safeParse({ name: "E" }).success).toBe(false);
    expect(CreateGrdSchema.safeParse({ name: "Enedis" }).success).toBe(true);
  });
  it("valide le nom de catégorie administrateur", () => {
    expect(CreateTicketCategorySchema.safeParse({ name: "A" }).success).toBe(false);
    expect(CreateTicketCategorySchema.safeParse({ name: "Incident technique" }).success).toBe(true);
  });
  it("exige une version et des champs valides pour modifier un ticket", () => {
    const update = { title: "Demande mise à jour", description: "Description suffisamment longue", cellId: "cell-1", categoryId: "category-1", grdId: "grd-1", version: 2 };
    expect(UpdateTicketSchema.safeParse(update).success).toBe(true);
    expect(UpdateTicketSchema.safeParse({ ...update, version: 0 }).success).toBe(false);
  });
  it("applique la pagination par defaut et la borne maximale", () => {
    expect(TicketQuerySchema.parse({}).pageSize).toBe(20);
    expect(TicketQuerySchema.safeParse({ pageSize: 101 }).success).toBe(false);
    expect(TicketQuerySchema.parse({})).toMatchObject({ sort: "reference", order: "desc" });
    expect(TicketQuerySchema.parse({ sort: "createdAt", order: "asc" })).toMatchObject({ sort: "createdAt", order: "asc" });
    expect(TicketQuerySchema.safeParse({ sort: "title" }).success).toBe(false);
    expect(TicketQuerySchema.safeParse({ order: "up" }).success).toBe(false);
    expect(TicketQuerySchema.safeParse({ from: "2026-12-01", to: "2026-12-01" }).success).toBe(true);
    expect(TicketQuerySchema.safeParse({ from: "2026-12-02", to: "2026-12-01" }).success).toBe(false);
    expect(TicketQuerySchema.safeParse({ from: "01/12/2026" }).success).toBe(false);
    expect(TicketQuerySchema.safeParse({ to: "2026-13-45" }).success).toBe(false);
  });
  it("exige une version pour eviter les mises a jour concurrentes silencieuses", () => {
    expect(ChangeStatusSchema.safeParse({ status: "RESOLVED" }).success).toBe(false);
  });
});
