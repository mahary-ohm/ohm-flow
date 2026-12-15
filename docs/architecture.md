# OhmFlow - architecture et démarrage

## Décision de modèle avant migration

Le schéma Prisma initial est défini dans `apps/api/prisma/schema.prisma`. Il sépare le rattachement métier (`User.cellId`) du périmètre de traitement (`AgentCell`) et de la cellule du ticket (`Ticket.cellId`). Les relations qui portent de l'historique utilisent `Restrict`; les utilisateurs, services et cellules sont désactivés logiquement. `Ticket.version` sert au contrôle optimiste de concurrence. Une session persiste côté base, tandis que son identifiant est transporté dans un cookie HttpOnly.

La référence lisible est unique en base. Un compteur annuel verrouillé par upsert transactionnel fournit un numéro distinct sous créations concurrentes. Le schéma est validé mais aucune migration de production n'est créée dans ce workspace.

## Modules

- `apps/web`: Next.js App Router, expérience OhmFlow en français, responsive et appels HTTP avec cookies de session. Une seule application (`src/components/ohmflow-app.tsx`), rendue par le layout racine pour rester montée entre les navigations (la route `src/app/[[...slug]]/page.tsx` ne rend rien), dont l'écran et le ticket ouvert sont portés par l'adresse (table dans `src/lib/routes.ts`) : `/tickets`, `/tickets/nouveau`, `/tickets/import`, `/tickets/<id>` (lien partageable d'un ticket), `/file-de-traitement`, `/admin/utilisateurs`, `/admin/services`, `/admin/categories`, `/admin/grd`, `/profil`. Une adresse inconnue ou non autorisée pour le rôle renvoie à la vue d'ensemble.
- `apps/api`: Fastify, endpoints `/api/v1`, validation Zod, autorisation métier, Swagger sur `/docs`.
- `packages/shared`: contrats Zod et types partagés.
- PostgreSQL + Prisma: données et migrations.

## Mise en route

1. Installer Node.js 20+ et pnpm 10+; disposer de PostgreSQL 15+.
2. Copier `.env.example` vers `apps/api/.env`, renseigner `DATABASE_URL`, puis générer un secret de session aléatoire d'au moins 32 caractères.
3. `pnpm install`
4. `pnpm db:generate`
5. `pnpm db:migrate`
6. Initialiser le premier administrateur par variables d'environnement à usage unique `ADMIN_EMAIL`, `ADMIN_FIRST_NAME`, `ADMIN_LAST_NAME`, `ADMIN_PASSWORD` (au moins 16 caractères), puis `pnpm db:seed-admin`.
7. `pnpm dev` lance OhmFlow sur `http://localhost:3000` et l'API sur `http://localhost:4000`.

Le navigateur appelle `/api/v1/*` sur l'hôte du frontend ; la route Next.js `apps/web/src/app/api/v1/[...path]/route.ts` relaie vers l'API (`API_INTERNAL_URL`, par défaut `http://localhost:4000`) en transmettant l'IP du client dans `X-Forwarded-For`. Il n'y a donc ni CORS ni cookie tiers. `NEXT_PUBLIC_API_URL` permet encore de viser directement une API externe (il faut alors `WEB_ORIGIN` côté API). La session de développement utilise le stockage mémoire Fastify; configurez un store PostgreSQL/Redis avant toute mise en production, car les sessions mémoire ne survivent pas aux redémarrages et ne conviennent pas au multi-instance.

Avec le relais Next.js sur la même machine, mettre `TRUST_PROXY=loopback` dans `apps/api/.env` : l'API lit alors l'IP du client dans `X-Forwarded-For` uniquement pour les requêtes venant de 127.0.0.1 / ::1. Sans cela, toutes les requêtes semblent venir de 127.0.0.1 et la limite de 8 tentatives de connexion par 15 minutes devient commune à tous les utilisateurs. `TRUST_PROXY=true` (tous les proxys) n'est à activer que derrière un reverse proxy de confiance. Next.js conserve un `X-Forwarded-For` envoyé par le client : tant que Next.js est exposé directement, cet en-tête reste falsifiable ; un reverse proxy (nginx…) qui le réécrit règle ce point. `COOKIE_SECURE=false` est nécessaire tant que le site est servi en HTTP. Swagger (`/docs`) est désactivé quand `NODE_ENV=production`, sauf si `ENABLE_API_DOCS=true`.

## Routes principales

La référence complète des endpoints (corps, réponses, droits, erreurs) est dans [api.md](api.md).

- Authentification: `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`.
- Tickets: `GET/POST /api/v1/tickets`, `GET /api/v1/tickets/:id`, `POST /api/v1/tickets/:id/claim`, `PATCH /api/v1/tickets/:id/assignment`, `PATCH /api/v1/tickets/:id/status`, `GET/POST /api/v1/tickets/:id/comments`.
- Administration: `GET/POST/PATCH/DELETE /api/v1/users`, `GET/POST/PATCH /api/v1/services`, `GET/POST/PATCH /api/v1/cells`, `GET/POST/PATCH /api/v1/ticket-categories`, `GET/POST/PATCH /api/v1/grds`.

Les catégories de ticket sont gérées par un administrateur et désactivées logiquement. La création d’un nouveau ticket exige une catégorie active; les tickets existants peuvent rester sans catégorie.

Les GRD (gestionnaires de réseau de distribution : Enedis, SRD, GEREDIS…) sont gérés par un administrateur et désactivés logiquement. La création d'un ticket exige un GRD actif ; le PDL/PCE et le numéro de ticket Haulogy sont facultatifs et inclus dans la recherche.
- Indicateurs: `GET /api/v1/dashboard`.

## Limites fonctionnelles à traiter avant production

L'affectation admin atomique et historisée est disponible. La désactivation du dernier administrateur est protégée dans l'API. Les listes utilisateurs et tickets ont des bases paginées, mais les filtres cellule/date et les écrans d'édition complète des utilisateurs restent à compléter. Le store de session mémoire doit être remplacé par un store partagé persistant. Le contrôle CSRF dépend du couple origine SameSite; déployer web et API sous une origine maîtrisée, restreindre CORS, et ajouter un jeton CSRF si le contexte d'hébergement le demande. Ces points sont visibles et ne sont pas présentés comme achevés.

## Tests

`pnpm test` exécute les tests de contrats Zod. Ajouter une base PostgreSQL isolée et des tests d'intégration HTTP avant de valider les parcours d'autorisation en environnement de production.
