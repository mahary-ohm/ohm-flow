/** Jour de la date (heure locale du serveur) au format numérique AAAAMMJJ, clé du compteur de références. */
export function referencePeriod(date: Date): number {
  return date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
}

/** Référence de ticket : TCK-AAAAMMJJ-NNNNN, numéro remis à zéro chaque jour (ex. TCK-20261214-00003). */
export function formatTicketReference(period: number, sequence: number): string {
  return `TCK-${period}-${String(sequence).padStart(5, "0")}`;
}
