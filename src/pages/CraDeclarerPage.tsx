import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Alert } from "@codegouvfr/react-dsfr/Alert";
import { Button } from "@codegouvfr/react-dsfr/Button";
import { CallOut } from "@codegouvfr/react-dsfr/CallOut";
import { Input } from "@codegouvfr/react-dsfr/Input";
import { Select } from "@codegouvfr/react-dsfr/Select";
import { Tabs } from "@codegouvfr/react-dsfr/Tabs";
import { EquipeAvatar } from "../components/equipe/EquipeAvatar";
import { tdEquipeTag } from "../components/EquipeTags";
import { StatutBadge } from "../components/StatutBadge";
import { useGristPa } from "../GristPaContext";
import { useCraDeclarerData } from "../hooks/useCraDeclarerData";
import { NothingHerePage } from "../security/NothingHerePage";
import {
  buildCraDeclarerSaveRows,
  buildRealiseDeclarerFields,
  craDeclarerDefaultMonthKey,
  craDeclarerDraftIsDirty,
  craDeclarerMonthOptions,
  craDeclarerPrestationGroups,
  craDeclarerPrestationRowsFlat,
  craDeclarerTotalHt,
  formatCraCarnetBdcLabel,
  initCraDeclarerDrafts,
  mergeCraDeclarerDraftsAfterSave,
  insertCraDeclarerDecimalSeparator,
  normalizeCraDeclarerJoursInput,
  parseCraDeclarerJours,
  periodeTimestampForMonthKey,
  type CraDeclarerDraft,
} from "../utils/craDeclarer";
import { equipeMontantLisible } from "../utils/equipeList";
import { formatMontantEur } from "../utils/formatMontant";
import { saveRealiseDeclarerBatch } from "../utils/realiseGristWrite";

type CarnetTabId = "en-cours" | "passees";

function sumDraftJours(drafts: CraDeclarerDraft[]): number {
  let total = 0;
  for (const d of drafts) {
    try {
      const n = parseCraDeclarerJours(d.nbJours);
      if (n != null) {
        total += n;
      }
    } catch {
      // champ invalide : ignore pour le total affiché
    }
  }
  return total;
}

function formatJoursAffichage(n: number): string {
  if (!Number.isFinite(n) || n === 0) {
    return "0";
  }
  return String(Math.round(n * 10) / 10).replace(".", ",");
}

/**
 * Mon carnet — saisie Freelance uniquement.
 * Admin / Resp. sont redirigés vers `/cra/revue-equipe` (garde + menu compte).
 */
export function CraDeclarerPage() {
  const pa = useGristPa();
  const enabled =
    !pa.untrustedEmbed && !pa.outsideGrist && !pa.loading && !pa.error;
  const data = useCraDeclarerData(enabled);

  const [monthKey, setMonthKey] = useState(craDeclarerDefaultMonthKey);
  const [drafts, setDrafts] = useState<CraDeclarerDraft[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveOk, setSaveOk] = useState<string | null>(null);
  const [tabId, setTabId] = useState<CarnetTabId>("en-cours");
  /** Le rechargement après publication ne doit pas effacer le message. */
  const preserveSaveAlertRef = useRef(false);

  const monthOptions = useMemo(() => craDeclarerMonthOptions(), []);

  const freelanceGroups = useMemo(() => {
    if (!data.self) {
      return [];
    }
    return craDeclarerPrestationGroups(
      data.self.id,
      data.missionEnfants,
      data.missions,
    );
  }, [data.self, data.missionEnfants, data.missions]);

  const flatRows = useMemo(
    () => craDeclarerPrestationRowsFlat(freelanceGroups),
    [freelanceGroups],
  );

  const bdcChorusById = useMemo(() => {
    const map = new Map<number, string>();
    for (const b of pa.bdcList) {
      const chorus = b.BdC_Chorus?.trim();
      if (chorus) {
        map.set(b.id, chorus);
      }
    }
    return map;
  }, [pa.bdcList]);

  const suiviById = useMemo(() => {
    const map = new Map<number, (typeof data.suivi)[number]>();
    for (const s of data.suivi) {
      map.set(s.id, s);
    }
    return map;
  }, [data.suivi]);

  const rowsByEnfantId = useMemo(
    () => new Map(flatRows.map((r) => [r.enfantId, r] as const)),
    [flatRows],
  );

  const totalSaisi = useMemo(() => sumDraftJours(drafts), [drafts]);
  const showTjm = equipeMontantLisible(data.self?.tjm);
  const totalHt = useMemo(
    () => craDeclarerTotalHt(totalSaisi, showTjm ? data.self?.tjm : undefined),
    [totalSaisi, showTjm, data.self?.tjm],
  );

  const freelanceMetaCells: { label: string; value: ReactNode }[] = [
    {
      label: "TJM",
      value: showTjm ? formatMontantEur(data.self!.tjm) : "—",
    },
    {
      label: "Prestations en cours",
      value: String(flatRows.length),
    },
    {
      label: "Jours saisis",
      value: `${formatJoursAffichage(totalSaisi)} j`,
    },
    {
      label: "Total HT",
      value: totalHt != null ? formatMontantEur(totalHt) : "—",
    },
  ];

  useEffect(() => {
    if (!data.self || data.status !== "ok") {
      setDrafts([]);
      return;
    }
    const serverDrafts = initCraDeclarerDrafts(
      flatRows,
      data.suivi,
      data.self.id,
      monthKey,
    );
    if (preserveSaveAlertRef.current) {
      preserveSaveAlertRef.current = false;
      setDrafts((prev) => mergeCraDeclarerDraftsAfterSave(serverDrafts, prev));
      return;
    }
    setDrafts(serverDrafts);
    setSaveOk(null);
    setSaveError(null);
  }, [data.self, data.status, data.suivi, flatRows, monthKey]);

  const updateDraft = (enfantId: number, patch: Partial<CraDeclarerDraft>) => {
    setDrafts((prev) =>
      prev.map((d) => (d.enfantId === enfantId ? { ...d, ...patch } : d)),
    );
    setSaveOk(null);
    setSaveError(null);
  };

  const onSave = async () => {
    if (!data.self) {
      return;
    }
    setSaving(true);
    setSaveError(null);
    setSaveOk(null);
    try {
      const dirty = drafts.filter((draft) =>
        craDeclarerDraftIsDirty(draft, data.suivi, data.self!.id, monthKey),
      );
      const rows = buildCraDeclarerSaveRows(dirty, rowsByEnfantId);
      if (rows.length === 0) {
        throw new Error("Rien à enregistrer : indiquez des jours ou une description.");
      }
      const periodeTs = periodeTimestampForMonthKey(monthKey);
      const toFields = (row: (typeof rows)[number]) =>
        buildRealiseDeclarerFields({
          intervenantId: data.self!.id,
          enfantId: row.enfantId,
          nbJours: row.nbJours,
          taches: row.taches,
          periodeTs,
        });
      const creates = rows.filter((row) => row.existingRealiseId == null);
      const updates = rows.filter(
        (row): row is (typeof rows)[number] & { existingRealiseId: number } =>
          row.existingRealiseId != null,
      );
      const createdIds = await saveRealiseDeclarerBatch(
        creates.map(toFields),
        updates.map((row) => ({
          id: row.existingRealiseId,
          fields: toFields(row),
        })),
      );
      if (createdIds.length === creates.length && createdIds.length > 0) {
        setDrafts((prev) =>
          prev.map((draft) => {
            const index = creates.findIndex(
              (row) => row.enfantId === draft.enfantId,
            );
            const createdId = index >= 0 ? createdIds[index] : undefined;
            if (createdId == null) {
              return draft;
            }
            return { ...draft, existingRealiseId: createdId };
          }),
        );
      }
      setSaveOk(
        `Carnet enregistré : ${creates.length} création${creates.length > 1 ? "s" : ""}, ${updates.length} mise${updates.length > 1 ? "s" : ""} à jour.`,
      );
      preserveSaveAlertRef.current = true;
      try {
        await data.reload();
      } catch {
        preserveSaveAlertRef.current = false;
      }
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Enregistrement impossible.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (pa.untrustedEmbed || pa.outsideGrist) {
    return <NothingHerePage />;
  }

  if (pa.loading) {
    return (
      <p className="fr-text--sm" role="status">
        Connexion au document…
      </p>
    );
  }

  if (pa.error) {
    return (
      <Alert severity="error" title="Document indisponible" description={pa.error} />
    );
  }

  if (data.status === "loading" || data.status === "idle") {
    return (
      <p className="fr-text--sm" role="status">
        Ouverture de votre carnet…
      </p>
    );
  }

  if (data.status === "error" || !data.self) {
    return (
      <Alert
        severity="error"
        title="Carnet impossible"
        description={
          data.error ??
          "Impossible d’identifier votre fiche Équipe pour ouvrir le carnet."
        }
      />
    );
  }

  return (
    <div className="fr-container fr-container--fluid fr-px-0 cra-carnet">
      <header className="cra-carnet__hero fr-mb-3w">
        <CallOut
          className="cra-carnet__callout"
          colorVariant="blue-cumulus"
          titleAs="h2"
          title="Mon carnet"
          bodyAs="div"
        >
          <div className="cra-carnet__hero-grid">
            <div className="cra-carnet__hero-identity">
              <EquipeAvatar
                avatar={data.self.avatar}
                memberId={data.self.id}
                size="lg"
              />
              <div className="cra-carnet__hero-identity-text">
                <p className="fr-h4 fr-mb-1v cra-carnet__hero-name">
                  {data.self.prenomNom}
                </p>
                {data.self.equipeLabel ? (
                  <div className="cra-carnet__hero-equipe">
                    {tdEquipeTag(data.self.equipeLabel, { small: true })}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="cra-carnet__hero-aside">
              <Select
                label="Mois du carnet"
                nativeSelectProps={{
                  value: monthKey,
                  onChange: (e) => setMonthKey(e.target.value),
                }}
              >
                {monthOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </CallOut>
      </header>

      {data.refsError ? (
        <Alert
          className="fr-mb-2w"
          severity="warning"
          title="Référentiels partiels"
          description={data.refsError}
          small
        />
      ) : null}

      <Tabs
        label="Sections du carnet"
        className="fr-mb-2w"
        selectedTabId={tabId}
        onTabChange={(id) => {
          if (id === "passees") {
            setTabId("passees");
          } else {
            setTabId("en-cours");
          }
        }}
        tabs={[
          {
            tabId: "en-cours",
            label: `En cours (${flatRows.length})`,
          },
          {
            tabId: "passees",
            label: "Passées",
          },
        ]}
      >
        {tabId === "en-cours" ? (
          <>
            <div
              className="fr-grid-row equipe-fiche-meta-bandeau cra-carnet__meta fr-mb-3w"
              role="group"
              aria-label="Indicateurs des prestations en cours"
              aria-live="polite"
            >
              {freelanceMetaCells.map((cell) => (
                <div
                  key={cell.label}
                  className="fr-col-12 fr-col-md-3 equipe-fiche-meta-bandeau__cell"
                >
                  <div className="fr-text--xs fr-mb-1v equipe-fiche-meta-bandeau__label">
                    {cell.label}
                  </div>
                  <div className="fr-text--sm fr-mb-0 fr-text--bold">{cell.value}</div>
                </div>
              ))}
            </div>

            {flatRows.length === 0 ? (
              <Alert
                severity="info"
                title="Aucune prestation en cours"
                description="Aucune prestation active n’est rattachée à votre fiche Équipe. Vérifiez le staffing sur Missions, ou contactez un responsable."
              />
            ) : (
              <>
                {freelanceGroups.map((group) => (
                  <section key={group.missionId} className="cra-carnet__chapter fr-mb-4w">
                    <div className="cra-carnet__chapter-head fr-mb-2w">
                      <div className="cra-carnet__chapter-title">
                        <h3 className="fr-h5 fr-mb-0">
                          <Link to={`/missions/${group.missionId}`}>
                            {group.missionLibelle}
                          </Link>
                        </h3>
                        <StatutBadge statut={group.missionStatut} />
                      </div>
                    </div>

                    <ul className="fr-raw-list cra-carnet__entries">
                      {group.prestations.map((presta) => {
                        const draft = drafts.find((d) => d.enfantId === presta.enfantId);
                        if (!draft) {
                          return null;
                        }
                        const joursInputId = `cra-jours-${presta.enfantId}`;
                        const existingSuivi =
                          draft.existingRealiseId != null
                            ? suiviById.get(draft.existingRealiseId)
                            : undefined;
                        const bdcMeta =
                          existingSuivi != null
                            ? formatCraCarnetBdcLabel(existingSuivi, bdcChorusById)
                            : null;
                        return (
                          <li key={presta.enfantId} className="cra-carnet__entry fr-mb-2w">
                            <div className="cra-carnet__entry-jours">
                              <label className="fr-label fr-sr-only" htmlFor={joursInputId}>
                                Nombre de jours
                              </label>
                              <input
                                id={joursInputId}
                                className="fr-input cra-carnet__jours-input"
                                type="number"
                                inputMode="decimal"
                                min={0}
                                step={0.5}
                                autoComplete="off"
                                placeholder="0"
                                value={draft.nbJours}
                                onKeyDown={(e) => {
                                  if (e.key !== "," && e.key !== "Decimal") return;
                                  e.preventDefault();
                                  updateDraft(presta.enfantId, {
                                    nbJours: insertCraDeclarerDecimalSeparator(
                                      draft.nbJours,
                                    ),
                                  });
                                }}
                                onBeforeInput={(e) => {
                                  if (e.data !== ",") return;
                                  e.preventDefault();
                                  updateDraft(presta.enfantId, {
                                    nbJours: insertCraDeclarerDecimalSeparator(
                                      draft.nbJours,
                                    ),
                                  });
                                }}
                                onPaste={(e) => {
                                  const text = e.clipboardData.getData("text");
                                  if (!text.includes(",")) return;
                                  e.preventDefault();
                                  updateDraft(presta.enfantId, {
                                    nbJours: normalizeCraDeclarerJoursInput(text),
                                  });
                                }}
                                onChange={(e) =>
                                  updateDraft(presta.enfantId, {
                                    nbJours: normalizeCraDeclarerJoursInput(
                                      e.target.value,
                                    ),
                                  })
                                }
                              />
                              <span
                                className="cra-carnet__entry-jours-unit"
                                aria-hidden="true"
                              >
                                jours
                              </span>
                            </div>
                            <div className="cra-carnet__entry-body">
                              <div className="cra-carnet__entry-title fr-mb-2w">
                                <p className="fr-text--bold fr-mb-0">
                                  {presta.prestationLibelle}
                                </p>
                                {draft.existingRealiseId != null ? (
                                  <div className="cra-carnet__entry-meta">
                                    <span className="fr-text--xs fr-hint-text">
                                      Bon de commande :
                                      {bdcMeta != null ? ` ${bdcMeta}` : null}
                                    </span>
                                  </div>
                                ) : null}
                              </div>
                              <Input
                                label="Ce que vous avez fait"
                                hintText="Description courte du mois"
                                textArea
                                nativeTextAreaProps={{
                                  rows: 2,
                                  value: draft.taches,
                                  placeholder:
                                    "Qu’avez-vous fait ce mois sur cette prestation ?",
                                  onChange: (e) =>
                                    updateDraft(presta.enfantId, {
                                      taches: e.target.value,
                                    }),
                                }}
                              />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}

                {saveError ? (
                  <Alert
                    className="fr-mb-2w"
                    severity="error"
                    title="Enregistrement refusé"
                    description={saveError}
                  />
                ) : null}
                {saveOk ? (
                  <Alert
                    className="fr-mb-2w"
                    severity="success"
                    title="Carnet enregistré"
                    description={saveOk}
                  />
                ) : null}

                <div className="cra-carnet__footer fr-mt-2w">
                  <p className="fr-text--xs fr-hint-text fr-mb-2w">
                    Les saisies restent modifiables tant que vous n’avez pas quitté la
                    page. Publier enregistre ensemble toutes les lignes modifiées.
                  </p>
                  <Button
                    type="button"
                    onClick={() => void onSave()}
                    disabled={saving || data.isReloading}
                  >
                    {saving ? "Enregistrement…" : "Publier le carnet"}
                  </Button>
                </div>
              </>
            )}
          </>
        ) : (
          <Alert
            severity="info"
            title="Prestations passées"
            description="La liste des prestations terminées arrivera dans un prochain passage. Pour l’instant, seuls les dossiers en cours sont saisis ici."
          />
        )}
      </Tabs>
    </div>
  );
}
