# Changelog

All notable changes to HomeInventory are documented here.

## v3.0.1 - Desktop Upgrade Fix

This release fixes the desktop app. The server and web client are unchanged from v3.0.0.

- Upgrading no longer stops when the usual port is busy. Before, the launcher could keep an older version in that case and fail to start it.
- The desktop app starts with its own Node.js runtime unless you chose another one. Before, it could pick up a newer Node.js from the computer that broke the database module.
- A missing or half-built database module is now repaired at start.
- Quitting the launcher with Cmd+Q or from the Dock now also stops HomeInventory. Before, it kept running in the background and held its port.
- On macOS, the launcher window no longer has a separate grey title bar.

## v3.0.0 - A New HomeInventory

The interface is new from the ground up, on the web, on phones and in the desktop app. Existing homes, accounts, photos and backups carry over.

### New

- **Recently deleted:** deleted items wait 30 days and come back with their photos, attachments, maintenance tasks and borrow history. An Undo button appears right after deleting.
- **Quick add:** type a line such as `Batteries x4`, paste a whole list, or pick many photos and name them one by one.
- **Value report:** the recorded prices of your items by room, ready to print or download as a spreadsheet. Totals are kept per currency and are not converted.
- **Share to HomeInventory:** on phones that support it, send a photo from the gallery straight into a new item.

### Interface

- New home page, inventory, item, box, borrowing, maintenance, vault, settings and sign-in screens in light and dark, with a new landing page.
- Phone app redesigned: swipe down to close sheets, a filter sheet, new icons and a clear screen when the server cannot be reached.
- Moving between pages no longer freezes the screen; a page change took about 400 ms before and about 30 ms now.
- Missing, broken and wrong texts were corrected across all 103 languages.

### Desktop app

- New launcher and app window. Translations load only when needed, which lowers memory use.
- Downloads, printing and links that open in a new tab now work inside the app window. Before, they did nothing.
- The macOS app now declares camera access, which barcode and QR scanning need in the app window.
- The launcher no longer reports its own running server as a busy port.
- macOS packages are now signed with an Apple Developer ID and notarized by Apple, so they open without the unidentified developer warning.
- The Dock icon follows the macOS icon shape. The logo is unchanged.

### Security

- Signing out ends that session on the server, and changing the password ends every other session.
- Photos and attachments are removed from disk when an account or home is deleted.
- Opening links on Windows no longer goes through the command shell.
- Production pages allow only their own inline startup script instead of every inline script.
- Malformed requests are answered with a clear error instead of a server error.

### Upgrading

- New tables are created on first start; no manual migration is needed. Make a backup before upgrading, as with every release.
- Node.js 22.24.0 or newer is required for source installations.
- Server, web client and desktop launcher are all at 3.0.0.

## v2.10.2 - Security Maintenance Release

- Updated `axios` to 1.23.0 in the server and web client to fix high-severity [CVE-2026-139876 / GHSA-6746-99mh-37fc](https://github.com/advisories/GHSA-6746-99mh-37fc) and moderate-severity [GHSA-26pv-57r2-4g6r](https://github.com/advisories/GHSA-26pv-57r2-4g6r).
- Synchronized the server, web client and desktop launcher at 2.10.2. No database migration is required.

## v2.10.1 - Security Maintenance Release

- Updated Vite to 8.3.8 in the web client and desktop launcher to fix critical [CVE-2026-140097](https://github.com/advisories/GHSA-p4f5-76q4-ffq7).
- Updated the server's semver dependency to 7.8.6 to fix [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6).
- Updated the desktop launcher's serde_json to 1.0.157 to address [RUSTSEC-2026-0650](https://rustsec.org/advisories/RUSTSEC-2026-0650.html), [RUSTSEC-2026-0649](https://rustsec.org/advisories/RUSTSEC-2026-0649.html), and [RUSTSEC-2026-0659](https://rustsec.org/advisories/RUSTSEC-2026-0659.html). Updated the yanked serde dependencies to 1.0.230.
- Updated the minimum, Docker, CI and portable Node.js runtimes to the security release [22.24.0](https://nodejs.org/en/blog/release/v22.24.0).
- Synchronized the server, web client and desktop launcher at 2.10.1. No database migration is required.

## v2.10.0 - Bulk Box Workflows

- Add up to 100 boxes at once by entering one name per line, choosing shared or personal visibility and optional placement, and reviewing the names before creation. Each box gets a unique label code.
- Select multiple boxes in the Boxes list to move them to a common room and location. Assigned items follow their boxes without changing ownership or visibility. Batch operations apply all changes or none.
- Server, web client, and desktop launcher versions are synchronized. No database migration is required.

## v2.8.9 - Security Maintenance Release

- Updated the web client to React Router 8.5.3 to address two high-severity advisories affecting server-side route discovery and data deserialization. [GHSA-2rq8-3rm6-2w8f](https://github.com/advisories/GHSA-2rq8-3rm6-2w8f) and [GHSA-qhgm-jj2j-75wj](https://github.com/advisories/GHSA-qhgm-jj2j-75wj)
- Updated the desktop launcher's manifest verification dependencies to `ed25519-dalek` 3.0.0 and `curve25519-dalek` 5.1.0, which includes the AVX-512 arithmetic fix. [RUSTSEC-2026-0620](https://rustsec.org/advisories/RUSTSEC-2026-0620.html)
- Updated `pin-project-lite` to 0.2.19 to replace the yanked 0.2.17 release.
- Synchronized the server, web client, and desktop launcher at 2.8.9. The update requires no database migration.

## v2.8.8 - Security Maintenance Release

- Updated i18next to 26.7.2 in the server and web client to fix [GHSA-6jcc-5g8w-32mx](https://github.com/advisories/GHSA-6jcc-5g8w-32mx), a denial-of-service vulnerability in translation resource merging. This addresses Dependabot alerts #137 through #140. The web client keeps its localized date and number formatting through the v26 formatter API.
- Updated the desktop launcher dependencies `cookie` to 0.18.3, `url` to 2.5.9, and `rustix` to 1.1.6 to address [RUSTSEC-2026-0594](https://rustsec.org/advisories/RUSTSEC-2026-0594.html), [RUSTSEC-2026-0592](https://rustsec.org/advisories/RUSTSEC-2026-0592.html), and [RUSTSEC-2026-0486](https://rustsec.org/advisories/RUSTSEC-2026-0486.html).
- Updated the minimum Node.js version and the pinned Docker, CI, and portable launcher runtimes to 22.23.5, which includes the [November 2026 security fixes](https://nodejs.org/en/blog/vulnerability/november-2026-security-releases/). Self-hosted source installations and custom launcher Node.js paths require a matching runtime upgrade.
- Synchronized the server, web client, and desktop launcher at v2.8.8. The update requires no database migration.

## v2.8.7 - Security Maintenance Release

- **Security (desktop launcher):** updated `tauri-plugin-updater` from 2.13.1 to 2.14.1 (and `tauri` to 2.12.2). The updater plugin now uses `zip` 9.x, so the vulnerable `zip` 4.6.1 copy is gone from the launcher and the open Dependabot alerts (GHSA-8hxf-qr8p-62x4, GHSA-q7v9-x93c-xqv3, GHSA-m665-v7pm-7grj) are resolved.
- **Dependencies:** `npm audit` reports no known vulnerabilities for the server and web client.
- **Versions:** app, web client, and launcher version numbers are synchronized to 2.8.7. No database migration is required.

## v2.8.6 - Security Maintenance Release

- **Security (desktop launcher):** updated `tokio` to 1.54.1, fixing RUSTSEC-2026-0386 (`AsyncFd::new` and related constructors could violate I/O safety).
- **Dependencies:** `npm audit` reports no known vulnerabilities for the server, web client, and launcher. The launcher's own `zip` dependency is already on 9.1.3, which includes the fixes for the ZIP extraction advisories.
- **Known open advisory:** the launcher still includes `zip` 4.6.1 through `tauri-plugin-updater` 2.13.1, so GitHub keeps three Dependabot alerts open (GHSA-8hxf-qr8p-62x4, GHSA-q7v9-x93c-xqv3, GHSA-m665-v7pm-7grj). That copy is only used to unpack a zip-format Windows update after its signature has been verified. It will be removed when the Tauri updater plugin moves to a patched `zip` release.
- **Versions:** app, web client, and launcher version numbers are synchronized to 2.8.6.

## v2.8.5 - Dependency Security Update

- **Security:** updated `multer` from 2.4.0 to 2.5.0, fixing the high-severity denial-of-service issue where a pending asynchronous `fileFilter` could keep running after request teardown (npm audit, high).
- **Security:** pinned `body-parser` to 1.20.9 in the Express dependency chain, fixing the high-severity denial-of-service issue with trailing bytes after a compressed request body (npm audit, high).
- **Security:** pinned `qs` to 6.16.1, fixing the denial-of-service issue in `qs.stringify` with `arrayFormat: "comma"` (npm audit, moderate).
- **Security (desktop launcher):** updated `rustls` to 0.23.46, `rustls-webpki` to 0.103.16, `webpki-root-certs` to 1.0.10, and the direct `zip` dependency to 9.1.3 (the launcher archive extractor was checked against the new API). These fix the RustSec advisories reported by `cargo audit` for TLS certificate handling and ZIP extraction.
- **Security:** updated `follow-redirects` to 1.16.2 in the server and web client, fixing the high-severity GHSA-mrwp-f3q8-3g9p advisory (sensitive headers and custom credentials could follow cross-realm redirects).
- **Dependencies:** updated `i18next-http-backend` in the web client to 4.0.4, fixing the low-severity query-parameter and protocol-relative URL issues in translation loading.
- **Regression coverage:** dependency security tests now require the patched `multer`, `body-parser`, and `qs` versions.
- **Coordinated release:** server, web client, managed app, and desktop launcher all target 2.8.5. No database migration is required.

## v2.8.4 - Node.js Security Update

- **Security:** updated Node.js from 22.23.3 to 22.23.4, the October 21, 2026 security release. This addresses the high-severity Brotli decoder remote-code-execution vulnerability (CVE-2026-111497), DNS input validation (CVE-2026-105482), TLS hostname validation (CVE-2026-106069), and the other fixes included in that release. See the [official Node.js advisory](https://nodejs.org/en/blog/vulnerability/october-2026-security-releases).
- **Dependencies:** updated `ip-address` to 10.7.4 to fix the IPv6 zone-identifier denial-of-service vulnerability (CVE-2026-111997 / GHSA-rxp7-6hxx-x8q5) reported by npm audit.
- **Runtime coverage:** Docker, CI, launcher portable runtimes, Windows Store packaging, package engine requirements, and installation documentation now use 22.23.4. All four portable runtime archives use the new official SHA-256 checksums.
- **Coordinated release:** server, web client, managed app, and desktop launcher all target 2.8.4. No database migration is required. Self-hosted source installations must also update their Node.js runtime; updating npm packages alone does not apply these runtime fixes.

## v2.8.3 - Security Update

- **Security:** updated Vite from 8.3.2 to 8.3.5 in both the web client and desktop launcher, resolving Dependabot alerts #128 and #129 for GHSA-698v-4r3x-3vcv (CVE-2026-112943), a Windows command-argument escaping vulnerability in the development server's editor integration.
- **Coordinated release:** server, web client, managed app, and desktop launcher all target 2.8.3. No database migration is required.

## v2.8.2 - Passkey Sign-In

- **Passkeys:** sign in with Face ID, Touch ID, Windows Hello, Android, or a security key instead of typing your password. Add, rename, and remove passkeys in **Settings → Security**; adding or removing one asks for your password (and your two-factor code when it is on). Passwords and two-factor authentication keep working as before; a passkey sign-in does not ask for the TOTP code because the passkey already requires your device and its PIN or biometrics.
- **Where passkeys work:** over HTTPS with a domain name, or at `http://localhost`. Browsers do not allow passkeys at IP addresses, so the option is hidden there (for example on phones using the launcher's LAN address) and password sign-in stays available. New settings: `PASSKEYS_ENABLED`, `WEBAUTHN_RP_ID`, `WEBAUTHN_ORIGINS`, `WEBAUTHN_RP_NAME`.
- **Admins:** the Users tab shows a **Remove passkeys** action for accounts that have passkeys, for lost or stolen devices.
- **Backups:** passkeys are part of the database and come back with server backups. Restoring under a different domain keeps them listed but marked as not usable at the new address.
- **Backups include maintenance tasks:** household backups now export and restore maintenance schedules, and the restore summary counts them. Tasks with invalid dates are skipped instead of failing the restore. Thanks to Denn-Freigeist (#41).
- **Translations:** the new texts are available in all 103 languages.

## v2.8.1 - Launcher Fixes and QA Release

- **Launcher (Windows):** Node.js and npm are now always taken from the same installation, so dependencies are no longer built for a different Node ABI than the one that starts the app (`NODE_MODULE_VERSION` errors with `better-sqlite3`). Installs already affected are repaired with `npm rebuild` before the app starts.
- **Launcher:** the app-window sidebar keeps its width while a panel closes instead of flashing wider.
- **Launcher:** translations for 72 more languages.
- **macOS:** the DMG opens with a drag-to-Applications layout and background.
- **Security:** `i18next-http-backend` updated to 4.0.2 (GHSA-xvq9-wjp8-hwqf, low severity URL validation in translation loading).

### QA fixes for 2.8.0

- **Attachments:** downloading an uploaded file no longer fails with `ENOENT`; the route now reads from `uploads/attachments`, where files are stored.
- **Inventory search:** typing in the search box keeps focus and every character; the page is no longer remounted when only the query string changes, and URL updates written by the list can no longer overwrite newer typing.
- **Labels:** the Print buttons on box, item, and shelf labels explain what to do when the launcher app window cannot open a print dialog.
- **Box locations:** creating a shelf/location from the box form works in WebKit-based windows (the menu used to close before the click registered).
- **Borrow requests:** validation errors now carry codes and are shown in the interface language.
- **Times:** UTC timestamps from SQLite are now converted to local time in Activity History, house members, dashboard, and other lists.
- **Service center:** maintenance tasks more than 30 days away show "Scheduled" instead of "Soon".
- **Launcher:** a successful backup notice in the app-window sidebar is shown as a success, not an error.
- **Setup text:** values copied from `.env.example` (for example `Your Company Ltd.` or `support@example.com`) are ignored instead of appearing in the legal pages; the legal variables are commented out in `.env.example`.

## v2.8.0 - Self-Hosting, Backups, and Launcher Release

### Highlights

- **Ready-made Docker image:** `ghcr.io/asdteke/homeinventory` is published for `linux/amd64`, `linux/arm64`, and `linux/arm/v7` with every dependency bundled, so it starts without internet access. Releases are tagged `latest`, `X.Y.Z`, and `X.Y`; `main` builds are tagged `edge`. Compose now pulls the image instead of building it. Thanks to Simon Schmid (schms27) for the original publishing workflow and pull-based setup.
- **Docker fixes:** the image now includes `vendor/` (the `uuid` link was dangling, breaking OCI Vault), writes logs to the data volume (the non-root container used to exit on startup), and the startup check accepts Docker secret files, so the documented Compose setup starts.
- **One-command secrets:** `npm run setup` creates `.env` with strong secrets, and `node scripts/setup.mjs --docker` (also runnable from the published image) writes the Compose `secrets/` files. Existing values are never overwritten.
- **Automatic server backups:** daily snapshots (keep 7 by default) with a new **Admin panel → Backups** tab to change the schedule, back up now, download, upload, delete, and restore. Restores are staged, verified against the current encryption key, and applied on the next start after a safety snapshot.
- **New-version notice:** self-hosted admins see a dismissible notice when a newer release exists. It asks GitHub only when an admin opens the panel; `UPDATE_CHECK=false` turns it off.
- **Faster, clearer desktop install:** the launcher runs the prebuilt production app on one port instead of the development server, installs only runtime dependencies, shows a real "Install" flow (no start-then-stop), and waits up to 120 seconds until the UI is served before opening it.
- **Optional updates:** Start always launches the installed version; updates are offered separately with Update now, Later, or Skip this version.
- **App window (beta):** an optional launcher mode opens HomeInventory in its own window with a sidebar of launcher controls. The classic launcher stays the default.
- **Lighter and cleaner:** production dependencies shrink from about 616 MB to about 52 MB by replacing `oci-sdk` with `oci-common` and `oci-secrets` (OCI Vault still works) and dropping unused packages. Server-side Google scraping and unofficial Google/Bing translation endpoints are removed; barcode lookup uses Open Food/Products/Beauty Facts with an identifying User-Agent, and privacy texts were updated in all locales.
- **Testing:** `npm test` runs the full suite, CI builds and boots the Docker image offline on all three architectures, and new tests cover backups, restore, a household export/import round trip, setup, and the update check.

### Upgrade notes

- No manual database migration is required. Back up the SQLite database, uploads, and your encryption key before upgrading.
- Docker: switch to the published image with `docker compose pull && docker compose up -d`. Set `HOMEINVENTORY_IMAGE=homeinventory:local` to keep using a local build.
- Automatic backups are on by default (`BACKUP_SCHEDULE=daily`, `BACKUP_KEEP=7`). They do not include uploads; back up the uploads volume separately and copy backups off the host.
- Backups are only usable with the same `APP_ENCRYPTION_KEY` (and keyring).
- The launcher updates HomeInventory itself, so it turns off the GitHub new-version check.
- Physical iOS Safari certificate and camera validation remains a separate device check.

## v2.7.4 - Dependency and Runtime Security Update

### Highlights

- **Security fixes:** Resolved 13 open Dependabot alerts by pinning Multer `2.4.0`, Undici `7.30.0`, and ip-address `10.7.3`, covering aborted uploads, TLS validation, WebSocket denial of service, shared-cache cookie disclosure, decompression, retry handling, and NAT64 classification.
- **Build-tool security:** Migrated to Tailwind CSS `4.3.3` to remove the unpatched braces recursion vulnerability (GHSA-vfj7-8cjw-p6xm), preserving theme values and adapting existing utilities with the official migration tool. Supported browsers require Safari 16.4+, Chrome 111+, or Firefox 128+.
- **Dependency refresh:** Updated compatible server, client, launcher, and translation-script dependencies, including Sharp `0.35.5`.
- **Portable runtime:** Updated the managed installation runtime, CI, and Windows store builder to Node.js `22.23.3`, with official SHA-256 pins for all four launcher platforms.
- **Coordinated release:** Server, client, managed app, desktop launcher, Tauri, Rust, lockfiles, and client fallbacks all target `2.7.4`.
- **Regression coverage:** Raised minimum patched dependency versions and added ip-address coverage.

### Upgrade notes

- No database migration is required. Back up SQLite and uploads before upgrading.
- Managed app and launcher updates must both complete before restarting.
- macOS packages use ad-hoc signing when Apple Developer ID/notarization credentials are unavailable.
- Physical iOS Safari certificate and camera validation remains a separate device check.

## v2.7.3 - Dependency Security Patch

### Highlights

- **Multer security fixes:** Pinned `multer` to `2.3.0`, closing GHSA-535w-7cp7-47q4 / CVE-2026-82333 (oversized array-index denial of service), GHSA-wc9g-mqfw-jrwm / CVE-2026-77078 (crafted field-name denial of service), and GHSA-qvfw-j98x-7q72 / CVE-2026-77063 (asynchronous file-filter size-limit bypass).
- **Sharp security fix:** Pinned `sharp` to `0.35.4`, closing GHSA-rgj7-g3m4-5g8c and its bundled libheif findings.
- **Regression coverage:** Dependency security tests now require the audited direct dependency pins as well as safe resolved lockfile versions.
- **Synchronized patch version:** Kept the server, client, managed app, desktop launcher, Tauri, Rust, lockfiles, and client fallbacks aligned at `2.7.3`.

### Upgrade notes

- No database migration or application configuration change is required.
- Back up the SQLite database and uploads before upgrading a self-hosted installation.

## v2.7.2 - Dependency Security Patch

### Highlights

- **Multer security fix:** Upgraded `multer` from `2.2.0` to `2.3.0`, resolving CVE-2026-77078 / GHSA-wc9g-mqfw-jrwm (unhandled write-stream teardown on aborted or truncated multipart uploads leaking file descriptors and causing denial of service).
- **Sharp / libheif security fix:** Upgraded `sharp` from `0.35.3` to `0.35.4`, resolving high-severity libheif vulnerabilities GHSA-g89c-p67h-r497 and GHSA-2jg2-4ch7-h545.
- **Regression coverage:** Dependency security tests now reject future lockfiles that resolve `multer` below `2.3.0` or `sharp` below `0.35.4`.
- **Synchronized patch version:** Kept the server, client, managed app, desktop launcher, Tauri, Rust, and lockfile metadata aligned at `2.7.2`.

### Upgrade notes

- No database migration or application configuration change is required.
- Back up the SQLite database and uploads before upgrading a self-hosted installation.

## v2.7.1 - Dependency Security Patch and Launcher Update Fix

### Highlights

- **Request parser security fixes:** Pinned `qs 6.16.0` across the Express/body-parser dependency chain, resolving GHSA-x5fp-wj9c-mxmx and GHSA-4mjr-xmp4-gh2g. The fixes prevent array-limit bypass and attacker-controlled `isBuffer` denial-of-service paths.
- **Browserslist security fixes:** Upgraded the client lockfile from `browserslist 4.28.1` to `4.28.8`, resolving GHSA-c83g-rgw3-j3cx and GHSA-73wf-gq98-2v4g. The fixes prevent unbounded cache growth and unsafe handling of untrusted custom statistics that could crash build or long-running tooling.
- **Selector parser security fix:** Upgraded `postcss-selector-parser` from `6.1.2` to `6.1.4`, resolving GHSA-w9m9-85wc-3x92 and its uncontrolled AST recursion denial-of-service path.
- **Regression coverage:** Dependency security tests now reject future lockfiles that resolve `qs` below `6.16.0`, `browserslist` below `4.28.7`, or `postcss-selector-parser` below `6.1.3`.
- **Synchronized patch version:** Kept the server, client, managed app, desktop launcher, Tauri, Rust, and lockfile metadata aligned at `2.7.1`.
- **Hermetic update installs:** The launcher now ensures the pinned portable Node.js `22.22.0` runtime before running managed-app `npm ci`, instead of using whatever system Node happens to be installed.
- **Update failure fix:** Resolves managed-app updates stalling at dependency installation on machines with a newer system Node (for example v26), where `better-sqlite3` has no prebuilt binary and the source build fails.

### Upgrade notes

- No database migration or application configuration change is required.
- Update the launcher first; the managed-app update then proceeds automatically.
- Rebuild the client or pull the new image so the patched frontend toolchain dependencies replace the older lockfile resolutions.
- Back up the SQLite database and uploads before upgrading a self-hosted installation.

## v2.7.0 - Offline Mobile HTTPS, Launcher Localization, and Security Polish

### Highlights

- **Optional offline mobile HTTPS:** The launcher can create an installation-specific private CA, short-lived LAN-IP server certificates, token-protected iOS/Android enrollment links, and a single-origin HTTPS gateway for camera permission without a domain, public DNS, tunnel, or external certificate service. Normal HTTP remains the default.
- **Launcher localization and setup clarity:** Added English, Turkish, German, Spanish, and French launcher interfaces; enlarged connection and certificate QR codes; clarified platform-specific certificate enrollment; and added optional random API/UI port selection.
- **Practical password policy:** HomeInventory accepts passwords from 8 characters while recommending 12 or more. Deployments may set `APP_MIN_PASSWORD_LENGTH` to a stricter value. Composition rules no longer force uppercase, lowercase, number, and symbol combinations.
- **Offline weak-password blocking:** Common, predictable, repeated, product-name, punctuation-only, and common leetspeak variants remain blocked without sending password material to an external service.
- **Account-aware brute-force protection:** Replaced the legacy one-hour hard account lock with a progressive account delay beginning on the fourth failed login and capped at 60 seconds. The existing per-IP authentication limiter remains as a secondary layer.
- **Safer upgrade behavior:** Active legacy one-hour locks are capped to the new 60-second maximum, successful login clears the account failure state, and unknown-account checks perform a fixed bcrypt comparison to reduce timing differences.
- **Consistent guidance:** Registration, recovery, reset, and settings surfaces show the same minimum and 12+ recommendation across all 103 locale packs.
- **Cleaner workspace rhythm:** Removed duplicate and mismatched dividers across Categories, admin summaries, Shopping List, Settings/About, and inventory controls; added breathing room around purchased-item actions and strengthened the Boxes Active/Archived contrast.
- **Modern Personal Vault:** Reworked setup, unlock, record, filter, note, and invoice surfaces into a lighter editorial flow without the oversized enclosing rectangle or the hard left-edge callout.
- **Consistent disclosures and focus:** Replaced nested rectangular focus/hover chrome on dashboard search and both Invoice Details disclosures with restrained theme-aware focus traces and matching rounded surfaces.
- **Photo and scanner parity:** Box photos now use the same full-size image viewer as item photos, and barcode scanner surfaces consistently inherit brand theme tokens.
- **Correct admin status:** Active filtering and badges now include every non-banned account, including administrators, while the dedicated Admin filter remains available.
- **Clear request privacy copy:** Request Item now explains policy-gated Borrow Center delivery without implying inventory browsing or promising a notification.
- **Layering fixes:** Room edit/delete tooltips rise above neighboring rows and remain readable without changing the compact action layout.
- **Synchronized release version:** Kept the public server, client, managed app, desktop launcher, Tauri, Rust, lockfiles, and client fallbacks aligned at `2.7.0`.

### Upgrade notes

- No database migration is required.
- Rebuild the client and refresh the PWA/service worker to replace cached interface and scanner assets.
- Existing password hashes remain valid and no password reset is required.
- Offline mobile HTTPS is opt-in. Enrolled phones must trust the launcher-generated public CA before the HTTPS IP address is warning-free.
- Back up the SQLite database and uploads before upgrading a self-hosted installation.

## v2.6.2 - Dependency Security Patch

### Highlights

- **Dependency vulnerability patches:** Resolved 7 security advisories across `undici` and `ip-address` dependencies.
  - Upgraded `undici` to `7.29.0` (fixing GHSA-4cwx-7wf7-3272, GHSA-jr45-8vmc-qm54, GHSA-v3r7-h72x-cjcm, GHSA-8xcm-r25x-g524, GHSA-m8rv-5g2x-5cg5: cross-user info disclosure, parse-time crash, cookie attribute injection, downstream response desynchronization, and CRLF injection).
  - Upgraded `ip-address` to `10.4.0` (fixing GHSA-22jq-vg5j-6vgg and GHSA-4xrf-jv44-h6hh: SSRF and trust-boundary check bypasses via IPv4-mapped/NAT64 misclassification and CIDR suffix handling).
- **Synchronized patch version:** Kept the server, client, managed app, desktop launcher, Tauri, Rust, and lockfile metadata aligned at `2.6.2`.

### Upgrade notes

- No database migration is required beyond the backwards-compatible v2.6 box schema already applied by the server at startup.
- Rebuild the client or pull the new image to ensure dependencies are up to date.
- Back up the SQLite database and uploads before upgrading a self-hosted installation.

## v2.6.1 - Mobile Scanner, Privacy, and Interface Polish

### Highlights

- **Clearer mobile barcode and QR scanning:** Both scanners now prefer a Full HD rear-camera stream, use one responsive app-owned scan frame, apply continuous camera focus where supported, and expose capability-aware flash and zoom presets up to the device's practical `8x` limit.
- **Reliable camera lifecycle:** Closing a scanner explicitly disables the torch before releasing the track, stale decoded frames are discarded, and **Scan again** always starts a fresh camera session instead of replaying the previous barcode or QR result.
- **Privacy-first barcode lookup:** A scan checks the signed-in household inventory locally first. External public product catalogues are contacted only after the user chooses the clearly labelled online search action; catalogue requests run concurrently and slower requests are cancelled after a result is found.
- **Faster, calmer feedback:** Removed fixed camera-start delays, avoided duplicate sound/vibration when an online lookup misses, and added a restrained detection indicator that appears only after a readable code is detected.
- **Practical item entry fixes:** Box-scoped quick add keeps the scanner available for batch capture, preserves the scanned barcode as the minimal item name, and product-catalogue photo previews can now be removed reliably on touch devices.
- **Landing and authentication polish:** Smoothed landing-page background transitions, simplified responsive navigation, refined setup/login actions, kept login/register chrome aligned, and made the create-or-join household selector both draggable and directly clickable.
- **Opaque cookie notice:** Replaced the translucent cookie-notice material with a fully opaque theme surface so page content cannot show through th.e notice in light or dark mode.
- **Localization cleanup:** Added the scanner privacy/status strings across all 103 locale packs and removed translation-pipeline artifacts caught by the release gate. English and Turkish were reviewed directly; automated parity, key-shape, and artifact checks cover every locale.
- **Synchronized patch version:** Kept the server, client, managed app, desktop launcher, Tauri, Rust, and lockfile metadata aligned at `2.6.1`.

### Upgrade notes

- No database migration is required beyond the backwards-compatible v2.6 box schema already applied by the server at startup.
- Rebuild the client and refresh the PWA/service worker so the scanner and landing-page assets replace cached v2.6.0 files.
- Camera flash and zoom remain browser- and hardware-dependent. Unsupported controls stay disabled instead of pretending that a camera setting was applied.
- Back up the SQLite database and uploads before upgrading a self-hosted installation.

## v2.6.0 - Simple Box Management

### Added

- **Household boxes:** Create, edit, archive, restore, photograph, search, and safely delete boxes with an automatically suggested label code plus optional room, location, and note.
- **Inventory-first workflow:** Boxes, rooms, and categories now live under one compact Inventory switcher instead of expanding the main sidebar.
- **Item placement:** Assign one box per item from item forms or single/multi-item selection, choose existing items from a box, scan or create an item directly in that box, and move or unassign owned items without leaving the inventory workflow.
- **Box contents and labels:** Open a full-width box view to search/filter its visible contents, review or create its room-scoped location, and print QR labels through the existing renderer in compact single-label or sheet layouts.
- **Shared and personal boxes:** Shared boxes can contain a practical mix of household items and each member's private items without changing item visibility. Personal boxes, their exact placement, and their labels stay visible only to their creator.

### Safety and compatibility

- Existing databases gain a backwards-compatible `boxes` table and nullable `items.box_id`; existing items remain unchanged and foreign keys use `ON DELETE SET NULL`.
- Shared box metadata is managed by its creator or the household owner, while members can add or move only their own items. A personal box remains creator-only in normal inventory views, including for household owners.
- A shared box reports a stable total while showing household-visible items plus the viewer's own private items. Exact placement is redacted when a shared item is stored inside another member's personal box.
- Deleting a non-empty box requires an explicit destination box or confirmation that its items should remain unassigned. Whole-container moves preserve hidden contents atomically without exposing their identifiers.
- Box moves retain item ownership and visibility; assigned items follow the box's saved room/location, while unassigned items keep their current room/location. Moves are recorded in the household activity log.
- Standard and full household-owner backups include shared and private box metadata, assignments, and archive state for disaster recovery; full backups additionally include encrypted box media. Restores remap media to unique paths and roll back staged files if the database import fails. The download dialog enables passphrase encryption by default.
- Box names, codes, notes, and media use the existing protected storage and media pipeline. Private box activity, barcode lookup, QR labels, and membership/account cleanup follow the same visibility boundary.

## v2.5.2 - Dependency Security Patch

### Highlights

- **High-severity image-processing advisory fixed:** Upgraded `sharp` from `0.34.5` to `0.35.3`, including the patched libvips `8.18.3` prebuilt runtime, to resolve GHSA-f88m-g3jw-g9cj and its inherited CVE-2026-33327, CVE-2026-33328, CVE-2026-35590, and CVE-2026-35591 findings.
- **Newly disclosed frontend advisories fixed:** Upgraded client and launcher `postcss` to `8.5.23` for GHSA-r28c-9q8g-f849, and moved the client to patched React Router `8.3.0` so GHSA-wrjc-x8rr-h8h6, GHSA-337j-9hxr-rhxg, and the newly surfaced RSC advisory GHSA-qwww-vcr4-c8h2 are all resolved without an audit exception.
- **Required compatibility updates:** Updated the client to React `19.2.7`, migrated the existing guided tour to `react-joyride 3.2.0`, and moved CI/release client builds to Node.js `22.22.0`; no v2.6.0 application functionality is included.
- **Regression coverage:** Dependency security tests now reject future `sharp`, `postcss`, or React Router resolutions below their patched minimums.
- **Patch-only scope:** Retained the v2.5.1 application feature set without introducing v2.6.0 functionality.
- **Version parity:** Synchronized root, client, launcher, Tauri, Rust, lockfile, documentation, and local/private brand metadata at `2.5.2`.

### Upgrade Notes

- Node.js `22.22.0` or newer is required to build the v2.5.2 client with React Router `8.3.0`.
- Back up the database and uploads before upgrading a self-hosted installation.
- Reinstall root dependencies and rebuild the application so the patched native image-processing runtime is present.
- Launcher users should install the `2.5.2` launcher and allow its coordinated update so both **Managed App** and **Launcher** report `v2.5.2`.

## v2.5.1 - Interface Polish, Security Updates, and Version Parity

### Highlights

- **Admin workspace redesign:** Rebuilt the management overview, summary metrics, diagnostics, filters, and empty states around aligned, softer surfaces without oversized rectangular shells or the washed-out lower-page glare.
- **Settings behavior:** Settings accordions now start collapsed on every visit, the redundant 2FA status badge was removed from the accordion heading, and theme controls retain a simple, consistent interaction.
- **Vault and item-detail polish:** Reworked Personal Vault onboarding into one focused secure flow and redesigned Borrow Tracking as a lighter status-and-history timeline instead of a large nested card.
- **Interface cleanup:** Removed duplicate add buttons from dashboard, inventory, and maintenance empty states, and removed the trailing separator below the final room row.
- **Security updates:** Upgraded `axios` to `^1.18.1` in the backend and client and pinned patched `body-parser`, redirect, form-data, and shell-command parsing dependencies; regression tests now enforce their safe minimum versions.
- **Safe managed-app updates:** Launcher updates now install only into the versioned managed-app directory, never replace a user-selected project folder, and correctly detect when no managed installation exists.
- **Version parity:** Synchronized root, client, launcher, Tauri, Rust, lockfile, and bundled managed-app metadata at `2.5.1`; CI now validates lockfile versions as well as package manifests.
- **Local package verification:** Local macOS test DMGs can use ad-hoc signing without requiring the private updater key, while publishing builds still require signed updater artifacts.

### Upgrade Notes

- Back up the database and uploads before upgrading a self-hosted installation.
- Launcher users should install the `2.5.1` launcher and allow its coordinated update so both **Managed App** and **Launcher** report `v2.5.1`.
- Public package publication still requires the managed-app manifest key and Tauri updater signing key documented in the release checklist.

## v2.5.0 - Responsive Liquid Glass, Workflow Polish, and Release Hardening

### Highlights

- **Cohesive responsive interface:** Reworked the dashboard, inventory, item details/forms, settings, Personal Vault, maintenance, shopping, borrowing, rooms, legal pages, and authentication surfaces around one restrained liquid-glass system for light and dark themes.
- **Mobile-safe navigation and overlays:** Unified the floating top/bottom navigation, side menu, dialogs, language picker, house-key view, scanners, and notifications so controls remain reachable and text does not overflow on narrow screens.
- **Inventory presentation fixes:** Simplified repeated headings, rebuilt item cards and selection controls, improved image/visibility placement, and corrected responsive detail layouts on both compact and wide viewports.
- **Readable status and feedback:** Improved toast motion, alert/empty-state contrast, security status labels, borrow-policy selection state, and notification spacing without adding heavy animation.
- **Performance-aware glass styling:** Consolidated visual tokens, reduced expensive effects where they do not add clarity, and added reduced-motion and constrained-device fallbacks.
- **Brand isolation:** Kept public HomeInventory assets and PWA metadata separate from optional local branding overlays; private/local brand directories are excluded from Git and from launcher-managed app archives.
- **Signed update enforcement:** Online managed-app manifests must now carry a valid Ed25519 signature. Release generation fails when its signing key is missing, and the launcher rejects empty or explicitly unsigned manifests.
- **Coordinated launcher updates:** Re-enabled the signed Tauri updater with a pinned public key, required complete updater assets in the release workflow, and blocked partial updates whose launcher and managed-app versions differ.
- **Launcher packaging:** Updated the launcher, Tauri, Rust, and managed-app archive metadata to `2.5.0`, retained platform package checks, and documented signing/notarization requirements in one release checklist.
- **Dependency security:** Updated production and tooling dependencies, kept moderate-or-higher npm audits in CI, and retained unit coverage for manifest signature and archive policy checks.

### Upgrade Notes

- Run `npm ci`, `npm ci --prefix client`, and `npm run build` after pulling the release.
- Back up the SQLite database and uploads before upgrading a self-hosted installation.
- Launcher publishers must configure the managed-app manifest key. Unsigned online manifests are intentionally rejected in v2.5.0.
- Launcher installations older than v2.5.0 require one final manual v2.5.0 launcher install; subsequent coordinated releases update the launcher and managed app together.
- Local/private brand overlays are not part of the open-source source archive or the HomeInventory launcher bundle.

## v2.4.0 - Inventory Operations, Labels, Alerts, and Backup Media

### Highlights

- **Advanced inventory operations:** Added multi-select, bulk category/room/location/visibility updates, bulk deletion, stock +/- actions, richer filters, and practical sorting for larger household inventories.
- **Actionable alerts:** Dashboard warnings now open focused alert detail pages for low stock, expiration dates, and overdue maintenance instead of dropping users into a broad inventory view.
- **Notification and service centers:** Added dedicated notification and service/warranty surfaces for low stock, warranty, expiration, maintenance, and borrow-return follow-up.
- **Printable QR labels:** Added item QR label sheets plus room/shelf labels with cut guides and embedded product branding for real-world storage use.
- **Multiple attachments:** Item records now support multiple additional files for photos, receipts, invoices, manuals, and service documents.
- **Encrypted activity history:** Item changes, stock updates, bulk actions, and attachment changes are recorded in a protected activity log.
- **Attachment security hardening:** Uploaded documents now receive stricter type validation, suspicious PDF actions are blocked, attachment names are encrypted at rest, and downloads are forced through safe attachment headers.
- **Dependency security:** Replaced the filesystem i18n backend with a local JSON-only backend and updated `i18next-http-middleware` to the patched version, clearing the open critical npm audit advisories.
- **Backup media coverage:** Owner backups can include item media and attachments so full restores can bring files back alongside inventory records.
- **macOS DMG polish:** The launcher DMG now includes the standard Applications shortcut so users can drag the app into Applications.
- **Brand build verification:** Custom local brand assets, PWA icons, locale overlays, and production build output were verified for branded deployment paths.
- **Version metadata synchronized:** Updated root, client, launcher, Tauri, and Rust package metadata to `2.4.0`.

### Upgrade Notes

- Run `npm run build` after pulling this release.
- Back up SQLite data and uploads before upgrading a self-hosted production deployment.
- If you use custom brand overlays, rebuild the brand bundle so the new labels, alerts, notification, and activity strings are available.

## v2.3.0 - Performance and macOS Distribution

### Highlights

- **Application optimizations:** Bundles the latest dashboard, inventory, maintenance, shopping, caching, and client build improvements in the v2.3 release line.
- **Ad-hoc macOS code signing:** ARM64 and Intel launcher applications are ad-hoc signed before DMG and updater artifacts are created, preserving bundle integrity and allowing a GUI-only Gatekeeper override where macOS permits it.
- **Managed app version selection:** Fresh launcher installations prefer the bundled managed app when it is newer than the currently published online release, preventing a v2.3 launcher from bootstrapping an older v2.2.x app.
- **Bundled managed app updates:** Existing v2.2.x managed installations now detect and can install the newer v2.3 app embedded in the launcher even before the matching GitHub release manifest is published.
- **Transactional update recovery:** Internal service restarts can complete while the updater lock is held, rollback targets the immediately previous version, and failures before a version switch no longer trigger an unnecessary downgrade.
- **Offline-first release install:** When the embedded managed app matches or exceeds the online release, the launcher installs the sealed bundled archive directly and downloads only when GitHub offers a newer app version.
- **Release verification:** macOS package jobs now verify the final application signature before creating and publishing each DMG.
- **Dependency security:** Updated Multer to `2.2.0` and undici to `7.28.0`, closing the nested multipart field, aborted upload cleanup, TLS validation, shared-cache isolation, and related newly disclosed advisories.
- **CI security gate:** Root, client, and launcher dependency audits now reject moderate-or-higher advisories, and the launcher frontend is built during normal CI validation.
- **Version metadata synchronized:** Updated root, client, launcher, Tauri, and Rust package metadata to `2.3.0`.

### Upgrade Notes

- Ad-hoc signing does not replace Apple notarization. On first launch, macOS may still require **System Settings > Privacy & Security > Open Anyway**.
- Existing HomeInventory data remains outside the launcher application bundle and is preserved during launcher upgrades.

## v2.2.3 - Launcher Local Branding Patch

### Highlights

- **Launcher branding fallback fixed:** Prevented local launcher URLs such as `127.0.0.1`, `0.0.0.0`, or IPv6 loopback addresses from being interpreted as the public brand name in the About screen and translated beta notices.
- **Version metadata synchronized:** Updated root, client, launcher, Tauri, and Rust package metadata to `2.2.3` for this small patch release.

### Upgrade Notes

- Restart the desktop launcher or rebuild the client after pulling this release so the new branding fallback is compiled into the local app bundle.

## v2.2.0 - Launcher Release, Security Patch, and Packaging Verification

### Highlights

- **Desktop launcher release line:** Published the current Tauri launcher experience as v2.2.0 packages, including one-click initialize/launch, profile start/stop, dependency detection, port checks with suggested replacements, LAN status, QR access, and automatic local browser opening after the app is ready.
- **Launcher control panel polish:** Documented and verified the launcher UI flow across setup, warm-up, running, and stopped states, plus the system console, logs/backups/settings modal, path pickers, local backup action, and advanced email/admin/port configuration fields.
- **Native packages verified:** Published and verified macOS `.dmg`/`.app.zip`, Windows `.exe`/`.msi`, and Linux `.AppImage`/`.deb`/`.rpm` artifacts from the `Launcher Packages` workflow for the v2.2.0 release.
- **Critical npm advisory fixed:** Forced transitive `shell-quote` resolution to patched `1.8.4`, closing the open critical development-scope Dependabot alert from the root lockfile.
- **Release metadata synchronized:** Updated root, client, launcher, Tauri, and workflow release markers to `2.2.0`.
- **Tauri/GLib status checked:** Tauri `2.11.2` is the latest observed Tauri release, but it still resolves the GTK3 stack through `glib 0.18.x`; the upstream `glib` advisory requires `glib 0.20.0`, so this cannot yet be truly fixed by a released Tauri update.
- **Documentation corrected:** Updated README, Docker, launcher, locale, client, roadmap, environment, changelog, and GitHub Release notes so the v2.2 section covers the launcher release/security/package work without repeating older mobile camera, TypeScript migration, or React Router patch items as new v2.2 work.

### Upgrade Notes

- Run the normal production build after pulling this release: `npm run build`.
- Back up SQLite data and uploads before upgrading a self-hosted production deployment.
- Download fresh launcher packages from the v2.2.0 GitHub Release if you use the optional desktop launcher.
- If you run through the launcher, use the fresh v2.2.0 package for the updated release metadata, package checks, and verified platform artifacts.
- The optional Linux desktop launcher still inherits Tauri's current GTK3/GLib runtime dependency chain until Tauri publishes a compatible upstream fix.

## v2.1.3 - React Router Security Patch and Mobile Camera Support

This patch release closes the React Router same-origin redirect advisory by moving to React Router 6.30.4 and keeps the mobile camera support introduced in the v2.1.x line.

### Highlights

- **Security patch:** Updated React Router `6.30.3` -> `6.30.4` and `@remix-run/router` `1.23.2` -> `1.23.3` to close the protocol-relative URL reinterpretation open redirect risk.
- **Camera capture support:** Added "Take Photo" controls to item photo and invoice photo fields so supported mobile devices open the native camera flow.
- **Gallery selection preserved:** Kept the existing file/gallery upload path through separate "Choose from Gallery" controls.
- **Localization completeness:** Maintained required localization coverage across all 100+ supported UI languages.

## v2.1.1 - Smooth Motion, Accessibility & Global Visual Polish

This release introduces UI/UX enhancements, robust unmount guards, smooth accordion transitions, and custom premium global control elements.

### Highlights

- **Custom Premium Checkbox Redesign:** Replaced native browser default checkboxes globally with custom-styled, tactile checkbox components featuring dynamic vector check icons, smooth hover scales, customizable status indicators (`var(--hi-accent)` success green), and perfect alignment across authorization, setup, legal consent, and backup encryption fields.
- **Hardware-Accelerated Accordion Transitions:** Refactored Settings sections to utilize CSS Grid-based height transitions (`0fr` -> `1fr`) with fluid ease-out curves and proper hidden overflows, eliminating visual jumping.
- **Enhanced WAI-ARIA Semantics:** Added professional accessibility hooks to Settings accordions, including automatic `id` and `aria-controls` bindings, `role="region"`, `aria-labelledby`, and dynamic `aria-hidden` properties.
- **Keyboard Focus Safeguards:** Ensured collapsed Settings sections completely bypass keyboard focus tab-indexes using dynamic CSS visibility and ARIA hidden states.
- **OS Reduced-Motion Support:** Added standard `prefers-reduced-motion` compliance to bypass accordion transition animations for users with motion sensitivities.
- **De-Cluttered Settings UI:** Replaced double-card visual nested outlines with clean, flat `.app-control-section-nested` structures.
- **Robust Async State Lifecycles:** Patched React unmount states across key asynchronous actions (Forms, Task Deletions, Performing Tasks) to eliminate post-await race conditions and console errors.

## v2.1.0 - Desktop Launcher, TypeScript, Shopping List & Smart Maintenance

This release introduces the optional desktop GUI launcher, migrates the client interface to TypeScript, and adds shopping-list plus smart-maintenance workflows.

### Highlights

- **Desktop GUI Launcher (Beta):** Added a cross-platform Tauri launcher for local setup, dependency checks, start/stop control, isolated data/uploads, backups, logs, port checks, LAN/QR access, and Node/npm path overrides.
- **Client TypeScript Migration:** Migrated the React client to TypeScript on Vite, improving build-time checks, editor feedback, and maintainability while keeping the existing app flow familiar.
- **Shopping List:** Added household-scoped shopping-list APIs and UI for manual items, inventory-linked items, completed history, and low-stock suggestions.
- **Smart Maintenance Recurrence:** Added recurring item-care tasks with day/week/month/year intervals, overdue state, completion tracking, and automatic next-due-date calculation.
- **Global Localization Verification:** Integrated and validated localized UI keys across 100+ languages with automated compliance checks (`npm run i18n:check`).

### Release Packaging

- Desktop launcher packages are intended to be attached to GitHub Releases as separate artifacts: macOS `.dmg`/`.app.zip`, Windows `.exe`/`.msi`, and Linux `.AppImage`/`.deb`/`.rpm`.
- CLI and Docker remain first-class setup paths; the launcher is optional and does not replace `npm run dev`, `npm run install-all`, or Docker deployments.

### Upgrade Notes

- Run the normal production build after pulling this release: `npm run build`.
- Back up SQLite data and uploads before upgrading a self-hosted production deployment.
- Review `.env.example` and `README_ENVIRONMENT_SETUP.md`, especially if enabling email delivery or launcher-managed local profiles.

## v2.0.0 - Redesigned Release

HomeInventory v2.0.0 is a major product refresh of the open-source household inventory app. It keeps the same privacy-first, self-hostable direction while rebuilding large parts of the user experience and hardening critical flows.

This was the previous public major release of HomeInventory before the v2.1.0 desktop and workflow line.

### Highlights

- Redesigned the main React experience across the landing page, app shell, dashboard, inventory, settings, auth, admin, legal, QR, and Personal Vault surfaces.
- Improved household-scoped security around backups, borrowing, private items, stale sessions, OAuth state, and account lockout behavior.
- Expanded and cleaned localization coverage with 100+ UI locale packs, fallback behavior, and legal translation checks.
- Refined HomeInventory PWA assets with light/dark icons, browser metadata, and updated GitHub-facing screenshots.
- Added stronger tests for auth, vault, borrowing privacy, legal translations, SQLite date handling, TOTP, and security-hardening flows.
- Improved local development startup output and release validation.

### Upgrade Notes

- Review `.env.example` and `README_ENVIRONMENT_SETUP.md` before deploying. Production instances must keep strong `JWT_SECRET`, `APP_ENCRYPTION_KEY`, and `APP_ENCRYPTION_KEY_ID` values.
- Run the normal production build after pulling this release: `npm run build`.
- Back up SQLite data and uploads before upgrading a self-hosted production deployment.
- If you maintain custom branding, review the new files under `client/public/brand` and `client/public/pwa`.

## v1.0.0 - Initial Stable Baseline

The v1.0.0 line established the original stable HomeInventory baseline: multi-house inventory management, QR/barcode workflows, Docker self-hosting, authentication, backups, encryption-at-rest support, and multilingual UI foundations.
