import { ATTACHMENT_MAX_FILES, attachmentError } from "@ohmflow/shared";
import { api, apiUrl } from "./api";
import type { TicketAttachment } from "../components/ohmflow-types";

/** Vérifie une sélection de fichiers avant envoi ; renvoie le premier problème, ou null. */
export function validateAttachments(files: File[]): string | null {
  if (files.length > ATTACHMENT_MAX_FILES) return `${ATTACHMENT_MAX_FILES} fichiers maximum par envoi`;
  for (const file of files) {
    const error = attachmentError(file);
    if (error) return error;
  }
  return null;
}

/** Envoie plusieurs fichiers en une requête et renvoie les pièces jointes créées. */
export async function uploadAttachments(ticketId: string, files: File[]) {
  const problem = validateAttachments(files);
  if (problem) throw new Error(problem);
  const body = new FormData();
  for (const file of files) body.append("files", file, file.name);
  const data = await api<{ attachments: TicketAttachment[] }>(`/tickets/${ticketId}/attachments`, { method: "POST", body });
  return data.attachments;
}

export const attachmentDownloadUrl = (ticketId: string, attachmentId: string) =>
  apiUrl(`/tickets/${encodeURIComponent(ticketId)}/attachments/${encodeURIComponent(attachmentId)}`);

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;
}
