import { randomUUID } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import multipart from "@fastify/multipart";
import { z } from "zod";
import { ATTACHMENT_MAX_FILES, ATTACHMENT_MAX_SIZE, attachmentError } from "@ohmflow/shared";
import { prisma } from "./db.js";

type PreHandler = (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
type Deps = {
  requireUser: PreHandler;
  canAccessTicket: (request: FastifyRequest, ticketId: string) => Promise<boolean>;
};

/** Champs renvoyés au client : jamais `storageKey` (emplacement sur disque). */
export const attachmentSelect = {
  id: true,
  fileName: true,
  mimeType: true,
  size: true,
  createdAt: true,
  uploader: { select: { id: true, firstName: true, lastName: true, email: true, role: true, cellId: true } },
} as const;

/** Dossier de stockage des fichiers : UPLOAD_DIR, ou ./uploads depuis le dossier de lancement de l'API. */
export function uploadDirectory() {
  return path.resolve(process.env.UPLOAD_DIR || "uploads");
}

class HttpError extends Error {
  constructor(public statusCode: number, message: string) {
    super(message);
  }
}

/** En-tête Content-Disposition qui conserve les accents (RFC 6266 / 5987). */
function contentDisposition(fileName: string) {
  const fallback = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

/**
 * Pièces jointes des tickets : envoi de plusieurs fichiers en une requête (multipart, champ `files`)
 * et téléchargement. Mêmes droits que les commentaires : accès au ticket requis, et un USER
 * ne peut joindre des fichiers qu'aux tickets qu'il a créés.
 */
export async function registerAttachmentRoutes(app: FastifyInstance, { requireUser, canAccessTicket }: Deps) {
  const directory = uploadDirectory();
  await mkdir(directory, { recursive: true });
  await app.register(multipart, { limits: { fileSize: ATTACHMENT_MAX_SIZE, files: ATTACHMENT_MAX_FILES, fields: 0 } });

  app.post("/api/v1/tickets/:id/attachments", { preHandler: requireUser }, async (request, reply) => {
    const { id } = z.object({ id: z.string() }).parse(request.params);
    const user = request.authUser!;
    if (!(await canAccessTicket(request, id))) return reply.code(404).send({ error: "Ticket introuvable" });
    if (user.role === "USER") {
      const ticket = await prisma.ticket.findUnique({ where: { id }, select: { creatorId: true } });
      if (ticket?.creatorId !== user.id) return reply.code(403).send({ error: "Seul le créateur du ticket peut ajouter des pièces jointes" });
    }
    if (!request.isMultipart()) return reply.code(400).send({ error: "Envoyez les fichiers en multipart/form-data" });

    const saved: { fileName: string; mimeType: string; size: number; storageKey: string }[] = [];
    try {
      for await (const part of request.files()) {
        const refused = attachmentError({ name: part.filename, size: 1 });
        if (refused) {
          part.file.resume();
          throw new HttpError(400, refused);
        }
        const storageKey = randomUUID();
        const target = path.join(directory, storageKey);
        // Enregistré avant l'écriture pour être nettoyé si l'envoi échoue en cours de route.
        saved.push({ fileName: part.filename, mimeType: part.mimetype || "application/octet-stream", size: 0, storageKey });
        await pipeline(part.file, createWriteStream(target));
        if (part.file.truncated) throw new HttpError(413, `« ${part.filename} » dépasse ${ATTACHMENT_MAX_SIZE / 1024 / 1024} Mo`);
        const { size } = await stat(target);
        if (size === 0) throw new HttpError(400, `« ${part.filename} » est vide`);
        saved[saved.length - 1].size = size;
      }
      if (!saved.length) throw new HttpError(400, "Aucun fichier reçu");
      const attachments = await prisma.$transaction(
        saved.map((file) => prisma.ticketAttachment.create({ data: { ...file, ticketId: id, uploaderId: user.id }, select: attachmentSelect })),
      );
      return reply.code(201).send({ attachments });
    } catch (error) {
      await Promise.all(saved.map((file) => unlink(path.join(directory, file.storageKey)).catch(() => undefined)));
      if (error instanceof HttpError) return reply.code(error.statusCode).send({ error: error.message });
      const code = (error as { code?: string }).code;
      if (code === "FST_REQ_FILE_TOO_LARGE") return reply.code(413).send({ error: `Un fichier dépasse ${ATTACHMENT_MAX_SIZE / 1024 / 1024} Mo` });
      if (code === "FST_FILES_LIMIT") return reply.code(413).send({ error: `${ATTACHMENT_MAX_FILES} fichiers maximum par envoi` });
      throw error;
    }
  });

  app.get("/api/v1/tickets/:id/attachments/:attachmentId", { preHandler: requireUser }, async (request, reply) => {
    const { id, attachmentId } = z.object({ id: z.string(), attachmentId: z.string() }).parse(request.params);
    if (!(await canAccessTicket(request, id))) return reply.code(404).send({ error: "Ticket introuvable" });
    const attachment = await prisma.ticketAttachment.findFirst({ where: { id: attachmentId, ticketId: id } });
    if (!attachment) return reply.code(404).send({ error: "Pièce jointe introuvable" });
    const file = path.join(directory, attachment.storageKey);
    try {
      await stat(file);
    } catch {
      return reply.code(404).send({ error: "Le fichier de cette pièce jointe est introuvable sur le serveur" });
    }
    // Toujours en téléchargement : un fichier envoyé ne doit jamais s'exécuter dans la page.
    reply.header("Content-Type", attachment.mimeType);
    reply.header("Content-Disposition", contentDisposition(attachment.fileName));
    reply.header("Content-Length", attachment.size);
    reply.header("Cache-Control", "private, no-store");
    return reply.send(createReadStream(file));
  });
}
