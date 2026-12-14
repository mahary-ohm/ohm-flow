"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { CreateTicketSchema } from "@ohmflow/shared";
import { api } from "../lib/api";
import type { Feedback } from "./use-feedback";

export type CreateTicketInput = z.input<typeof CreateTicketSchema>;
export type CreateTicketValues = z.output<typeof CreateTicketSchema>;

/** Formulaire « Nouvelle demande ». `onCreated` est appelé après une création réussie. */
export function useCreateTicket(feedback: Feedback, onCreated: () => Promise<void>) {
  const ticketForm = useForm<CreateTicketInput, unknown, CreateTicketValues>({
    resolver: zodResolver(CreateTicketSchema),
  });

  /** Le résultat (succès avec la référence attribuée, ou erreur) est notifié par un toast. */
  async function createTicket(values: CreateTicketValues) {
    let reference = "";
    const created = await feedback.run(
      async () => {
        const data = await api<{ ticket: { reference: string } }>("/tickets", { method: "POST", body: JSON.stringify(values) });
        reference = data.ticket.reference;
        ticketForm.reset();
        await onCreated();
      },
      "Création impossible",
      undefined,
      { toast: true },
    );
    if (created) toast.success("Votre demande a bien été créée.", { description: `Référence ${reference}` });
  }

  return { ticketForm, createTicket };
}
