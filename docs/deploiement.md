# Déploiement d'OhmFlow sur le serveur

Toutes les commandes se lancent **depuis la racine du projet** sur le serveur.

> Sur le serveur, utiliser **`pnpm db:deploy`**, jamais `pnpm db:migrate` : `db:migrate` est la commande de développement (interactive, elle peut proposer de réinitialiser la base).

---

## 1. Mise à jour (déploiement courant)

Avant de commencer : vérifier que les changements sont commités et poussés sur `main` depuis le poste de développement (`git status`, `git push`).

```bash
# 1. Arrêter l'application (Ctrl+C dans son terminal, ou avec pm2 :)
pm2 stop ohmflow

# 2. Récupérer le code
git pull origin main

# 3. Installer les dépendances (nouvelles bibliothèques éventuelles)
pnpm install

# 4. Régénérer le client Prisma puis appliquer les migrations de base de données
pnpm db:generate
pnpm db:deploy

# 5. Recompiler puis redémarrer
pnpm build
pnpm start            # ou : pm2 restart ohmflow
```

### Pourquoi cet ordre

- **Arrêter avant `db:generate`** : sous Windows, l'application en marche verrouille un fichier de Prisma (`EPERM: operation not permitted, rename ...query_engine...`).
- **`db:deploy` avant le redémarrage** : le nouveau code attend les nouvelles colonnes ; sur l'ancienne base, il échouerait.
- **`pnpm build` à chaque fois** : `pnpm start` lance `next start`, qui sert la dernière version compilée. Sans build, l'ancienne interface reste en ligne.

---

## 2. Vérifications après redémarrage

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/tickets   # attendu : 200
curl -s http://localhost:4000/health                                     # attendu : {"status":"ok"}
```

Puis dans le navigateur :

- se connecter ;
- ouvrir un ticket : l'adresse doit être `/tickets/<id>`, et un rechargement de la page doit rester sur le ticket.

---

## 3. Première installation (nouveau serveur)

Prérequis : Node.js 20+, PostgreSQL 15+, pnpm 10 (`npm i -g pnpm@10`, ou préfixer les commandes par `npx pnpm`).

```bash
# 1. Récupérer le code
git clone <url-du-dépôt> ohm-flow && cd ohm-flow

# 2. Créer la configuration de l'API, puis l'éditer (voir section 4)
cp .env.example apps/api/.env

# 3. Installer, générer le client Prisma et créer les tables
pnpm install
pnpm db:generate
pnpm db:deploy

# 4. Créer le premier administrateur (une seule fois)
ADMIN_EMAIL=admin@exemple.fr ADMIN_FIRST_NAME=Prénom ADMIN_LAST_NAME=Nom \
ADMIN_PASSWORD='au-moins-16-caracteres' pnpm db:seed-admin

# 5. Compiler et démarrer
pnpm build
pnpm start
```

Sous Windows (PowerShell), les variables de l'étape 4 se définissent ainsi :

```powershell
$env:ADMIN_EMAIL="admin@exemple.fr"; $env:ADMIN_FIRST_NAME="Prénom"; $env:ADMIN_LAST_NAME="Nom"; $env:ADMIN_PASSWORD="au-moins-16-caracteres"
pnpm db:seed-admin
```

---

## 4. Configuration `apps/api/.env` en production

```env
DATABASE_URL="postgresql://<utilisateur>:<mot-de-passe>@localhost:5432/ohm_flow?schema=public"
SESSION_SECRET="<au moins 32 caractères aléatoires>"
NODE_ENV=production
API_PORT=4000
TRUST_PROXY=loopback
COOKIE_SECURE=false
```

| Variable | Rôle |
|---|---|
| `SESSION_SECRET` | Secret des cookies de session. Générer avec `openssl rand -base64 48`. Ne jamais le commiter. |
| `TRUST_PROXY=loopback` | Nécessaire car Next.js relaie les appels vers l'API sur la même machine. Sans lui, la limite de tentatives de connexion est commune à tous les utilisateurs. |
| `COOKIE_SECURE` | `false` tant que le site est servi en **HTTP** (sinon la connexion ne fonctionne pas) ; `true` une fois en **HTTPS**. |
| `ENABLE_API_DOCS` | `true` pour exposer Swagger (`/docs`) en production. Désactivé par défaut. |
| `SMTP_SERVER`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Envoi des e-mails d'affectation de ticket (ex. Brevo : `smtp-relay.brevo.com`, port `587`). Sans `SMTP_SERVER`, aucun e-mail n'est envoyé. L'adresse `SMTP_FROM` doit être un expéditeur validé chez le fournisseur. |
| `APP_URL` | Adresse de l'interface web utilisée dans les liens des e-mails (ex. `https://ohmflow.ohm-energie.com`). Par défaut : première valeur de `WEB_ORIGIN`. |
| `UPLOAD_DIR` | Dossier des pièces jointes des tickets. Par défaut `apps/api/uploads`. Conseillé en production : un chemin absolu **hors du dossier du projet** (ex. `/var/lib/ohmflow/uploads` ou `D:\ohmflow\uploads`), pour qu'il ne soit jamais touché par une mise à jour. |

### Sauvegardes

Les pièces jointes sont des fichiers sur disque, **pas dans la base** : sauvegarder **à la fois** la base PostgreSQL (`pg_dump`) et le dossier `UPLOAD_DIR`. Une base restaurée sans ce dossier affiche les pièces jointes, mais leur téléchargement répond « fichier introuvable ».

Seul le port **3000** (Next.js) doit être accessible aux utilisateurs : le navigateur passe par le relais `/api/v1`, l'API (port 4000) n'a pas besoin d'être exposée.

---

## 5. Garder l'application en marche

`pnpm start` s'arrête avec le terminal. Utiliser un gestionnaire de processus :

```bash
# Linux, avec pm2 (première fois)
npm i -g pm2
pm2 start "pnpm start" --name ohmflow
pm2 save
pm2 startup        # suivre l'instruction affichée pour le démarrage automatique

# Ensuite
pm2 stop ohmflow
pm2 restart ohmflow
pm2 logs ohmflow
```

Sous Windows Server, créer un service avec NSSM qui lance `pnpm start` dans le dossier du projet.

---

## 6. Problèmes fréquents

| Symptôme | Cause et solution |
|---|---|
| `EADDRINUSE: address already in use :::3000` (ou `4000`) | Une ancienne instance tourne encore. L'arrêter avant de relancer. Sous Windows : `Get-NetTCPConnection -LocalPort 3000 -State Listen` pour trouver le PID, puis `Stop-Process -Id <PID>`. |
| `EPERM: operation not permitted, rename ...query_engine...` pendant `db:generate` | L'application tourne encore. L'arrêter, puis relancer `pnpm db:generate`. |
| Erreur `Unknown argument` / colonne inexistante au démarrage | Les migrations n'ont pas été appliquées : `pnpm db:deploy`. |
| Impossible de se connecter en HTTP | `COOKIE_SECURE` doit valoir `false` tant que le site n'est pas en HTTPS. |
| Tout le monde est déconnecté après un redémarrage | Normal pour l'instant : les sessions sont gardées en mémoire par l'API. |
| L'interface n'a pas changé après la mise à jour | `pnpm build` a été oublié avant `pnpm start`. |
