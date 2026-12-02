/** Sous-ensemble de l’API Custom Widget Grist (window.grist). */
export type GristRecord = Record<string, unknown> & { id: number };

export type GristFetchTableResult = Record<string, unknown[]> & { id: number[] };

export type GristTableCreateResult = { id: number } | Array<{ id: number }>;

export interface GristTableOps {
  create: (
    record:
      | { fields: Record<string, unknown> }
      | Array<{ fields: Record<string, unknown> }>,
  ) => Promise<GristTableCreateResult>;
  update: (
    record:
      | { id: number; fields: Record<string, unknown> }
      | Array<{ id: number; fields: Record<string, unknown> }>,
  ) => Promise<void>;
  /**
   * Suppression de lignes — allowlist `WRITE_TABLE_DELETE_ALLOWLIST` uniquement
   * (`Weekly_action`, `Weekly_agenda`, `Portage_Projet`). `rowIds` = un ou plusieurs ids numériques.
   */
  destroy?: (rowIds: number[]) => Promise<void>;
}

export interface GristApi {
  ready: (options?: {
    requiredAccess?: "none" | "read table" | "full";
    allowSelectBy?: boolean;
  }) => void;
  onRecords: (callback: (records: GristRecord[]) => void) => void;
  onRecord: (callback: (record: GristRecord | null) => void) => void;
  /** Accès table (écriture bornée — voir writeTableAllowlist). */
  getTable?: (tableId: string) => GristTableOps;
  docApi: {
    fetchTable: (tableId: string) => Promise<GristFetchTableResult>;
    fetchSelectedTable?: () => Promise<GristFetchTableResult>;
    /** Jeton court pour appels REST doc (ex. téléchargement attachments). */
    getAccessToken?: (options?: { readOnly?: boolean }) => Promise<{
      token: string;
      baseUrl: string;
      ttlMsecs: number;
    }>;
    /**
     * Plusieurs écritures dans une seule action Grist (tout ou rien).
     * Réservé aux helpers allowlistés — pas d’appel libre depuis l’UI.
     */
    applyUserActions?: (
      actions: unknown[][],
    ) => Promise<{ retValues?: unknown[] }>;
  };
  getAccessToken?: (options?: { readOnly?: boolean }) => Promise<{
    token: string;
    baseUrl: string;
    ttlMsecs: number;
  }>;
}

declare global {
  interface Window {
    grist?: GristApi;
    __pilotageGristEarlyReady?: boolean;
  }
}
