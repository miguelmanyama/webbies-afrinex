# Infrastructure AWS — Afrinex

Ressources AWS à créer en dehors du code (console ou CLI), région **eu-west-3 (Paris)**.
Ordre de mise en place conseillé : § 4 (base) → § 3 (médias) → § 5 (Amplify) → § 1 et § 2 (processus automatiques)
→ § 6 (vérifications). Remplacer `<domaine>` et `<domaine-cms>` par les noms réels.

## 1. Tâche planifiée — `POST /api/cron/tick` (US-240, US-241, US-243)

Toutes les 5 minutes, EventBridge Scheduler appelle le tick, qui :

- publie les sections dont `publishAt` est passé et retire celles dont `unpublishAt` est passé ;
- active le thème programmé ;
- invalide le cache du site si quelque chose a changé, y compris un début ou une fin de campagne
  (une campagne apparaît ou disparaît au plus tard 5 minutes après sa date).

Chaque élément est traité dans sa propre transaction, avec une version et une entrée de journal
au nom de « Système ». Le traitement est idempotent : deux ticks concurrents ne publient jamais deux fois.

### Mise en place

1. **Secret** : générer une valeur aléatoire d'au moins 32 caractères
   (`openssl rand -base64 48`) et la déclarer dans Amplify comme variable `CRON_SECRET`.
2. **Connexion** EventBridge (API destination) :
   - type d'autorisation : *API key* ;
   - nom de l'en-tête : `x-cron-secret` ;
   - valeur : le secret ci-dessus (stocké par EventBridge dans Secrets Manager).
3. **Destination d'API** : `https://<domaine>/api/cron/tick`, méthode `POST`, limite 1 appel / seconde.
4. **Planification** (EventBridge Scheduler) : expression `rate(5 minutes)`, cible = la destination d'API,
   politique de nouvelle tentative : 2 essais, âge maximal 4 minutes (le tick suivant prend le relais).

### Vérification

```bash
# Sans secret : 401, aucune écriture
curl -i -X POST https://<domaine>/api/cron/tick

# Avec secret : 200 + rapport { changed, published, unpublished, themes, campaignsChanged, errors }
curl -i -X POST -H "x-cron-secret: $CRON_SECRET" https://<domaine>/api/cron/tick
```

Un élément en échec est journalisé (`[scheduler] …` dans les logs Amplify) sans bloquer les autres ;
le tick répond tout de même 200 et l'élément est retenté au tick suivant.

## 2. Nettoyage des imports temporaires — règle de cycle de vie S3 (US-244)

Les fichiers sont déposés par le navigateur sous `uploads/tmp/` (URL présignée de 5 minutes), puis
déplacés sous `media/…` par la finalisation (voir § 3 pour le bucket). Un import jamais finalisé (onglet fermé, refus du
serveur) doit disparaître après 24 heures. Les médias finalisés (`media/…`) ne sont jamais concernés.

Règle à appliquer sur le bucket des médias (`S3_BUCKET`) :

```json
{
  "Rules": [
    {
      "ID": "uploads-tmp-24h",
      "Status": "Enabled",
      "Filter": { "Prefix": "uploads/tmp/" },
      "Expiration": { "Days": 1 },
      "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 1 }
    }
  ]
}
```

```bash
aws s3api put-bucket-lifecycle-configuration \
  --bucket "$S3_BUCKET" \
  --lifecycle-configuration file://infra/s3-lifecycle.json
```

S3 applique l'expiration une fois par jour : un objet peut survivre jusqu'à environ 48 heures,
ce qui reste conforme à l'objectif (aucun stockage durable de fichiers inutiles).

La seconde règle du même fichier (`noncurrent-versions-30d`) efface les **versions non courantes** au bout
de 30 jours : un média remplacé ou supprimé reste récupérable un mois (versioning, § 3), puis disparaît.

**Vérification (US-244 CA1, CA2)** : console S3 → bucket → *Management* → *Lifecycle rules* : la règle
`uploads-tmp-24h` est active et son filtre est limité au préfixe `uploads/tmp/`.

En local, MinIO (`docker-compose.yml`) accepte la même règle :
`mc ilm rule import local/$S3_BUCKET < infra/s3-lifecycle.json` (`mc ilm import` sur les anciennes versions de `mc`).

## 3. Médias — bucket S3 `afrinex-site-media` + CloudFront

| Réglage | Valeur |
| --- | --- |
| Région | `eu-west-3` |
| Accès public | **tout bloqué** (Block Public Access, 4 options) ; lecture uniquement via CloudFront |
| Chiffrement | SSE-S3 (AES-256), « Bucket Key » activée |
| Versioning | activé (récupération 30 jours, § 2) |
| Cycle de vie | `infra/s3-lifecycle.json` (§ 2) |
| CORS | `infra/s3-cors.json` : `PUT` seul, depuis le domaine du CMS (URL présignées du navigateur) |

```bash
aws s3api create-bucket --bucket afrinex-site-media --region eu-west-3 \
  --create-bucket-configuration LocationConstraint=eu-west-3
aws s3api put-public-access-block --bucket afrinex-site-media \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-encryption --bucket afrinex-site-media \
  --server-side-encryption-configuration '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"},"BucketKeyEnabled":true}]}'
aws s3api put-bucket-versioning --bucket afrinex-site-media --versioning-configuration Status=Enabled
# Remplacer l'origine du fichier par https://<domaine-cms> avant l'envoi.
aws s3api put-bucket-cors --bucket afrinex-site-media --cors-configuration file://infra/s3-cors.json
```

**CloudFront** : distribution dont l'origine est le bucket, avec **Origin Access Control** (OAC, signature
SigV4 « always ») ; la politique du bucket n'autorise `s3:GetObject` qu'au principal
`cloudfront.amazonaws.com` avec la condition `AWS:SourceArn` = ARN de la distribution.
Politique de cache `CachingOptimized` (les clés de médias sont immuables : un remplacement crée une nouvelle clé),
HTTP/2 et HTTP/3, TLS 1.2 minimum, compression activée. Domaine (ex. `media.<domaine>`) → `MEDIA_CDN_URL`
et `NEXT_PUBLIC_MEDIA_CDN_URL` ; ce domaine est aussi ajouté à la CSP par `src/proxy.ts`.

**Rôle IAM d'Amplify** (rôle de calcul SSR), limité au bucket :
`s3:PutObject`, `s3:GetObject`, `s3:DeleteObject`, `s3:CopyObject` sur `arn:aws:s3:::afrinex-site-media/*`
et `s3:ListBucket` sur le bucket. Aucune clé d'accès longue durée en production.

## 4. Base de données — RDS PostgreSQL 16 + RDS Proxy

- **Instance** : PostgreSQL 16, `db.t4g.small` (à ajuster), stockage gp3 **chiffré** (KMS par défaut),
  Multi-AZ en production, sauvegardes automatiques 7 jours, protection contre la suppression, pas d'accès public.
- **Réseau** : sous-réseaux privés ; le groupe de sécurité de la base n'accepte le port 5432 que depuis
  celui du proxy.
- **RDS Proxy** : authentification par secret Secrets Manager, **TLS exigé**, délai d'inactivité 30 min.
  Les fonctions SSR d'Amplify ouvrent beaucoup de connexions courtes : le proxy les mutualise.
- **Deux URL** :
  - `DATABASE_URL` → point de terminaison du **proxy** (`?sslmode=require`), utilisé à l'exécution ;
  - `DATABASE_URL_MIGRATE` → point de terminaison **direct** de l'instance, utilisé seulement par
    `prisma migrate deploy` au build (`amplify.yml`) : les migrations ont besoin de verrous de session
    que le proxy ne conserve pas.
- Les contraintes `CHECK` des migrations (aperçu de secours d'un projet, rendu de secours d'une scène 3D — R12)
  font partie du schéma : ne jamais les retirer à la main.

## 5. Amplify Hosting

- Application connectée au dépôt, branche `main` → production (une branche de préproduction est recommandée).
- Plateforme **WEB_COMPUTE** (SSR) ; build décrit par `amplify.yml` (Node 22 → `npm ci` → `prisma migrate deploy`
  → `next build`).
- **Compatibilité Next 16.5** : valider sur un déploiement de test (pages, Server Actions, `proxy.ts`, `'use cache'`,
  images) avant la mise en production — voir § 6.
- Domaines : `<domaine>` (site) et `<domaine-cms>` (même application, chemin `/cms`), certificats gérés par Amplify.

Variables d'environnement (secrets en **Secret** Amplify, jamais dans le dépôt) — modèle : `.env.example`.

| Variable | Valeur en production |
| --- | --- |
| `DATABASE_URL` | proxy RDS, `?sslmode=require` (secret) |
| `DATABASE_URL_MIGRATE` | instance RDS directe (secret, build uniquement) |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32` (secret) |
| `BETTER_AUTH_URL` | `https://<domaine>` |
| `S3_BUCKET` / `S3_REGION` | `afrinex-site-media` / `eu-west-3` |
| `S3_ENDPOINT`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | **non définies** (rôle IAM, § 3) |
| `MEDIA_CDN_URL`, `NEXT_PUBLIC_MEDIA_CDN_URL` | `https://media.<domaine>` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` | SES SMTP (eu-west-3) ; mot de passe en secret |
| `CRON_SECRET` | § 1 (secret) |
| `IP_HASH_SALT` | `openssl rand -hex 16` (secret) |
| `NEXT_PUBLIC_SITE_URL` | `https://<domaine>` |

`SEED_ADMIN_*` ne sert qu'au premier amorçage (`npm run db:seed` lancé une fois, à la main, contre la base de production).

## 6. Vérifications après déploiement

```bash
# Santé : 200 { status: "ok", database: "ok" } ; 503 si la base ne répond pas en 2 s
curl -i https://<domaine>/api/health

# Médias privés : 403 en direct sur S3, 200 via CloudFront
curl -I https://afrinex-site-media.s3.eu-west-3.amazonaws.com/media/<clé>
curl -I https://media.<domaine>/media/<clé>
```

- Supervision : alarme CloudWatch (ou sonde externe) sur `/api/health` toutes les minutes, alerte après 3 échecs.
- Tick planifié : § 1 « Vérification ».
- En-têtes de sécurité : la CSP et les en-têtes posés par `src/proxy.ts` sont présents sur `/` et `/cms`.
