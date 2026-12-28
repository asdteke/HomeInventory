# GitHub Actions Release and Signing

HomeInventory v3.0.1 publishes two jointly versioned, independently verified artifact families:

- Native launcher packages and mandatory signed Tauri updater artifacts. macOS applications are code-signed; launcher updates use the separate Tauri signing key.
- The managed HomeInventory archive, shipped as `homeinventory-app.tar.gz` with an Ed25519-signed `homeinventory-app-manifest.json` and a SHA-256 digest.

The v2.5 launcher rejects online managed-app manifests with an empty or `unsigned` `signatureV2`. During the v2.5 compatibility window, the legacy `signature` field remains `unsigned` so v2.4 and older launchers can still consume the manifest; they ignore the new field, while v2.5 and newer require and verify `signatureV2`. The release job fails before publishing when the managed-app signing secret is missing. The archive builder excludes `.env`, databases, uploads, dependencies, local/private brands, and generated build output.

## Repository secrets

Required for a publishing run:

- `HOMEINVENTORY_APP_MANIFEST_PRIVATE_KEY_PEM`: Ed25519 PKCS#8 PEM private key matching the public key embedded in the launcher.

Required for every publishing run:

- `TAURI_SIGNING_PRIVATE_KEY`: private key generated with the Tauri signer.
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: password for that key, when configured.

Optional, to sign macOS packages on GitHub instead of locally:

- `MACOS_CERT_P12_BASE64` and `MACOS_CERT_PASSWORD` (or `APPLE_CERTIFICATE_P12_BASE64` and `APPLE_CERTIFICATE_PASSWORD`): the Developer ID Application certificate. The signing identity is read from it.
- For notarization, one of these sets:
  - `NOTARY_APPLE_ID`, `NOTARY_PASSWORD` (an app-specific password) and `NOTARY_TEAM_ID`
  - `APPLE_NOTARY_KEY_ID`, `APPLE_NOTARY_ISSUER_ID` and `APPLE_NOTARY_KEY_P8`

Never commit any of these values. Key rotation requires updating the corresponding public key/configuration and its verification test in the same release.

## Signing modes

- **Managed app:** release publication always requires an Ed25519 `signatureV2`. The legacy `signature: "unsigned"` marker is retained only for pre-v2.5 launcher compatibility and is never trusted by v2.5 or newer. `--allow-unsigned true` exists only for local, non-release fixtures.
- **macOS with Apple secrets:** Developer ID signing, timestamping, notarization, and stapling are performed and verified.
- **macOS without Apple secrets:** the workflow builds ad-hoc signed packages and leaves the release as a draft. Sign them on the maintainer's Mac as described below, then run `Publish Signed macOS Release`. Do not open the draft by hand.
- **Tauri updater:** updater artifacts and `latest.json` are mandatory. Publication fails if the signing key, one of the four platform updater packages, its signature, or version parity is missing.
- **Coordinated versions:** the managed app manifest and launcher updater metadata must target the same version. The launcher blocks a partial update rather than leaving the two components on different versions.

## Release workflow

1. Complete [`release-checklist.md`](release-checklist.md).
2. Confirm root, client, launcher, Tauri, Rust, and lockfile versions are all `3.0.1` with `npm run version:check`.
3. Run CI and fix every build, test, audit, archive, launcher, and Rust failure.
4. Push the matching tag, or run `Launcher Packages` manually with `publish_release=true` and `release_tag=v3.0.1`. A tag push publishes automatically when the Apple secrets exist, and leaves a draft otherwise.
5. The workflow builds the HomeInventory-only managed archive, creates its signed manifest, builds native packages, verifies macOS signatures, optionally notarizes, collects updater signatures, generates `latest.json`, verifies the complete synchronized asset set, and only then replaces the release assets.
6. Without Apple secrets, finish the draft from the maintainer's Mac. The Developer ID certificate and a `notarytool` profile stay in its keychain:

   ```bash
   gh release download v3.0.1 --pattern '*.dmg' --dir signing/in
   NOTARY_PROFILE=<profile> scripts/sign-macos-release.sh 3.0.1 signing/in signing/out
   gh release upload v3.0.1 signing/out/* --clobber
   gh workflow run publish-signed-macos.yml -f release_tag=v3.0.1 -f sha256_aarch64=<sha> -f sha256_x86_64=<sha>
   ```

   The script prints both SHA-256 values. The workflow refuses other files, signs the updater archives, verifies all assets and opens the release.
7. Download the published assets into a clean machine and repeat the checksum/signature and first-launch smoke checks before announcing the release.

Launchers published before v2.5.0 did not contain a working signed self-updater. Those installations need one final manual launcher installation from the v2.5.0 release. Starting with v2.5.0, later coordinated releases update both the launcher and managed app together.
