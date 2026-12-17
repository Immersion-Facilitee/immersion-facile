# Inventaire des interconnexions du SI Immersion Facilitée

**Mesure d’homologation** : lister les interconnexions du SI à d’autres systèmes (internes et/ou externes) et renseigner un point de contact pour chacune ; mettre à jour a minima annuellement.

| Métadonnée | Valeur |
|---|---|
| Date de revue | 2026-12-14 |
| Prochaine revue | 2027-12-14 |
| Sources | `doc/adr/application-architecture.svg` (13/11/2026), adapters `back/src`, CSP/nginx front, politique de confidentialité |
| Responsable de la revue | Guillaume Bernis, Nathalie Reyre, Enguerran Weiss |

---

## 1. Consommateurs entrants (autres SI → Immersion Facilitée)

| ID | Système | Nature | Sens | Moyen | Finalité / données (haut niveau) | Point de contact | Preuve code / doc |
|---|---|---|---|---|---|---|---|
| C-01 | Partenaires API publique (clés API) | Externe | Entrant (+ sortant via webhooks) | REST HTTPS + API key | Lecture/écriture conventions, stats établissements, recherche/offres/contact (v2/v3) | Équipe IF (gestion des clés) ;| `shared` public API v2/v3, OpenAPI `/open-api-spec` |
| C-02 | Webhooks partenaires | Externe | Sortant (callback enregistré par le partenaire) | HTTP POST | Notifications de mise à jour de convention vers `callbackUrl` | Contact par consumer en admin IF | `HttpSubscribersGateway`, `BroadcastToPartnersOnConventionUpdates` |
| C-03 | CCI / CMA / Campus CCI | Externe | Entrant (embed) | iframe | Formulaire de convention embarqué | Équipes web CCI/CMA | `front/scalingo/nginx.conf.erb` (`frame-ancestors`) |
| C-04 | 1élève1stage | Externe | Entrant | REST API v3 | Contact établissement (payload spécifique) | **À renseigner** | DTOs / OpenAPI v3 |
| C-05 | Brevo (inbound email) | Externe | Entrant | Webhook POST `/inbound-email-parsing` | Parsing d’e-mails entrants (réponses / pièces jointes) | Brevo support + équipe IF | `technicalRoutes`, `INBOUND_EMAIL_ALLOWED_IPS` |
| C-05b | Brevo (délivrabilité) | Externe | Entrant | Webhook POST `/brevo-webhooks/email-delivery-events`, header secret | État de délivrabilité des e-mails transactionnels (délivré, bounce, bloqué, spam…) | Brevo support + équipe IF | `technicalRoutes`, `BREVO_WEBHOOK_SECRET` |
| C-06 | Tally (NPS / support) | Externe | Entrant | Webhook POST signé | NPS post-convention, demandes délégation, tickets Crisp | Tally + produit IF | `technicalRoutes`, `TALLY_SIGNATURE_SECRET` |
| C-07 | ProConnect | Externe | Bidirectionnel | OAuth2 / OIDC | Authentification agences / entreprises / admins | ProConnect / DINUM | `ProConnectOAuthGateway`, `PRO_CONNECT_*` |
| C-08 | France Travail Connect (ex-PE Connect) | Externe | Bidirectionnel | OAuth2 + APIs FT | Authentification bénéficiaire ; infos conseiller / civilité | France Travail / pe.io | `HttpFtConnectGateway`, `PE_CONNECT_*`, `POLE_EMPLOI_*` |
| C-09 | Scalingo cron | Externe (PaaS) | Entrant | HTTP cron → scripts Node | Jobs planifiés (rappels, synchro INSEE, cleanup, etc.) | Scalingo support | Diagramme ; `back/src/scripts/trigger*.ts` |

*Les utilisateurs humains (bénéficiaire, entreprise, prescripteur, admin) via le front ne sont pas des interconnexions SI↔SI.*

---

## 2. Dépendances sortantes (Immersion Facilitée → autres SI)

| ID | Système | Nature | Sens | Moyen | Finalité / données (haut niveau) | Point de contact | Preuve code / doc |
|---|---|---|---|---|---|---|---|
| D-01 | APIs France Travail (pe.io) | Externe | Sortant | REST + OAuth client credentials | Diffusion conventions / bilans ; token entreprise | France Travail / pe.io | `HttpFranceTravailGateway` |
| D-02 | APIs France Travail Connect | Externe | Sortant | REST bearer | Userinfo, conseillers, coordonnées ; notif conseiller | francetravail.io | `ftConnectApi.routes.ts` |
| D-03 | La Bonne Boîte | Externe | Sortant | REST (API partenaire FT) | Enrichissement recherche entreprises | France Travail LBB | `HttpLaBonneBoiteGateway` |
| D-04 | Pass Emploi | Externe | Sortant | REST + `X-API-KEY` | Notification nouvelle offre d’immersion | Pass Emploi — **À renseigner** | `HttpPassEmploiGateway` |
| D-05 | ProConnect | Externe | Sortant | OIDC token / userinfo | AuthN utilisateurs connectés | ProConnect support | `PRO_CONNECT_BASE_URI` |
| D-06 | Brevo | Externe | Sortant (+ inbound C-06) | REST `api.sendinblue.com` | E-mails / SMS transactionnels ; marketing ; pièces jointes inbound | Brevo (voir politique de confidentialité) | `BrevoNotificationGateway*`, `BrevoEstablishmentMarketingGateway` |
| D-07 | Emailable | Externe | Sortant | REST | Validation d’adresses e-mail | Emailable | `EmailableEmailValidationGateway` |
| D-08 | OpenCage Data | Externe | Sortant | REST | Géocodage / autocomplétion d’adresses | OpenCage | `HttpAddressGateway` |
| D-09 | INSEE Sirene (API privée) | Externe | Sortant | OAuth + REST Sirene | Lookup SIRET / màj établissements | Portail API INSEE | `InseeSiretGateway` |
| D-10 | Annuaire des entreprises | Externe | Sortant | REST api.gouv.fr | Recherche SIRET / entreprise (alternative) | api.gouv.fr | `AnnuaireDesEntreprisesSiretGateway` |
| D-11 | Diagoriente | Externe | Sortant | REST + Keycloak | Recherche appellations / ROME | Diagoriente | `DiagorienteAppellationsGateway` |
| D-12 | Crisp | Externe | Bidirectionnel | REST + widget front + reverse-proxy `/aide` | Support chat, médiathèque, tickets | Crisp (voir politique de confidentialité) | `HttpCrispGateway`, nginx `/aide` |
| D-13 | Tally | Externe | Bidirectionnel | Script / iframe + webhooks | Formulaires NPS / support | Tally (voir politique de confidentialité) | CSP `tally.so` |
| D-14 | Metabase (v1 + v2) | Interne (hébergé) | Sortant (+ iframe navigateur) | JWT embed + API keys | Tableaux de bord admin / agence / établissement | Ops IF / Scalingo Metabase | `MetabaseDashboardGateway` |
| D-15 | Clever Cloud Cellar (S3) | Externe | Sortant (+ GET assets navigateur) | S3 API | Stockage documents / assets e-mail | Clever Cloud (voir politique de confidentialité) | `S3DocumentGateway`, `CELLAR_*` |
| D-16 | Générateur PDF (app Scalingo) | Interne (service frère) | Sortant | REST `/generate` + API key | HTML → PDF conventions | Équipe IF | `ScalingoPdfGeneratorGateway` |
| D-17 | Slack | Externe | Sortant | Slack Web API | Alerting ops (`#if-*-errors/notifications`) | Workspace Slack IF | `notifyTeam.ts`, `SLACK_BOT_TOKEN` |
| D-18 | Discord | Externe | Sortant | Webhook | Notifications ops (optionnel) | Serveur Discord IF | `DISCORD_WEBHOOK_URL` |
| D-19 | Sentry | Externe | Sortant | SDK HTTPS ingest | Monitoring erreurs / perf (front + back) | Sentry (voir politique de confidentialité) | `configureSentry`, CSP report |
| D-20 | TagCommander / Piano Analytics | Externe | Navigateur → eux | JS tags | Mesure d’audience | Piano / TagCommander / Équipe Mesure d'audience France Travail | `TagContainer.tsx` |
| D-21 | OpenStreetMap | Externe | Navigateur → eux | Tuiles HTTPS | Mini-carte recherche | OSM | `SearchMiniMap.tsx` |
| D-22 | France Travail Métierscope | Externe | Navigateur → eux | Liens HTTPS | Fiches métier ROME | France Travail | `shared/src/utils/searchResult.ts` |

---

## 3. Infrastructure, hébergement, observabilité

| ID | Système | Nature | Sens | Moyen | Finalité | Point de contact | Preuve |
|---|---|---|---|---|---|---|---|
| I-01 | Scalingo PaaS | Externe | Héberge le SI | HTTPS apps, addons, cron | Front, back, Metabase, Postgres, Redis, PDF | Scalingo (DPA politique de confidentialité) ; sous-jacent Outscale | ADR infra ; politique de confidentialité |
| I-02 | NGINX (front Scalingo) | Interne | Routage | Reverse proxy | SPA + proxy `/api` + `/aide` → Crisp | Équipe IF / Scalingo | `front/scalingo/nginx.conf.erb` |
| I-03 | PostgreSQL (app) | Interne (addon) | Bidirectionnel | Postgres TCP | Persistance métier | Scalingo Postgres | `DATABASE_URL` |
| I-04 | PostgreSQL (Metabase) | Interne | Bidirectionnel | Postgres | Config / dashboards Metabase | Scalingo Metabase | Diagramme ; ADR Metabase |
| I-05 | Metabase → Postgres app | Interne | Sortant (lecture) | SQL | BI / dashboards sur données prod | IF data + Scalingo | Diagramme edge **R** |
| I-06 | Redis | Interne (addon) | Bidirectionnel | Redis | Cache réponses gateways externes | Scalingo Redis | `REDIS_URL`, `CACHE=REDIS` |
| I-07 | GitHub + GitHub Actions | Externe | Bidirectionnel | HTTPS / CI | Code source + CI/CD | Org GitHub IF | `.github/workflows/*` |
| I-08 | Datadog | Externe | Observabilité | Logs / APM (à confirmer) | Monitoring (cité diagramme + politique) | Datadog | Diagramme ; politique de confidentialité |
| I-09 | Adminer | Interne (dev / outil) | Ops → DB | HTTP UI | Admin DB (surtout local) | Ops IF | docker-compose ; diagramme Tools |

---

## 4. Surfaces navigateur (CSP) — à traiter comme interconnexions côté client

| Vendor | Moyen | Rôle |
|---|---|---|
| Crisp | script + WSS + proxy `/aide` | Support |
| TagCommander / AT Internet CDN | script | Conteneur de tags → Piano |
| Piano Analytics | JS events | Audience |
| Tally | script + iframe | Formulaires |
| Metabase v1/v2 | iframe | Dashboards / stats |
| Sentry | connect + CSP report-uri | Erreurs |
| OpenStreetMap | img tiles | Cartes |
| Clever Cellar | img/media | Assets |
| hd.pe.fr | connect-src | Trafic client lié FT (tracking Tag Commander / Piano) |


## 5. Processus de mise à jour annuelle (proposition)

1. Comparer le diagramme `application-architecture.svg` et les gateways `back/src/**/adapters/*Gateway*` avec cet inventaire.
2. Mettre à jour les points de contact et la date de revue.
3. Archiver la version précédente (tag git ou copie datée).
