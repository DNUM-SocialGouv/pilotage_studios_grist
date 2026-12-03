/**
 * Create / update lignes CRA (`Realise`) via plugin API.
 * Canal Grist interne uniquement — voir writeTableAllowlist.
 */

import type { GristTableCreateResult } from "../gristTypes.ts";
import {
  REALISE_TABLE_ID,
  assertWritableTableId,
  assertWritableUpdateTableId,
} from "../security/writeTableAllowlist.ts";

function parseCreateId(result: GristTableCreateResult): number {
  const first = Array.isArray(result) ? result[0] : result;
  const id = first && typeof first === "object" && "id" in first ? Number(first.id) : NaN;
  if (!Number.isFinite(id) || id <= 0) {
    throw new Error("Création Grist : réponse sans id valide.");
  }
  return id;
}

function getWritableTable(tableId: string) {
  const grist = window.grist;
  if (!grist?.getTable) {
    throw new Error("Écriture Grist indisponible (hors iframe ou API trop ancienne).");
  }
  return grist.getTable(tableId);
}

export async function createRealiseRecord(
  fields: Record<string, unknown>,
): Promise<number> {
  assertWritableTableId(REALISE_TABLE_ID);
  const result = await getWritableTable(REALISE_TABLE_ID).create({ fields });
  return parseCreateId(result);
}

export async function updateRealiseRecord(
  id: number,
  fields: Record<string, unknown>,
): Promise<void> {
  assertWritableUpdateTableId(REALISE_TABLE_ID);
  if (!Number.isFinite(id) || id <= 0) {
    throw new Error("Identifiant CRA invalide.");
  }
  await getWritableTable(REALISE_TABLE_ID).update({ id, fields });
}

/** Colonnes autorisées pour la déclaration freelance (Mon carnet). */
export const REALISE_DECLARER_COLUMNS = [
  "Intervenants",
  "Prestation",
  "Nb_jours",
  "Taches_realisees",
  "Periode",
] as const;

function assertDeclarerFields(fields: Record<string, unknown>): void {
  const keys = Object.keys(fields).sort();
  const expected = [...REALISE_DECLARER_COLUMNS].sort();
  if (
    keys.length !== expected.length ||
    keys.some((key, index) => key !== expected[index])
  ) {
    throw new Error("Champs CRA non autorisés.");
  }
}

function columnsOf(
  records: Record<string, unknown>[],
): Record<string, unknown[]> {
  const cols: Record<string, unknown[]> = {};
  for (const name of REALISE_DECLARER_COLUMNS) {
    cols[name] = records.map((record) => record[name] ?? null);
  }
  return cols;
}

/**
 * Une seule action Grist pour toutes les lignes du carnet (créations + mises à jour).
 * Si une ligne est refusée, aucune n’est écrite.
 */
export function buildRealiseDeclarerBatchActions(
  creates: Record<string, unknown>[],
  updates: { id: number; fields: Record<string, unknown> }[],
): unknown[][] {
  const actions: unknown[][] = [];
  if (updates.length > 0) {
    for (const row of updates) {
      if (!Number.isFinite(row.id) || row.id <= 0) {
        throw new Error("Identifiant CRA invalide.");
      }
      assertDeclarerFields(row.fields);
    }
    actions.push([
      "BulkUpdateRecord",
      REALISE_TABLE_ID,
      updates.map((row) => row.id),
      columnsOf(updates.map((row) => row.fields)),
    ]);
  }
  if (creates.length > 0) {
    for (const fields of creates) {
      assertDeclarerFields(fields);
    }
    actions.push([
      "BulkAddRecord",
      REALISE_TABLE_ID,
      creates.map(() => null),
      columnsOf(creates),
    ]);
  }
  if (actions.length === 0) {
    throw new Error("Rien à enregistrer : indiquez des jours ou une description.");
  }
  return actions;
}

function parseBulkAddIds(value: unknown, expected: number): number[] {
  if (!Array.isArray(value) || value.length !== expected) {
    return [];
  }
  const ids: number[] = [];
  for (const raw of value) {
    const id = typeof raw === "number" ? raw : Number(raw);
    if (!Number.isFinite(id) || id <= 0) {
      return [];
    }
    ids.push(id);
  }
  return ids;
}

/**
 * Enregistre plusieurs lignes de carnet en une seule action.
 * Retourne les identifiants des lignes créées, dans le même ordre.
 * Tableau vide si Grist ne renvoie pas les identifiants (les lignes sont quand même écrites).
 */
export async function saveRealiseDeclarerBatch(
  creates: Record<string, unknown>[],
  updates: { id: number; fields: Record<string, unknown> }[],
): Promise<number[]> {
  assertWritableTableId(REALISE_TABLE_ID);
  if (updates.length > 0) {
    assertWritableUpdateTableId(REALISE_TABLE_ID);
  }
  const actions = buildRealiseDeclarerBatchActions(creates, updates);
  const apply = window.grist?.docApi?.applyUserActions;
  if (!apply) {
    throw new Error("Écriture Grist indisponible (hors iframe ou API trop ancienne).");
  }
  const result = await apply(actions);
  if (creates.length === 0) {
    return [];
  }
  const addIndex = updates.length > 0 ? 1 : 0;
  return parseBulkAddIds(result?.retValues?.[addIndex], creates.length);
}

/** Met à jour plusieurs CRA en une seule action (revue d’équipe). */
export async function updateRealiseRecords(
  records: { id: number; fields: Record<string, unknown> }[],
): Promise<void> {
  if (records.length === 0) {
    return;
  }
  assertWritableUpdateTableId(REALISE_TABLE_ID);
  for (const row of records) {
    if (!Number.isFinite(row.id) || row.id <= 0) {
      throw new Error("Identifiant CRA invalide.");
    }
  }
  await getWritableTable(REALISE_TABLE_ID).update(records);
}
