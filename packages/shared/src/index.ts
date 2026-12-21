import { z } from "zod";

export const RoleSchema = z.enum(["ADMIN", "USER", "AGENT"]);
export const TicketStatusSchema = z.enum(["OPEN", "IN_PROGRESS", "WAITING", "RESOLVED", "CLOSED"]);
export const statusTransitions: Record<z.infer<typeof TicketStatusSchema>, z.infer<typeof TicketStatusSchema>[]> = {
  OPEN: ["IN_PROGRESS"],
  IN_PROGRESS: ["WAITING", "RESOLVED", "OPEN"],
  WAITING: ["IN_PROGRESS", "RESOLVED", "OPEN"],
  RESOLVED: ["CLOSED", "IN_PROGRESS"],
  CLOSED: ["IN_PROGRESS"],
};
/** Date du jour au format AAAA-MM-JJ (champ <input type="date">). */
const isoDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date attendue au format AAAA-MM-JJ")
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), "Date invalide");
export const TicketSortSchema = z.enum(["reference", "createdAt", "updatedAt"]);
export type TicketSort = z.infer<typeof TicketSortSchema>;
export const SortOrderSchema = z.enum(["asc", "desc"]);
export type SortOrder = z.infer<typeof SortOrderSchema>;
export const TicketQuerySchema = z
  .object({
    q: z.string().trim().max(120).optional(),
    status: TicketStatusSchema.optional(),
    available: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
    /** Tickets créés à partir de ce jour (inclus). */
    from: isoDay.optional(),
    /** Tickets créés jusqu'à ce jour (inclus). */
    to: isoDay.optional(),
    /** Champ de tri de la liste (référence par défaut). */
    sort: TicketSortSchema.default("reference"),
    /** Sens du tri (décroissant par défaut : les plus récents d'abord). */
    order: SortOrderSchema.default("desc"),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
  })
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: "La date de début doit précéder la date de fin",
    path: ["to"],
  });
/** Texte facultatif : une valeur vide est enregistrée comme null. */
const optionalReference = z.string().trim().max(50).nullish().transform((value) => value || null);
/** Sous-catégorie facultative : une valeur vide (aucun choix) est enregistrée comme null. */
const optionalSubcategory = z.string().nullish().transform((value) => value || null);
/** GRD facultatif : une valeur vide (aucun choix) est enregistrée comme null. */
const optionalGrd = z.string().nullish().transform((value) => value || null);
export const EnergyTypeSchema = z.enum(["ELEC", "GAZ"]);
/** Type d'énergie facultatif : une valeur vide (aucun choix) est enregistrée comme null. */
const optionalEnergyType = z.union([EnergyTypeSchema, z.literal("")]).nullish().transform((value) => value || null);
export const CreateTicketSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(10000),
  cellId: z.string().min(1),
  categoryId: z.string().min(1),
  subcategoryId: optionalSubcategory,
  grdId: optionalGrd,
  energyType: optionalEnergyType,
  pdlPce: optionalReference,
  haulogyTicketNumber: optionalReference,
  contractReference: optionalReference,
  customerReference: optionalReference,
});
export const CreateTicketCategorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional(),
});
export const UpdateTicketSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(10000),
  cellId: z.string().min(1),
  categoryId: z.string().min(1),
  subcategoryId: optionalSubcategory,
  grdId: optionalGrd,
  energyType: optionalEnergyType,
  pdlPce: optionalReference,
  haulogyTicketNumber: optionalReference,
  contractReference: optionalReference,
  customerReference: optionalReference,
  version: z.number().int().positive(),
});
export const CreateGrdSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional(),
});
export const UpdateGrdSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  isActive: z.boolean().optional(),
});
export const UpdateTicketCategorySchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  isActive: z.boolean().optional(),
});
export const CreateTicketSubcategorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional(),
  categoryId: z.string().min(1, "Choisissez une catégorie"),
});
export const UpdateTicketSubcategorySchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  isActive: z.boolean().optional(),
});
export const ChangeStatusSchema = z.object({
  status: TicketStatusSchema,
  comment: z.string().trim().max(2000).optional(),
  version: z.number().int().positive(),
});
export const CommentSchema = z.object({ content: z.string().trim().min(1).max(4000) });

/** Pièces jointes de ticket : règles communes à l'API et à l'interface. */
export const ATTACHMENT_MAX_SIZE = 10 * 1024 * 1024;
export const ATTACHMENT_MAX_FILES = 10;
export const ATTACHMENT_EXTENSIONS = [
  "pdf", "png", "jpg", "jpeg", "gif", "webp",
  "doc", "docx", "xls", "xlsx", "ppt", "pptx", "odt", "ods", "odp",
  "txt", "csv", "zip", "eml", "msg",
] as const;

export function attachmentExtension(fileName: string) {
  const dot = fileName.lastIndexOf(".");
  return dot === -1 ? "" : fileName.slice(dot + 1).toLowerCase();
}

/** Message d'erreur pour un fichier refusé, ou null s'il est accepté. */
export function attachmentError(file: { name: string; size: number }): string | null {
  if (!(ATTACHMENT_EXTENSIONS as readonly string[]).includes(attachmentExtension(file.name))) {
    return `« ${file.name} » : type de fichier non autorisé (${ATTACHMENT_EXTENSIONS.join(", ")})`;
  }
  if (file.size > ATTACHMENT_MAX_SIZE) return `« ${file.name} » dépasse ${ATTACHMENT_MAX_SIZE / 1024 / 1024} Mo`;
  if (file.size === 0) return `« ${file.name} » est vide`;
  return null;
}

export type Role = z.infer<typeof RoleSchema>;
export type TicketStatus = z.infer<typeof TicketStatusSchema>;
export type CreateTicketInput = z.infer<typeof CreateTicketSchema>;

export * from "./reclamation-flux";
import { IMPORT_MAX_TICKETS } from "./reclamation-flux";

/** Import en masse de tickets (onglet RECLAMATION FLUX) : cellule et catégorie communes à tous les tickets. */
export const ImportTicketsSchema = z.object({
  cellId: z.string().min(1),
  categoryId: z.string().min(1),
  subcategoryId: optionalSubcategory,
  tickets: z
    .array(
      z.object({
        title: z.string().trim().min(3).max(160),
        description: z.string().trim().min(10).max(10000),
        energyType: optionalEnergyType,
        pdlPce: optionalReference,
        contractReference: optionalReference,
        customerReference: optionalReference,
        importKey: z.string().min(1).max(20000),
      }),
    )
    .min(1, "Aucun ticket à importer")
    .max(IMPORT_MAX_TICKETS, `Au plus ${IMPORT_MAX_TICKETS} tickets par import`),
});
