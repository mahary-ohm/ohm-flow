import nodemailer, { type Transporter } from "nodemailer";

/**
 * Envoi des e-mails de notification par SMTP (variables SMTP_* du .env).
 * Sans SMTP_SERVER, les e-mails ne sont pas envoyés (développement, tests).
 */
let transporter: Transporter | null | undefined;

function getTransporter(): Transporter | null {
  if (transporter !== undefined) return transporter;
  const host = process.env.SMTP_SERVER;
  if (!host) return (transporter = null);
  const port = Number(process.env.SMTP_PORT || 587);
  transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465, // 465 : TLS direct ; 587 : STARTTLS (exigé ci-dessous)
    requireTLS: port !== 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
  });
  return transporter;
}

export const mailEnabled = () => getTransporter() !== null;

/** Vérifie la connexion et l'authentification SMTP, sans envoyer d'e-mail. */
export async function verifyMailer() {
  const transport = getTransporter();
  if (!transport) throw new Error("SMTP_SERVER n'est pas configuré");
  await transport.verify();
}

/** Adresse de l'interface web, pour les liens des e-mails. */
export function appUrl() {
  const url = process.env.APP_URL || (process.env.WEB_ORIGIN ?? "http://localhost:3000").split(",")[0].trim();
  return url.replace(/\/+$/, "");
}

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

type AssignedMail = {
  to: { email: string; firstName: string };
  actor: { firstName: string; lastName: string };
  ticket: { id: string; reference: string; title: string; cellName: string; categoryName: string | null };
};

/** Contenu de l'e-mail envoyé à la personne à qui un ticket vient d'être affecté. */
export function ticketAssignedMail({ to, actor, ticket }: AssignedMail) {
  const link = `${appUrl()}/tickets/${encodeURIComponent(ticket.id)}`;
  const actorName = `${actor.firstName} ${actor.lastName}`;
  const subject = `[OhmFlow] Ticket ${ticket.reference} affecté : ${ticket.title}`;
  const lines = [
    `Bonjour ${to.firstName},`,
    "",
    `${actorName} vous a affecté le ticket ${ticket.reference}.`,
    "",
    `Objet : ${ticket.title}`,
    `Cellule : ${ticket.cellName}`,
    ...(ticket.categoryName ? [`Catégorie : ${ticket.categoryName}`] : []),
    "",
    `Ouvrir le ticket : ${link}`,
    "",
    "— OhmFlow",
  ];
  const rows = [
    ["Référence", ticket.reference],
    ["Objet", ticket.title],
    ["Cellule", ticket.cellName],
    ...(ticket.categoryName ? [["Catégorie", ticket.categoryName]] : []),
  ]
    .map(([label, value]) => `<tr><td style="padding:4px 12px 4px 0;color:#6b7a70">${label}</td><td style="padding:4px 0"><strong>${escapeHtml(value)}</strong></td></tr>`)
    .join("");
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#1f2a24">
<p>Bonjour ${escapeHtml(to.firstName)},</p>
<p>${escapeHtml(actorName)} vous a affecté le ticket <strong>${escapeHtml(ticket.reference)}</strong>.</p>
<table style="border-collapse:collapse;margin:12px 0">${rows}</table>
<p><a href="${escapeHtml(link)}" style="display:inline-block;background:#28543d;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">Ouvrir le ticket</a></p>
<p style="color:#6b7a70;font-size:12px">— OhmFlow</p>
</div>`;
  return { to: to.email, subject, text: lines.join("\n"), html };
}

/** Envoie l'e-mail ; ne fait rien si le SMTP n'est pas configuré. */
export async function sendMail(mail: { to: string; subject: string; text: string; html: string }) {
  const transport = getTransporter();
  if (!transport) return false;
  await transport.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, ...mail });
  return true;
}
