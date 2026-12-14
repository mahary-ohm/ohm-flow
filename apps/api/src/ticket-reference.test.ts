import { describe, expect, it } from "vitest";
import { formatTicketReference, referencePeriod } from "./ticket-reference.js";

describe("référence de ticket", () => {
  it("produit TCK-AAAAMMJJ-NNNNN", () => {
    expect(formatTicketReference(referencePeriod(new Date(2026, 11, 14, 9, 30)), 3)).toBe("TCK-20261214-00003");
  });

  it("complète le mois et le jour sur deux chiffres", () => {
    expect(referencePeriod(new Date(2027, 0, 5))).toBe(20270105);
  });

  it("change de période à minuit (heure locale)", () => {
    expect(referencePeriod(new Date(2026, 11, 14, 23, 59))).not.toBe(referencePeriod(new Date(2026, 11, 15, 0, 0)));
  });
});
