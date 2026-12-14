"use client";

import { useRef, useState } from "react";
import { Download, Paperclip, X } from "lucide-react";
import { ATTACHMENT_EXTENSIONS, ATTACHMENT_MAX_FILES, ATTACHMENT_MAX_SIZE, attachmentError } from "@ohmflow/shared";
import { attachmentDownloadUrl, formatFileSize } from "../lib/attachments";
import type { TicketAttachment } from "./ohmflow-types";

const accept = ATTACHMENT_EXTENSIONS.map((extension) => `.${extension}`).join(",");

/**
 * Sélection de plusieurs fichiers avant envoi. Les fichiers refusés (type, taille)
 * sont signalés et ne sont pas ajoutés ; on peut retirer un fichier de la sélection.
 */
export function AttachmentPicker({ files, onChange, disabled }: { files: File[]; onChange: (files: File[]) => void; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [problems, setProblems] = useState<string[]>([]);

  function add(selected: FileList | null) {
    if (!selected) return;
    const refused: string[] = [];
    const next = [...files];
    for (const file of Array.from(selected)) {
      const error = attachmentError(file);
      if (error) refused.push(error);
      else if (next.length >= ATTACHMENT_MAX_FILES) refused.push(`« ${file.name} » : ${ATTACHMENT_MAX_FILES} fichiers maximum`);
      else if (!next.some((existing) => existing.name === file.name && existing.size === file.size)) next.push(file);
    }
    setProblems(refused);
    onChange(next);
    // Permet de resélectionner le même fichier après l'avoir retiré.
    if (input.current) input.current.value = "";
  }

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <button type="button" className="button button-secondary" disabled={disabled || files.length >= ATTACHMENT_MAX_FILES} onClick={() => input.current?.click()}>
          <Paperclip />
          Ajouter des fichiers
        </button>
        <span className="activity-meta" style={{ marginTop: 0 }}>
          {ATTACHMENT_MAX_FILES} fichiers maximum, {ATTACHMENT_MAX_SIZE / 1024 / 1024} Mo par fichier · PDF, images, Office, texte, ZIP, e-mails
        </span>
        <input ref={input} type="file" multiple accept={accept} hidden onChange={(event) => add(event.target.files)} />
      </div>
      {problems.map((problem) => (
        <span key={problem} className="field-error">{problem}</span>
      ))}
      {files.length > 0 && (
        <ul className="attachment-list">
          {files.map((file, index) => (
            <li key={`${file.name}-${file.size}`} className="attachment-item">
              <Paperclip size={13} />
              <span className="attachment-name">{file.name}</span>
              <span className="muted">{formatFileSize(file.size)}</span>
              <button
                type="button"
                className="table-link"
                aria-label={`Retirer ${file.name}`}
                disabled={disabled}
                onClick={() => onChange(files.filter((_, position) => position !== index))}
              >
                <X size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Pièces jointes d'un ticket, téléchargeables. */
export function AttachmentList({ ticketId, attachments, dateShort }: { ticketId: string; attachments: TicketAttachment[]; dateShort: (value: string) => string }) {
  if (!attachments.length) return <p className="muted" style={{ fontSize: 12, margin: 0 }}>Aucune pièce jointe.</p>;
  return (
    <ul className="attachment-list">
      {attachments.map((attachment) => (
        <li key={attachment.id} className="attachment-item">
          <Paperclip size={13} />
          <a className="attachment-name attachment-link" href={attachmentDownloadUrl(ticketId, attachment.id)} download={attachment.fileName}>
            {attachment.fileName}
          </a>
          <span className="muted">
            {formatFileSize(attachment.size)} · {attachment.uploader.firstName} {attachment.uploader.lastName} · {dateShort(attachment.createdAt)}
          </span>
          <a className="table-link" href={attachmentDownloadUrl(ticketId, attachment.id)} download={attachment.fileName} aria-label={`Télécharger ${attachment.fileName}`}>
            <Download size={13} />
          </a>
        </li>
      ))}
    </ul>
  );
}
