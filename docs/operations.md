# Deployment and operations

## Releasing the existing site

The production branch is [main](https://github.com/krish-gaur/alglorythm-platform/tree/main). Pushes to that branch trigger the Git integration on the existing [Vercel project](https://vercel.com/lolioo/alglorythm). Use this connection for releases. Skip the initial setup below when updating the existing site.

- Check the GitHub Verify workflow. It runs against a disposable PostgreSQL service. Keep production credentials out of Actions, committed files and test fixtures.
- In Vercel, match the production deployment's source commit to the intended GitHub revision. Confirm the deployment is ready and [the production domain](https://alglorythm.vercel.app) points to it.
- Check the event selector against the current published schedule, follow an event link, and verify the staff sign-in page and a stored image. Use the local test suite to exercise writes.
- If a release fails, keep or restore the previous working deployment on the same project. Check database compatibility before rolling back. A code rollback does not undo changes to Supabase.

## Vercel and Supabase

1. Create a dedicated Supabase project. Keep backups enabled according to your recovery needs. Use a database owner for migrations and the application connection in this setup. The migrations enable row-level security without public API policies. The server enforces per-user permissions. Keep the Supabase Data API disabled for these tables if unused. Do not give client code a database password or service key.
2. Follow [Supabase's Prisma connection instructions](https://supabase.com/docs/guides/database/prisma). Supply a direct or session-mode connection to DATABASE_URL in a trusted migration terminal. Use SSL and URL-encode credentials. Run `npm ci`, `npx prisma generate`, then `npx prisma migrate deploy`. On a new database only, run `npm run seed` and `npm run admin -- YOUR_EMAIL`. Do not run migrate dev, db push, a reset or test fixtures against production.
3. Create a [public Supabase Storage bucket](https://supabase.com/docs/guides/storage/buckets/fundamentals) named media. Permit WebP objects. Keep anonymous writes, deletes and listing disabled. Only the server uploads. Public image URLs remain readable after unpublishing content. Keep private documents outside this bucket.
4. Connect a private GitHub repository to Vercel as a Next.js project. Use Node 24 and npm ci. The build script generates Prisma Client before the Next.js build. Run migrations in a controlled release step before deploying compatible code. Preview deployments need separate data and secrets. Disable previews until configured.
5. Set all production variables in Vercel. Use a real HTTPS canonical domain and database host. Configure the domain redirect so all writes originate from APP_URL. Never use the local example file for deployment.

| Variable | Production value |
| --- | --- |
| DATABASE_URL | Supabase transaction pooler URL for serverless requests with pgbouncer=true, connection_limit=1 and sslmode=require. Use a session or direct URL for the migration step. |
| APP_URL | Canonical HTTPS origin, without a path |
| NEXT_PUBLIC_SITE_URL | Same public origin at build time |
| SESSION_SECRET | Independent random server secret of at least 32 characters |
| IP_HASH_SALT | A different random secret of at least 32 characters |
| STORAGE_DRIVER | supabase |
| SUPABASE_URL | Supabase project HTTPS origin for the Supabase driver |
| SUPABASE_SECRET_KEY | Server-only Supabase secret key. Existing installations can use SUPABASE_SERVICE_ROLE_KEY instead. |

When using [Supabase on Vercel](https://vercel.com/marketplace/supabase), the application also accepts POSTGRES_PRISMA_URL when DATABASE_URL is absent on Vercel. For migrations and initial seeding explicitly set DATABASE_URL to the session or direct connection in the migration terminal. The uploader uses the [Supabase secret key header](https://supabase.com/docs/guides/api/api-keys) and keeps the legacy JWT header only for service-role keys.

Generate each secret independently with `openssl rand -hex 48`. Do not paste credentials in issues, browser scripts or deployment logs. Local development stores images in ignored uploads/. Vercel deployments reject the local storage driver. A fresh upload plus a saved media record should open from the Supabase bucket. Redeploy and verify that exact URL again, then remove the temporary record and object. Confirm homepage links, draft exclusion, sitemap, HTTPS cookies, sign in and sign out and one registration on an isolated preview before opening the site.

## Live checks

From the development checkout, run `npx tsx tests/verify-site.ts https://YOUR_CANONICAL_HOST` after each release. This probes page responses, canonical URLs, the sitemap, public detail routes, security headers, anonymous admin restrictions, an unknown certificate and the two artwork files. It does not insert business records. Do not run the fixture-based Playwright suite against production. Use an isolated database for mutations and verify the signed-in dashboard and persistent media separately.

## Backups and recovery

Use a secure terminal with a direct or session connection, a PostgreSQL client version compatible with the server and an encrypted destination. Supply credentials through a protected password file or secret manager. The commands below use libpq environment variables PGHOST, PGUSER, PGPORT, PGDATABASE and PGSSLMODE.

```sh
pg_dump --format=custom --schema=public --no-owner --no-acl --file=community.dump
pg_restore --list community.dump
pg_restore --no-owner --no-acl --exit-on-error --dbname=isolated_restore community.dump
```

Restore only to an empty isolated database. Compare migrations and counts, verify a revoked certificate, check staff permissions and test published links before cutover. Rotate SESSION_SECRET to invalidate old sessions after a restore. Back up the media bucket independently, preserving UUID object names. Update stored URLs when changing project domains. Database dumps alone do not contain the image bytes. Schedule encrypted snapshots and restore rehearsals. Restrict access to exports, define a retention period for each inbox and remove personal data when it is no longer needed.

## Security and troubleshooting

* Passwords use Node scrypt with random salts, N=131072, r=8 and p=1. Sessions last eight hours. Cookies are HTTP-only with SameSite Lax and Secure on HTTPS. Only keyed digests of session tokens are stored. See the [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
* The [Next.js nonce CSP](https://nextjs.org/docs/app/guides/content-security-policy) requires dynamic HTML. Pages use fresh database reads with per-request memoization and immutable content URLs for uploads. Do not cache authenticated responses at a shared proxy. All changes require a matching Origin. Rate buckets use the Vercel forwarded client address and an independent account digest on login. Local development shares one IP budget. Too many requests returns 429. Retry after ten minutes.
* On a 403, compare the address bar with APP_URL, including port and protocol, then check role and chapter. For 409 review duplicates, capacity, linked records or a stale edit. Refresh before saving again. Close an event before making major registration changes.
* For Prisma connection failures check the database host, SSL, credentials and pooler mode. Run `npx prisma migrate status` using a session connection. Confirm both migrations were applied and the server role can access its tables. Use `docker compose logs db` locally. Stop local Docker with `docker compose down` to retain its named volume.
* If the admin login fails, verify the bootstrap completed against the same database, that the account is active, and that SESSION_SECRET has not rotated. Only a super admin can re-enable disabled staff.
* If media uploads fail, check MIME type, dimensions, file size, the public media bucket and Storage credentials. A broken brochure link must be corrected at its external HTTPS host. Use the permanent asset URL instead of an expiring link.
* A missing draft, empty section or absence of counters can be intentional. Check publication, confirmation, active state, chapter and date filters. Search metadata for an event derives from its published title and description.
* Review npm audit on updates. Prisma CLI's transitive effect and deepmerge-ts versions are pinned through npm overrides. Test migrations and client generation when changing those versions. For an incident, restrict access, revoke sessions, rotate affected secrets, review logs and validate a clean restore before reopening.
