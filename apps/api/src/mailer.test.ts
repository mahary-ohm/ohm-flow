import { afterEach, describe, expect, it } from "vitest";
import { appUrl, ticketAssignedMail } from "./mailer";

const base = {
  to: { email: "agent@test.local", firstName: "Aina" },
  actor: { firstName: "Hamza", lastName: "Admin" },
  ticket: { id: "abc123", reference: "TCK-20261216-00001", title: "Flux <script>", cellName: "Facturation", categoryName: "Réclamation" },
};

describe("e-mail d'affectation", () => {
  afterEach(() => {
    delete process.env.APP_URL;
  });

  it("contient la référence, le lien du ticket et échappe le HTML", () => {
    process.env.APP_URL = "https://ohmflow.example/";
    const mail = ticketAssignedMail(base);
    expect(mail.to).toBe("agent@test.local");
    expect(mail.subject).toBe("[OhmFlow] Ticket TCK-20261216-00001 affecté : Flux <script>");
    expect(mail.text).toContain("Hamza Admin vous a affecté le ticket TCK-20261216-00001.");
    expect(mail.text).toContain("https://ohmflow.example/tickets/abc123");
    expect(mail.html).toContain('href="https://ohmflow.example/tickets/abc123"');
    expect(mail.html).toContain("Flux &lt;script&gt;");
    expect(mail.html).not.toContain("<script>");
  });

  it("utilise la première origine web sans APP_URL et omet la catégorie absente", () => {
    process.env.WEB_ORIGIN = "http://localhost:3000, http://autre:3000";
    expect(appUrl()).toBe("http://localhost:3000");
    expect(ticketAssignedMail({ ...base, ticket: { ...base.ticket, categoryName: null } }).text).not.toContain("Catégorie");
  });
});
