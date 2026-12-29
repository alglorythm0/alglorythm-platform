# AlGloryThM

A Next.js App Router site and staff console for a multi-city technology community. React Server Components read PostgreSQL through Prisma. The staff console and public forms share a field registry and same-origin Next.js Route Handlers. All credentials live on the server.

## First run

Use Node 24, npm 11 and PostgreSQL. The Docker service binds to loopback on port 5462. For a fresh checkout in PowerShell run the following commands.

```powershell
npm.cmd ci
Copy-Item .env.example .env
node -e "const fs=require('fs'); fs.writeFileSync('.env',fs.readFileSync('.env','utf8').replace(/(SECRET|SALT)=/g,s=>s+require('crypto').randomBytes(36).toString('hex')))"
docker compose up -d --wait
npx.cmd prisma generate
npm.cmd run migrate
npm.cmd run seed
npm.cmd run admin -- YOUR_EMAIL
npm.cmd run dev
```

Use your own email for YOUR_EMAIL. The admin command requires an interactive terminal and reads a hidden 16–256 character password. It creates a new super admin, refuses duplicate emails and cannot reset an existing account. Keep credentials in a password manager. There are no shipped login credentials. For staff recovery, initialize a second named super admin using a trusted database connection, reset the first user's password in Staff access, then deactivate any temporary account.

Open [the site](http://localhost:3000) and [the console](http://localhost:3000/admin). Use exactly the configured APP_URL. On other systems use npm and npx without .cmd and copy the environment file with the equivalent shell command. For a local production build use `npm run build` followed by `npm start`. Use one Next server per checkout.

An existing local .env should be preserved. The setup commands above are for a fresh checkout. The seed creates missing editorial defaults and roles. Run once at initialization. Re-running can restore deleted seed records and should be a deliberate operation.

## Publishing guide

* In Pages & homepage select home to edit the three headline lines, introduction, mascot image and search metadata. Use ticker for the moving strip. Use separate lines in why and values. Set a section to Draft or Archived to remove it from the homepage. Main route functionality remains available. Remove links using Navigation. The first five published entries marked for the top bar appear directly. Other entries appear under More.
* Settings & assistant manages the brand, origin label, tagline, logo, public contact text, footer and social links. Enable Logo with an HTTPS image URL or a valid local upload URL. Social accepts one HTTPS URL per line. Disable Assistant to hide the widget and stop the endpoint. The assistant uses published FAQs and database lookups only. It does not call an external model.
* JoinFields controls optional membership fields. The recognized keys are phone, city, organization, profession, linkedin, github, interests and reason. Disable the setting to suppress all optional fields except chapter. Only a name and email are required. Authorized reviewers can search, add notes, change status and export data from their assigned inboxes. Reviews do not send email.
* Verified figures starts empty. Add a named number after confirming its source. The console and chapter event counts are computed from stored records. Set chapter status to Active only after confirmation. Assign a lead by marking Chapter lead on an active team profile.
* The originating chapter and two named founders are initialized from the supplied brief. Six events have private planning notes and no assumed timestamps. The AI initiative starts as a draft. Verify the chapter, category, schedule, venue or online instructions, consent for photos, registration method and public wording before publishing. Choose a unique lowercase hyphenated slug. Dates entered in the console are India time and stored as UTC instants. At the end instant the event moves to Past. Cancelled and postponed events retain a public explanation and cannot accept signups.
* Internal registration counts pending and approved requests against capacity. Rejection frees a seat. External registration uses the organizer's HTTPS link. Track external capacity at the external provider and close the listing here when full. Event-specific partners need both a Confirmed partner and an Event partners association. The community directory only lists confirmed community-wide partners. Gallery records link published media to events.
* Under Open roles, publish an opening and check Open to accept applications until the deadline. Use sponsorship packages for public hosted PDF brochure links. Use the image uploader for JPEG, WebP and PNG images up to 4 MB and 24 megapixels. It removes metadata and converts to WebP. Only upload content suitable for a public URL, including when attached to a draft. Delete unused or withdrawn files separately after checking references.
* Create individual certificates or import a UTF-8 CSV of 1–500 rows, at most 500 KB. Use the event database ID displayed in Events. The header is `name,eventId,category,issued,code,revoked`. Enter issued as YYYY-MM-DDTHH:mm in IST. Use true or false for revoked. Leave code empty to generate an AG-prefixed UUID. A failed import rolls back the batch. The public verifier only returns name, event name, category, date and revocation status for a matching ID tied to a public event.
* Staff access assigns users to roles. Chapter Admin requires a chapter. Editing a user invalidates that user's sessions. Permission changes apply on the next request. Only Super Admin can modify roles. The matrix allows reductions within the caps defined in lib/registry.ts. Reviewer can review and export assigned inboxes. Chapter Admin has chapter-scoped access. Event Manager handles events and associated records. Content Manager edits editorial records. Admin handles operations without managing accounts. Super Admin can access all modules. Audit logs preserve the staff identity, action, record ID and time without storing form payloads.
* Use archive and inactive states for historical content. Permanent deletion may remove dependent entries such as agenda items. Events with registrations or certificates are protected by foreign keys. CSV exports match the current search and cap at 10,000 records. Treat exported personal data as confidential.

## Quality checks

```sh
npm run check
npm test
npm run build
npx playwright install chromium --only-shell
npm run e2e
```

For browser tests use a separate local database whose name ends in _test. Point DATABASE_URL to that database, set APP_URL and NEXT_PUBLIC_SITE_URL to http://localhost:3100, use STORAGE_DRIVER=local and set independent test secrets. Apply migrations and seed the test database. Build before running Playwright. The test runner starts a fresh server on the APP_URL port. CHROME may optionally name an existing Chromium executable for local tests. Never aim tests at production. See [.github/workflows/check.yml](.github/workflows/check.yml) for the complete CI sequence.

[Operations, deployment, backups and troubleshooting](docs/operations.md) · [Design](docs/design.md) · [Artwork and generation prompts](docs/artwork.md)
