/**
 * Allowlist des tableIds autorisés pour une écriture widget (`getTable().create|update`).
 * Ne jamais accepter un id libre depuis l’UI — passer uniquement par les gardes dédiées.
 *
 * - `Kanban` : create (feedback) + update colonne / corps Resume+Message (Admin).
 * - `Kanban_commentaires` : create only (conversation tickets).
 * - `Missions` : create + update (drawer mission master — pas de delete).
 * - `Prestations` : create + update (drawer prestation — pas de delete ;
 *   champs : titre, intervenant, jours, statut, date début, `Portage_Projet`).
 *   (ex-`Missions_enfants` — tableId aligné sur le métier.)
 * - `Realise` : create + update (déclaration CRA freelance + revue équipe manager — pas de delete).
 *   Déclaration : `Prestation` (ref), jours, description, période, intervenant.
 *   Le lot du carnet part en une action `docApi.applyUserActions`
 *   (`BulkAddRecord` / `BulkUpdateRecord`, colonnes de déclaration uniquement).
 *   La revue groupe les mises à jour via `getTable().update` (tableau).
 *   Pas d’écriture de `Mission` ni `Equipe` (formules).
 * - `Droits_pages` : update only (page Admin droits des écrans — pas de create/delete).
 * - `Acl_profil` : create only (fiche session auto si absente — pas d’update/delete).
 * - `Equipe` : create + update (drawer Admin nouvelle / modifier personne — pas de delete ;
 *   plus d’écriture `TJM` fiche — source = `Equipe_TJM`).
 * - `Equipe_TJM` : create + update (grille tarifs Admin — pas de delete).
 * - `Weekly_phase` : create + update (phase kanban + suivi ops drawer —
 *   `Phase` · `Meteo` · `Note_ops` · `Membre_equipe` RefList→Equipe
 *   — jamais `Missions` — pas de delete).
 * - `Weekly_agenda` : create + update `Traite` / `Traite_le` / `Texte` (titre) /
 *   `Detail` / `Mission` + **delete** (sujets à aborder — une ligne après confirm UI ;
 *   détache `Weekly_action.Sujet` avant destroy si besoin).
 * - `Weekly_action` : create + update + **delete** (actions Ops —
 *   `getTable().destroy` ; confirmation UI obligatoire ; pas de masse).
 * - `BDC` : update cadre fiche + create court depuis le panneau Portage
 *   (`Nom_BdC`, `Statut`, `Montant_TTC`, `BdC_Chorus`, `Financeur`, `Plateforme`)
 *   — pas de delete, pas de create depuis la fiche.
 * - `Portage_Projet` : create + update + **delete** (écran Admin Outils —
 *   une ligne après confirm UI ; refus si une prestation est encore liée).
 */

export const KANBAN_TABLE_ID = "Kanban";
export const KANBAN_COMMENTAIRES_TABLE_ID = "Kanban_commentaires";
export const MISSIONS_TABLE_ID = "Missions";
/** Prestations (staffing) — tableId Grist `Prestations` (ex-`Missions_enfants`). */
export const PRESTATIONS_TABLE_ID = "Prestations";
export const REALISE_TABLE_ID = "Realise";
export const DROITS_PAGES_TABLE_ID = "Droits_pages";
export const ACL_PROFIL_TABLE_ID = "Acl_profil";
export const EQUIPE_TABLE_ID = "Equipe";
/** Grille tarifs journaliers (personne × spécialité × période). */
export const EQUIPE_TJM_TABLE_ID = "Equipe_TJM";
export const WEEKLY_PHASE_TABLE_ID = "Weekly_phase";
export const WEEKLY_AGENDA_TABLE_ID = "Weekly_agenda";
/** Actions décidées en Weekly Ops — create + update + delete (exception). */
export const WEEKLY_ACTION_TABLE_ID = "Weekly_action";
/** Allowlist e-mails coachs Weekly — lecture seule widget (pas d’écriture). */
export const WEEKLY_COACHS_TABLE_ID = "Weekly_coachs";
/** Bons de commande — update cadre fiche + create court depuis Portage (pas de delete). */
export const BDC_TABLE_ID = "BDC";
/** Portage — create + update + delete (écran Admin, une ligne). */
export const PORTAGE_PROJET_TABLE_ID = "Portage_Projet";

export const WRITE_TABLE_ALLOWLIST = [
  KANBAN_TABLE_ID,
  KANBAN_COMMENTAIRES_TABLE_ID,
  MISSIONS_TABLE_ID,
  PRESTATIONS_TABLE_ID,
  REALISE_TABLE_ID,
  ACL_PROFIL_TABLE_ID,
  EQUIPE_TABLE_ID,
  EQUIPE_TJM_TABLE_ID,
  WEEKLY_PHASE_TABLE_ID,
  WEEKLY_AGENDA_TABLE_ID,
  WEEKLY_ACTION_TABLE_ID,
  PORTAGE_PROJET_TABLE_ID,
  BDC_TABLE_ID,
] as const;

export type WritableTableId = (typeof WRITE_TABLE_ALLOWLIST)[number];

/** Tables autorisées pour `getTable().update` (sous-ensemble). */
export const WRITE_TABLE_UPDATE_ALLOWLIST = [
  KANBAN_TABLE_ID,
  MISSIONS_TABLE_ID,
  PRESTATIONS_TABLE_ID,
  REALISE_TABLE_ID,
  DROITS_PAGES_TABLE_ID,
  EQUIPE_TABLE_ID,
  EQUIPE_TJM_TABLE_ID,
  WEEKLY_PHASE_TABLE_ID,
  WEEKLY_AGENDA_TABLE_ID,
  WEEKLY_ACTION_TABLE_ID,
  BDC_TABLE_ID,
  PORTAGE_PROJET_TABLE_ID,
] as const;

export type WritableUpdateTableId = (typeof WRITE_TABLE_UPDATE_ALLOWLIST)[number];

/**
 * Tables autorisées pour `getTable().destroy` (sous-ensemble strict).
 * Exceptions produit : `Weekly_action` · `Weekly_agenda` · `Portage_Projet` —
 * une ligne à la fois, après confirm UI (pas de masse).
 */
export const WRITE_TABLE_DELETE_ALLOWLIST = [
  WEEKLY_ACTION_TABLE_ID,
  WEEKLY_AGENDA_TABLE_ID,
  PORTAGE_PROJET_TABLE_ID,
] as const;

export type WritableDeleteTableId = (typeof WRITE_TABLE_DELETE_ALLOWLIST)[number];

export function isWritableTableId(tableId: string): tableId is WritableTableId {
  return (WRITE_TABLE_ALLOWLIST as readonly string[]).includes(tableId);
}

export function isWritableUpdateTableId(tableId: string): tableId is WritableUpdateTableId {
  return (WRITE_TABLE_UPDATE_ALLOWLIST as readonly string[]).includes(tableId);
}

export function isWritableDeleteTableId(tableId: string): tableId is WritableDeleteTableId {
  return (WRITE_TABLE_DELETE_ALLOWLIST as readonly string[]).includes(tableId);
}

export function assertWritableTableId(tableId: string): asserts tableId is WritableTableId {
  if (!isWritableTableId(tableId)) {
    throw new Error(`Table Grist non autorisée pour écriture widget : ${tableId}`);
  }
}

export function assertWritableUpdateTableId(
  tableId: string,
): asserts tableId is WritableUpdateTableId {
  if (!isWritableUpdateTableId(tableId)) {
    throw new Error(`Table Grist non autorisée pour mise à jour widget : ${tableId}`);
  }
}

export function assertWritableDeleteTableId(
  tableId: string,
): asserts tableId is WritableDeleteTableId {
  if (!isWritableDeleteTableId(tableId)) {
    throw new Error(`Table Grist non autorisée pour suppression widget : ${tableId}`);
  }
}
