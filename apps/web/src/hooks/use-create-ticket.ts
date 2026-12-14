"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { CreateTicketSchema } from "@ohmflow/shared";
import { api, errorMessage } from "../lib/api";
import { uploadAttachments } from "../lib/attachments";
import type { Feedback } from "./use-feedback";

export type CreateTicketInput = z.input<typeof CreateTicketSchema>;
export type CreateTicketValues = z.output<typeof CreateTicketSchema>;

/** Formulaire « Nouvelle demande », avec ses pièces jointes. `onCreated` est appelé après une création réussie. */
export function useCreateTicket(feedback: Feedback, onCreated: () => Promise<void>) {
  const ticketForm = useForm<CreateTicketInput, unknown, CreateTicketValues>({
    resolver: zodResolver(CreateTicketSchema),
  });
  const [files, setFiles] = useState<File[]>([]);

  /**
   * Crée le ticket puis envoie les pièces jointes. Si l'envoi des fichiers échoue,
   * le ticket reste créé : un toast le signale. Le résultat est notifié par des toasts.
   */
  async function createTicket(values: CreateTicketValues) {
    let reference = "";
    let attachedCount = 0;
    let uploadError = "";
    const created = await feedback.run(
      async () => {
        const data = await api<{ ticket: { id: string; reference: string } }>("/tickets", { method: "POST", body: JSON.stringify(values) });
        reference = data.ticket.reference;
        if (files.length) {
          try {
            attachedCount = (await uploadAttachments(data.ticket.id, files)).length;
          } catch (e) {
            uploadError = errorMessage(e, "Envoi des fichiers impossible");
          }
        }
        ticketForm.reset();
        setFiles([]);
        await onCreated();
      },
      "Création impossible",
      undefined,
      { toast: true },
    );
    if (!created) return;
    const withFiles = attachedCount ? ` · ${attachedCount} pièce${attachedCount > 1 ? "s" : ""} jointe${attachedCount > 1 ? "s" : ""}` : "";
    toast.success("Votre demande a bien été créée.", { description: `Référence ${reference}${withFiles}` });
    if (uploadError) toast.error("Les pièces jointes n’ont pas été envoyées", { description: `${uploadError}. Ajoutez-les depuis le ticket ${reference}.` });
  }

  return { ticketForm, createTicket, files, setFiles };
}
