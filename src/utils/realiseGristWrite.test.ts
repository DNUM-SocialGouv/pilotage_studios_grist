import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildRealiseDeclarerBatchActions } from "./realiseGristWrite.ts";

const fields = (enfantId: number, jours: number) => ({
  Intervenants: 5,
  Prestation: enfantId,
  Nb_jours: jours,
  Taches_realisees: "Fait",
  Periode: 1_000,
});

describe("buildRealiseDeclarerBatchActions", () => {
  it("regroupe plusieurs créations dans une seule action", () => {
    const actions = buildRealiseDeclarerBatchActions(
      [fields(1, 0.5), fields(2, 1)],
      [],
    );
    assert.equal(actions.length, 1);
    assert.equal(actions[0]?.[0], "BulkAddRecord");
    assert.equal(actions[0]?.[1], "Realise");
    assert.deepEqual(actions[0]?.[2], [null, null]);
    const cols = actions[0]?.[3] as Record<string, unknown[]>;
    assert.deepEqual(cols.Prestation, [1, 2]);
    assert.deepEqual(cols.Nb_jours, [0.5, 1]);
  });

  it("met les mises à jour puis les créations dans la même action", () => {
    const actions = buildRealiseDeclarerBatchActions(
      [fields(3, 2)],
      [{ id: 50, fields: fields(1, 4) }],
    );
    assert.equal(actions.length, 2);
    assert.equal(actions[0]?.[0], "BulkUpdateRecord");
    assert.deepEqual(actions[0]?.[2], [50]);
    assert.equal(actions[1]?.[0], "BulkAddRecord");
  });

  it("refuse une colonne hors déclaration", () => {
    assert.throws(
      () =>
        buildRealiseDeclarerBatchActions(
          [{ ...fields(1, 1), Calcul_TTC: 100 }],
          [],
        ),
      /non autorisés/,
    );
  });
});
