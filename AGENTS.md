# AGENTS.md — Pilotage studios Grist (Custom Widget)

Document de référence **technique** pour les agents Cursor sur **ce** dépôt (`pilotage_studios_grist`).

Doc **métier** (parcours) : [`docs/README.md`](docs/README.md).  
Sécurité : [`SECURITY.md`](SECURITY.md).

Repo sœur de [pilotage_studios](https://github.com/DNUM-SocialGouv/pilotage_studios) : même document Grist, **code séparé**, rendu dans une **iframe Custom Widget**.

**Grist-first** : toute feature utile aux utilisateurs se conçoit et se livre **d’abord** dans ce widget. L’app web solo suit **en retard**, seulement si besoin perso (portage opt-in — [`docs/portage/`](docs/portage/)). **Pas** de parité d’écrans obligatoire.

Les **skills projet** (`.cursor/skills/`) priment sur les user rules génériques (cursor-devkit, etc.).

### Règle permanente — simplification

Avant d’ajouter un écran, un champ ou un parcours : *« Que peut-on *ne pas* faire ? »*  
Réduire la complexité ; pas d’ajout « au cas où ». Les agents **proposent de couper** avant d’élargir le scope. Succès = usage simple (référence : fiche mission épurée).

---

## 1. Contexte

| | App `pilotage_studios` | Ce widget |
|--|------------------------|-----------|
| Exécution | `npm run dev` navigateur | iframe Grist (URL Pages ou localhost) |
| Auth données | `VITE_GRIST_API_KEY` (REST) | `grist-plugin-api` (ACL utilisateur Grist) |
| Chrome UI | Header Marianne + Footer | **Navigation seule** (`WidgetNav`) |
| IA `/analyse` | Backend `/api/assistant/*` | Stub `/analyse` ; **essai** chat sur `/` + FAB ailleurs + service Onyxia `services/assistant-essai/` (LiteLLM hors bundle) |

- **Document Grist** : `nei9DeARs5Eo` (pilotage V2).
- **Installation Grist** : widget Custom → URL personnalisée → accès **full** → Select Data = `Plan_activite` (table ancre V1).
- **Config figée** : ne pas changer Select Data pour chaque nouvel écran. Une iframe + `MemoryRouter` = toute l’app ; tables hors ancre via `fetchAllowlistedTable`.

---

## 2. Routes (MemoryRouter)

| Path | Statut V1 |
|------|-----------|
| `/` | Accueil par rôle (recherche + **assistant** + Vos retours) — **sans** kanban ni CTA tuiles |
| `/feuille-de-route` | Feuille de route (kanban Feedback · Backlog · En cours · Livré) — ouvert à tous, hors `Page_*` ; entrée menu compte |
| `/assistant-parc` | Assistant PARC (chat produits Le PARC via service d’essai) — ouvert à tous, hors `Page_*` ; entrée menu compte |
| `/pa`, `/pa/:id` | Implémenté (liste + fiche) |
| `/bdc`, `/bdc/:id` | Implémenté (liste + fiche) |
| `/missions`, `/missions/:id` | Implémenté (liste + fiche + drawer create/edit master) |
| `/cra` | Implémenté (liste lecture Admin) |
| `/cra/declarer` | Implémenté (déclaration freelance — jours + description) |
| `/cra/revue-equipe` | Implémenté (revue manager — jours / description / BDC, même département) |
| `/weekly` | Implémenté (kanban missions + agenda synchro Ops / coachs) |
| `/outils/recap-porteurs` | Implémenté (récap mensuel par portage) |
| `/outils/regles-metier` (+ sous-pages) | Implémenté (guide métier V1 : accueil · missions · CRA · BDC/PA · rôles) |
| `/outils/droits-pages` | Implémenté (Admin : matrice `Droits_pages`) |
| `/outils/spike-datatable` | Labo Admin (POC `@tanstack/react-table` + `TableShell`, lecture `Realise`) |
| `/outils/generer-devis` | Implémenté (Admin : devis porteur → formulaire → aperçu / copie HTML·MD ; hors `Page_*`) |
| `/outils/portage-projet` | Implémenté (Admin : liste + panneau création / modification / suppression + import CSV vérifié ; hors `Page_*`) |
| `/equipe`, `/equipe/:id` | Implémenté (liste + fiche lecture) |
| `/produits`, `/produits/:id` | Implémenté (liste + fiche lecture) |
| `/pv` | Stub « À venir » (nav) |
| `/evaluations`, `/analyse` | Stub hors nav |

Nav principale : Accueil, **Weekly Ops** (e-mails listés dans `Weekly_coachs` uniquement, `/weekly`), **Budget** (sous-menu Bons de commande · Plans d’activité · Prestation / CRA · Procès-verbaux — masqué si aucun enfant accessible, typiquement côté Freelance), Produits, Missions, **Équipe**, **Outils** (Récap porteurs · Droits des pages · Spike datatable · Générer un devis · Portage — Admin). **Mon carnet** (menu compte) : Freelance → `/cra/declarer` ; Admin/Resp. → `/cra/revue-equipe` (plus dans Budget). **Documentation** (`/outils/regles-metier`, si `Page_regles_metier`) dans le **menu compte**, pas en nav. Pas de route `/budget`. `/intervenants` redirige vers `/equipe`.

Entrée MemoryRouter : `/` (`WelcomePage` — **accueil par rôle** via `welcomeHomeByRole` / `WelcomeRoleHome` : assistant embarqué + Vos retours). Kanban : route `/feuille-de-route` (`FeuilleDeRoutePage` — table Grist `Kanban` + `Kanban_commentaires`). Pas de Header / Footer DSFR app. Pas de React Router `BrowserRouter` (polluerait l’URL Grist).

**Chrome nav** (`WidgetNav`) : à gauche **Page précédente** (historique MemoryRouter uniquement — désactivé si pile vide ; jamais `window.history` / Grist) ; au centre la nav métier ; à droite **menu compte** (avatar Équipe `EquipeAvatar` / seed `Equipe.Avatar` — panneau type « En-tête connectée » DSFR : identité + liens **Mon carnet** · **Feuille de route** · **Assistant PARC** · **Documentation** selon gardes + **Connexion Assistant** (essai Onyxia, hors `Page_*`) + **Paramètres d’affichage** pour tous — modale DSFR clair/sombre/système, préférence navigateur, hors `Page_*`). Le Retour n’est **pas** dans le menu compte.

### Feuille de route (priorité métier)

1 PR par unité bornée + **docs/**. Ordre **Grist-first** (cœur = missions + prestations + CRA) :

1. PA + BDC + lecture Missions + feedback — **livrés**
2. **CRUD prestations** ([#31](https://github.com/DNUM-SocialGouv/pilotage_studios_grist/issues/31)) — **livré**
3. **CRA** en tranches : suivre ([#32](https://github.com/DNUM-SocialGouv/pilotage_studios_grist/issues/32)) — **livré (lecture)** → récap porteurs ([#48](https://github.com/DNUM-SocialGouv/pilotage_studios_grist/issues/48)) — **livré** (`/outils/recap-porteurs`) · déclarer ([#33](https://github.com/DNUM-SocialGouv/pilotage_studios_grist/issues/33)) — **livré V1** (`/cra/declarer`, saisie seule) → revue équipe + BDC ([#70](https://github.com/DNUM-SocialGouv/pilotage_studios_grist/issues/70), suite [#34](https://github.com/DNUM-SocialGouv/pilotage_studios_grist/issues/34)) — **livré V1** (`/cra/revue-equipe`) → Access Rules `Realise` (#47)
4. **Droits Grist** : préparation ([#47](https://github.com/DNUM-SocialGouv/pilotage_studios_grist/issues/47)) en amont de l’écriture CRA ; Équipe liste/fiche ([#53](https://github.com/DNUM-SocialGouv/pilotage_studios_grist/issues/53)) — droits écran ([#54](https://github.com/DNUM-SocialGouv/pilotage_studios_grist/issues/54)) et Access Rules table ([#55](https://github.com/DNUM-SocialGouv/pilotage_studios_grist/issues/55)) ensuite ; UX « page freelance » **après** Access Rules serveur
5. **Produits** ([#3](https://github.com/DNUM-SocialGouv/pilotage_studios_grist/issues/3)) — **livré** (liste + fiche lecture) ; plus tard : forfait ([#36](https://github.com/DNUM-SocialGouv/pilotage_studios_grist/issues/36)), dates←CRA ([#37](https://github.com/DNUM-SocialGouv/pilotage_studios_grist/issues/37)), PV, Évaluations
6. Analyse page `/analyse` : rester stub ; **Assistant essai** = FAB global (hors `/analyse`) + backend Onyxia — questions métier Grist ensuite

Visibilité users : accueil par rôle sur `/` (assistant intégré) ; feuille de route via menu compte ; **Assistant** aussi en FAB hors `/` (au-dessus du feedback) ; issues rédigées selon [`docs/issues-publiques.md`](docs/issues-publiques.md).

---

## 3. Stack & carte `src/`

- React 19, TypeScript, Vite 8, React Router 6 (`MemoryRouter`)
- DSFR `@codegouvfr/react-dsfr` ; barres TTC (missions / dépenses BDC) : `CraTtcStackBar` (même langage que PA/BDC)
- Données : `window.grist.ready` / `onRecords` / `fetchAllowlistedTable` ; table **BDC** via REST `getAccessToken` + [`gristRest.ts`](src/utils/gristRest.ts) (Sofiane / Attachments)
- **Interdit** : embarquer `VITE_GRIST_API_KEY` ou clés LLM dans le bundle

| Zone | Fichiers |
|------|----------|
| Routes | `src/App.tsx` |
| Nav | `src/layout/WidgetNav.tsx` + [`widgetNavItems.ts`](src/layout/widgetNavItems.ts) (`WIDGET_NAV_ITEMS`, groupe Budget) + `WidgetNavBackButton` / `WidgetUserMenu` (chrome Retour + menu user) |
| Pages | `src/pages/WelcomePage.tsx`, `FeuilleDeRoutePage.tsx`, `AssistantParcPage.tsx`, `Pa*.tsx`, `Bdc*.tsx`, `Missions*.tsx`, `Equipe*.tsx`, `Produits*.tsx`, `CraListView.tsx`, `CraDeclarerPage.tsx`, `CraRevueEquipePage.tsx`, `CraRecapPorteursPage.tsx`, `WeeklyCoachPage.tsx`, `regles-metier/*`, `DroitsPagesAdminPage.tsx`, `SpikeDatatablePage.tsx`, `GenererDevisPage.tsx`, `PortageProjetAdminPage.tsx`, `StubPage.tsx` |
| Accueil rôle | [`src/utils/welcomeHomeByRole.ts`](src/utils/welcomeHomeByRole.ts), [`WelcomeRoleHome`](src/components/welcome/WelcomeRoleHome.tsx), recherche [`WelcomeSearchBar`](src/components/welcome/WelcomeSearchBar.tsx) + [`welcomeSearch.ts`](src/utils/welcomeSearch.ts) (lazy Produit/Mission/Personne) |
| Contenu public | Table Grist `Kanban` + `Kanban_commentaires` (`/feuille-de-route`) ; libellés / parse dans [`src/utils/kanbanTickets.ts`](src/utils/kanbanTickets.ts) |
| Données | `src/hooks/useGristPaData.ts`, `useBdcDepensesData.ts`, `useMissionsData.ts`, `useEquipeData.ts`, `useEquipeMemberMissionsData.ts`, `GristPaContext.tsx`, `gristMap.ts`, `gristRest.ts`, `gristAccessToken.ts` |
| Sécu | `src/security/embedTrust.ts`, `NothingHerePage.tsx`, `ensureFreshBuild.ts`, `fetchTableAllowlist.ts`, `writeTableAllowlist.ts` |
| Finance / refs | `src/utils/paFinance.ts`, `montantReste.tsx`, `gristReferences.ts`, `equipeBadge.ts` |
| Dépenses BDC | `BdcDepensesPanel`, `BdcDepensesByPrestationTable`, `groupSuiviByMissionEnfant.ts`, `CraTtcStackBar` |
| Missions | `MissionsListView`, `MissionsDetailView`, `useMissionsData`, `MissionFormDrawer`, `MissionEnfantDrawer`, `MissionContexteNarrativeEditor`, `craByMission.ts` |
| Équipe | `EquipeListView`, `EquipeDetailView`, `EquipeLayout`, `useEquipeData`, `useEquipeMemberMissionsData`, `useEquipeTjmData`, `EquipeFicheMissionsSection`, `EquipeTjmHistorySection`, `EquipeFormDrawer`, `equipeList.ts`, `equipeMemberPrestations.ts`, `equipeFormFields.ts`, `equipeGristWrite.ts`, `equipeTjm.ts`, `equipeTjmGristWrite.ts` |
| CRA | `CraListView`, `CraDeclarerPage`, `CraRevueEquipePage`, `CraRecapPorteursPage`, `craList.ts`, `craDeclarer.ts`, `craRevueEquipe.ts`, `craExport.ts`, `realiseGristWrite.ts` |
| Feedback | `FeedbackWidget`, `createKanbanFeedback`, `feedbackPages` (auto Theme/Page), `writeTableAllowlist` ; conversation : `feedbackEquipe` |
| Assistant (essai) | `AssistantChatPanel` (accueil + tiroir) ; `AssistantWidget` (FAB hors `/`) ; `assistantMissionFacts` (#140) ; `assistantAsk` / `assistantConfig` ; serveur `services/assistant-essai/` — doc [`docs/fonctionnel/assistant/`](docs/fonctionnel/assistant/) |

---

## 4. Tables Grist (V1)

| Usage | tableId |
|-------|---------|
| Ancre widget + liste PA | `Plan_activite` |
| Finance PA + écrans BDC (accès full) | `BDC`, `Constatations`, `Commandes_Sofiane` |
| Onglet Dépenses fiche BDC **ou** écrans `/missions` **ou** `/cra` **ou** `/cra/declarer` **ou** `/cra/revue-equipe` **ou** `/outils/recap-porteurs` **ou** `/outils/portage-projet` **ou** `/equipe` **ou** `/produits` **ou** `/weekly` (lazy, lecture) | `Realise` (lien CRA = `Prestation` ; mission = formule `Mission`), `Missions`, `Prestations` (`Mission_parent` + `Titre_de_la_prestation` + `Portage_Projet` Ref→projet Malt), `Portage_Projet` (portages — lecture rattachement prestation + écran Admin create/update/delete + import CSV vérifié), `Equipe` (annuaire `/equipe` + `Portage` récap porteurs + identité déclaration / revue), `Equipe_TJM` (grille tarifs `/equipe` — lecture + create/update Admin), `Tableau_de_pilotage_SDPC_Produits_SDPC` (catalogue `/produits`) |
| Weekly `/weekly` (lazy) | `Weekly_phase` (phase kanban + drawer suivi : `Meteo` / `Note_ops` / `Membre_equipe` RefList→Equipe), `Weekly_agenda` (sujets / échanges drawer), `Weekly_action` (actions Ops — kanban + drawer + **lier** depuis carte mission / sujet : `Mission` · `Sujet` opt. Ref→`Weekly_agenda`, flag ready), `Weekly_coachs` (allowlist e-mails, lecture) + lecture `Missions` / `Prestations` / `Equipe` / produits |
| Fiche `/equipe/:id` (lazy, lecture — tarifs + Missions & prestations) | `Equipe_TJM` (grille historique) ; `Missions`, `Prestations` (filtre `Intervenant` = personne) ; avatar = `Equipe.Avatar` (seed) |
| Fiche `/produits/:id` (lazy, lecture — onglet Missions : prestations + CRA) | `Missions` (filtre `Produit_SDPC`), `Prestations`, `Equipe`, `Realise` (via `loadMissionsTables`) |
| Feuille de route `/feuille-de-route` (Feedback + produit, lecture + create Feedback + update colonne / corps Admin) | `Kanban` |
| Conversation tickets (create + lecture drawer) | `Kanban_commentaires` |
| Droits pages session (nav + gardes) | `Acl_profil` (lecture ; create auto si absente ; `Page_*` formules ← `Droits_pages`) |
| Matrice écrans Admin (`/outils/droits-pages`) | `Droits_pages` (lecture + update ; Owner / Admin ACL) |
| Annuaire `/equipe` (lecture + create/update Admin) | `Equipe` (identité / rôle — **pas** d’écriture `TJM` fiche) ; `Equipe_TJM` (grille tarifs create+update Admin) |
| Select auteur feedback (lecture lazy) | `Equipe` (déjà allowlistée) |

**Allowlist lecture** : uniquement via [`src/security/fetchTableAllowlist.ts`](src/security/fetchTableAllowlist.ts) (`FETCH_TABLE_ALLOWLIST`, `fetchAllowlistedTable`) **et** REST `fetchGristRecordsViaToken` (même allowlist). Pas d’ID libre depuis l’UI. Nouvelle table lecture = MAJ ce fichier + §4 + docs + [`SECURITY.md`](SECURITY.md).

**Allowlist écriture** : [`src/security/writeTableAllowlist.ts`](src/security/writeTableAllowlist.ts) — `Kanban` (create Feedback + update `Colonne_kanban` / `Resume` / `Message` Admin) ; `Kanban_commentaires` (create) ; `Missions` (create + update drawer) ; `Prestations` (create + update drawer prestation) ; `Realise` (create + update déclaration CRA + revue équipe ; lot carnet = une action `applyUserActions`) ; `Acl_profil` (create only, fiche session auto) ; `Droits_pages` (update only, page Admin) ; `Equipe` (create + update drawer Admin — sans `TJM` fiche) ; `Equipe_TJM` (create + update grille tarifs Admin) ; `Weekly_phase` (create + update phase + suivi ops drawer si colonnes Owner) ; `Weekly_agenda` (create + update + **delete** sujets — `Traite` / `Traite_le` / `Texte` titre / `Detail` / `Mission` ; delete une ligne après confirm UI ; détache `Weekly_action.Sujet` avant destroy) ; `Weekly_action` (create + update + **delete** actions Ops — `Titre` / `Statut` / `Porteur` / `Mission` / `Sujet` (opt. Ref→`Weekly_agenda`, `WEEKLY_ACTION_SUJET_COLUMN_READY`) / `Date_fin` / `Weekly_du` / `Notes` / `Fait` / `Fait_le` / `Cree_le` / `Email` ; delete une ligne après confirm UI ; lien Créer|Rattacher depuis carte/sujet) ; `BDC` (**update** cadre fiche Admin — `Nom_BdC` / `Statut` / `Montant_TTC` / `Financeur` / `BdC_Chorus` / `PA` / `Equipe2` / `Plateforme` / `SOFIANE` ; **create** court depuis le panneau Portage — `Nom_BdC` / `Statut` / `Montant_TTC` / `BdC_Chorus` / `Financeur` recopié / `Plateforme` Malt ; pas de delete). `Portage_Projet` (**create + update + delete**, écran Admin — une ligne après confirm UI ; refus si une prestation est encore liée). Delete widget limité à `Weekly_action` + `Weekly_agenda` + `Portage_Projet` (une ligne, confirm UI). `Kanban` / `Kanban_commentaires` sont aussi en **lecture** (`FETCH_TABLE_ALLOWLIST`) pour `/feuille-de-route`.

**BDC** : chargée via `docApi.getAccessToken({ readOnly: true })` → REST `/tables/BDC/records?auth=…` (jeton court, droits utilisateur) — pas de clé API dans le bundle. Attachments devis idem. **Écriture cadre** : `getTable('BDC').update` allowlisté (pas via token REST). **Création courte** depuis le panneau Portage : `getTable('BDC').create` sur le même canal, colonnes limitées (pas de devis, pas de delete).

---

## 5. Dev & publish

```bash
npm ci
npm run dev          # http://localhost:5175 — coller dans Grist
npm run lint         # = tsc --noEmit
npm run test         # node:test (helpers purs)
npm run build        # tsc + vite build (dist/ pour Pages)
```

CI : `.github/workflows/pages.yml` — job `build` sur PR et `main` ; deploy Pages uniquement sur push `main`.

URL attendue : `https://dnum-socialgouv.github.io/pilotage_studios_grist/`

---

## 6. Git — branches et PR (obligatoire)

**Interdit** : commit / push directs sur `main` (branche protégée : PR + check CI `build`).

| Convention | Exemple |
|------------|---------|
| Issue | `issue-12-liste-bdc` |
| Feature | `feat/missions-list` |
| Fix | `fix/embed-trust` |
| Chore | `chore/agents-docs` |

Flux : branche → `npm run lint && npm run build` → push → `gh pr create` → CI verte → merge (`gh pr merge --delete-branch`).

Workspace Cursor : ouvrir **uniquement** ce dépôt pour le widget — ne pas développer le widget depuis `pilotage_studios` / `.tmp-pilotage_studios_grist`.

---

## 7. Skills, rules & docs

| Fichier | Usage |
|---------|--------|
| [`docs/README.md`](docs/README.md) | Doc fonctionnelle (parcours métier) |
| [`docs/issues-publiques.md`](docs/issues-publiques.md) | Rédaction issues roadmap (repo public) |
| [`docs/portage/`](docs/portage/) | Handoff opt-in vers app sœur (agents) |
| [`docs/fonctionnel/roles/`](docs/fonctionnel/roles/) | Rôles / partage / Access Rules (HITL) |
| [`SECURITY.md`](SECURITY.md) | Menace iframe, secrets, allowlist |
| [`.cursor/skills/pilotage-grist-issue/`](.cursor/skills/pilotage-grist-issue/) | Traiter / créer une issue (+ [`DOC-FONCTIONNEL.md`](.cursor/skills/pilotage-grist-issue/DOC-FONCTIONNEL.md)) |
| [`.cursor/skills/pilotage-grist-pr/`](.cursor/skills/pilotage-grist-pr/) | Ouvrir / merger une PR (+ [`CHECKLIST.md`](.cursor/skills/pilotage-grist-pr/CHECKLIST.md)) |
| [`.cursor/skills/pilotage-grist-code-review/`](.cursor/skills/pilotage-grist-code-review/) | Revue avant merge — **uniquement** ce skill repo ; **interdit** le skill user générique `~/.cursor/skills/code-review` |
| [`.cursor/skills/pilotage-grist-kanban/`](.cursor/skills/pilotage-grist-kanban/) | Sync feuille de route kanban Grist (HITL avant écriture) |
| [`.cursor/skills/pilotage-grist-kanban-contenu/`](.cursor/skills/pilotage-grist-kanban-contenu/) | Texte cartes Produit : langage métier, pas de dump PR/SHA dans `Message` / `Resume` |
| [`.cursor/skills/grist-custom-widgets/`](.cursor/skills/grist-custom-widgets/) | API Custom Widget (ready / onRecords / fetchTable) |
| [`.cursor/rules/dsfr-tableaux.mdc`](.cursor/rules/dsfr-tableaux.mdc) | Tableaux DSFR |
| [`.cursor/rules/widget-iframe.mdc`](.cursor/rules/widget-iframe.mdc) | Contraintes iframe (always-on) |
| [`.cursor/rules/pilotage-drawers.mdc`](.cursor/rules/pilotage-drawers.mdc) | Drawers : taille fixe SM, pas de sélecteur largeur |
| [`.cursor/rules/pedagogie-non-technique.mdc`](.cursor/rules/pedagogie-non-technique.mdc) | « En clair » : brief non technique en tête des plans / issues / PR / synthèses (always-on) |
| [`.cursor/rules/design-accessibilite.mdc`](.cursor/rules/design-accessibilite.mdc) | Parcours simple, règle métier claire, accessibilité (always-on) ; base RU [`docs/ru/`](docs/ru/) |
| [`.cursor/rules/roles-matrice.mdc`](.cursor/rules/roles-matrice.mdc) | MAJ obligatoire [`docs/fonctionnel/roles/matrice-droits.md`](docs/fonctionnel/roles/matrice-droits.md) si feature / permissions (always-on) |
| [`.cursor/rules/kanban-feuille-route.mdc`](.cursor/rules/kanban-feuille-route.mdc) | Sync kanban à chaque feature / issue / correctif visible (always-on) |

MCP : [`.cursor/mcp.json.example`](.cursor/mcp.json.example) (serveurs Grist + DSFR). Dans Cursor, les namespaces exposés sont typiquement `user-grist` et `user-dsfr`.

---

## 8. Guide agent

### Avant une feature

1. Relire §1–2 et [`docs/README.md`](docs/README.md) ; **challenger la simplification**.
2. Feuille de route : skill [`pilotage-grist-kanban`](.cursor/skills/pilotage-grist-kanban/SKILL.md) (rule [`kanban-feuille-route`](.cursor/rules/kanban-feuille-route.mdc)) — proposer create / déplacement ; **HITL** avant écriture Grist.
3. Issue GitHub : skill [`pilotage-grist-issue`](.cursor/skills/pilotage-grist-issue/SKILL.md) (+ protocole doc) ; si issue **publique / roadmap** → [`docs/issues-publiques.md`](docs/issues-publiques.md).
4. PR : skill [`pilotage-grist-pr`](.cursor/skills/pilotage-grist-pr/SKILL.md) — case **Portage app solo**.
5. Avant merge : skill [`pilotage-grist-code-review`](.cursor/skills/pilotage-grist-code-review/SKILL.md) uniquement (**jamais** `~/.cursor/skills/code-review`). Après merge produit : proposer passage **Livré** via skill kanban.

### Portage vers l’app web (`pilotage_studios`)

- **Opt-in** uniquement : fiche [`docs/portage/`](docs/portage/) + issue app label `portage-from-grist`.
- Interdit : « syncer tout le widget » / monorepo forcé / bot PR web à chaque merge.
- L’agent web lit la fiche + `docs/fonctionnel/<module>/` du **widget** ; n’importe pas le runtime iframe.

### Fichiers selon la tâche

| Tâche | Lire en priorité |
|-------|------------------|
| Nouvel écran nav | §2, `App.tsx`, `WIDGET_NAV_ITEMS`, stub → playbook skill issue |
| Nouvelle table `fetchTable` | `fetchTableAllowlist.ts`, §4, SECURITY |
| PA / finance | `docs/fonctionnel/pa/`, `paFinance.ts`, `PaListView` / `PaDetailView` |
| BDC | `docs/fonctionnel/bdc/`, `BdcListView` / `BdcDetailView` |
| Missions | `docs/fonctionnel/missions/`, `useMissionsData`, `MissionsListView` / `MissionsDetailView` |
| Équipe | `docs/fonctionnel/equipe/`, `useEquipeData`, `useEquipeMemberMissionsData`, `EquipeLayout` / `EquipeListView` / `EquipeDetailView`, `EquipeAvatar` (seed `Equipe.Avatar` → DiceBear Glyphs) |
| Produits | `docs/fonctionnel/produits/`, `useProduitsData`, `useProduitMissionsData`, `ProduitsLayout` / `ProduitsListView` / `ProduitsDetailView`, `produitsList` ; lien Le PARC = map UUID→id (`src/data/parcUuidToRowId.ts`, régénérer `npm run sync:parc-uuid-map`) |
| Feedback | `docs/fonctionnel/feedback/` (+ [`alertes.md`](docs/fonctionnel/feedback/alertes.md)), `FeedbackWidget`, `writeTableAllowlist` |
| Assistant essai | `docs/fonctionnel/assistant/` (service-essai + tiroir + parc-essai) ; `AssistantWidget` ; `/assistant-parc` ; pas de clé LLM / Grist PARC dans le bundle |
| Guide règles métier | `docs/fonctionnel/regles-metier/`, `src/pages/regles-metier/`, `Page_regles_metier` (+ Owner UI [`page-regles-metier-owner.md`](docs/fonctionnel/roles/page-regles-metier-owner.md)) |
| Tableau DSFR | rule `dsfr-tableaux.mdc`, MCP `user-dsfr` |
| Embed / secrets | `embedTrust.ts`, `NothingHerePage`, `ensureFreshBuild`, SECURITY |
| Rôles / ACL document | `docs/fonctionnel/roles/` (+ **matrice-droits.md** registre vivant) ; inventaire via MCP **local** `grist-mcp-server` — hors bundle widget |
| Exploration Grist | MCP `user-grist` (lecture) — **pas** de clé dans le bundle |

### Validation

- `npm run lint && npm run build`
- Smoke iframe Grist (`localhost:5175` ou URL Pages stable) : accès **full**, Select Data = `Plan_activite`

---

## 9. Maintenance

| Événement | Action |
|-----------|--------|
| Stub → écran livré | §2 + `App.tsx` + nav ; créer `docs/fonctionnel/<module>/` ; sommaire docs |
| Nouvelle table `fetchTable` | `fetchTableAllowlist.ts` + §4 + SECURITY + docs |
| Nouvelle table écriture | `writeTableAllowlist.ts` + §4 + SECURITY + docs + confirmation HITL |
| Nouvelle rule / skill | Ligne dans §7 |
| Changement parcours UI | Mettre à jour `docs/fonctionnel/` (même PR) |
| Élargissement surface API / écriture | Lire SECURITY ; confirmation explicite + revue |
| Feature / permissions (rôles, nav, ACL) | MAJ [`docs/fonctionnel/roles/matrice-droits.md`](docs/fonctionnel/roles/matrice-droits.md) (rule `roles-matrice`) |

---

## 10. Hors scope (ne pas recréer sans demande)

- Features IA « produit » hors essai (page `/analyse`, outils métier chiffrés Grist, serveur dédié prod) — l’essai tiroir + `services/assistant-essai/` est **livré** ; ne pas y coller de clés LiteLLM
- Écriture Grist hors allowlist (`Kanban` create Feedback + update colonne / corps Resume+Message Admin, `Kanban_commentaires` create, drawer `Missions` / `Prestations` create+update, Contexte narratif mission `Demande` / `Enjeux` / `Historique` / profils & périmètre, Note studio `Suivi_resp_studio`, Liens FIGMA/Notion `Liens_FIGMA_Notion`, Docs mission upload/détachement, `Realise` create+update déclaration, `Acl_profil` create auto, `Droits_pages` update Admin, `Equipe` create+update Admin (sans `TJM` fiche), `Equipe_TJM` create+update grille Admin, `Weekly_phase` create+update, `Weekly_agenda` create+update+delete Traite/Traite_le/Texte/Detail/Mission (confirm UI, une ligne ; détache Sujet actions), `Weekly_action` create+update+delete (confirm UI, une ligne), `BDC` update cadre fiche Admin + create court panneau Portage, `Portage_Projet` create+update+delete écran Admin — une ligne, confirm UI, refus si une prestation est liée) — pas d’update/delete commentaires, pas d’édition autres champs tickets (Titre, guides…), pas de delete missions/prestations/CRA/équipe/Equipe_TJM/Weekly_phase/BDC, pas de create BDC hors panneau Portage, pas d’édition `Type_prestation` / `Date_de_fin` prestation, pas d’update/delete `Acl_profil`, pas de create/delete lignes `Droits_pages`, pas de delete `Equipe`, pas d’upload `Devis` BDC
- Imports CSV Sofiane
- Remplacer l’app `pilotage_studios`
- Kanban / notifs / mails **dans le widget** ; alertes ops = hors bundle ([`docs/fonctionnel/feedback/alertes.md`](docs/fonctionnel/feedback/alertes.md) — pas d’URL webhook dans git)
