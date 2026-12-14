-- Références de tickets au format TCK-AAAAMMJJ-NNNNN : le compteur devient journalier.
-- Renommage (et non suppression) pour conserver les compteurs annuels existants.
ALTER TABLE "TicketReferenceCounter" RENAME COLUMN "year" TO "period";
