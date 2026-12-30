# Afrinex — site narratif et CMS

Next.js 16 (App Router, Cache Components) · Prisma 7 / PostgreSQL · Better Auth · S3 · Nodemailer.
Architecture : `../specs/AFRINEX_ARCHITECTURE.md` · plan : `../_plans/afrinex_site_et_cms.md`.

## Démarrage local

```bash
npm install                 # génère aussi le client Prisma (postinstall)
cp .env.example .env        # puis remplacer les secrets « change-me »
docker compose up -d        # Postgres 16, Mailpit (http://localhost:8025), MinIO (http://localhost:9001)
npm run db:deploy           # applique les migrations
npm run db:seed             # admin initial (SEED_ADMIN_*), thème, sections, arguments, réglages
npm run dev                 # http://localhost:3000 et http://localhost:3000/cms
```

À la première connexion, l'administrateur seedé est redirigé vers `/cms/configurer-2fa` (2FA obligatoire).

## Commandes

| Commande | Rôle |
|---|---|
| `npm run db:migrate` | Nouvelle migration en développement |
| `npm run db:studio` | Explorer la base |
| `npm run test` | Vitest |
| `npm run typecheck` | Types de routes + `tsc` |
| `npm run lint` · `npm run check:hex` | ESLint · aucun hex dans composants/features |
