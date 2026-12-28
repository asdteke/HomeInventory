<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="client/public/brand/logo-full-dark.svg" />
    <img src="client/public/brand/logo-full-light.svg" alt="HomeInventory" width="380" />
  </picture>
</h1>

<p align="center">
  <strong>Know where everything in your home is.</strong><br/>
  A private home inventory that you host yourself, for one person or the whole household.
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#install">Install</a> ·
  <a href="#security">Security</a> ·
  <a href="#documentation">Documentation</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshot-inventory-dark.png" />
    <img src="docs/assets/screenshot-inventory.png" alt="Inventory with photos of each item" width="100%" />
  </picture>
</p>

<p align="center">
  <a href="https://github.com/asdteke/HomeInventory/releases"><img src="https://img.shields.io/github/v/release/asdteke/HomeInventory?color=111827" alt="Latest release" /></a>
  <a href="https://github.com/asdteke/HomeInventory/actions/workflows/ci.yml"><img src="https://github.com/asdteke/HomeInventory/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-111827" alt="MIT license" /></a>
</p>

<p align="center">
  <a href="README.md">English</a> ·
  <a href="README.tr.md">Türkçe</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.es.md">Español</a> ·
  <a href="README.ar.md">العربية</a>
</p>

**New in 3.0:** a redesigned interface on the web, on phones and in the desktop app, plus quick add, a value report and 30 days to restore deleted items. Your existing data carries over. [See what changed](CHANGELOG.md)

## Features

- **Find it:** Search by name or room, scan a barcode, or scan the QR label on a box or shelf.
- **Add it quickly:** Take a photo, paste a whole list, or pick many photos and name them one by one.
- **Boxes:** Record what is inside each box and where the box is, then print a QR label for it.
- **Share your home:** Everyone in the household sees the shared items. Anything you mark as private stays yours.
- **Lending:** See who has what and when it is due back.
- **Reminders:** Warranty end dates, expiry dates, low stock and recurring maintenance, with a shopping list.
- **Value report:** Recorded prices added up by room, ready to print or open as a spreadsheet.
- **Undo:** Deleted items can be restored for 30 days, with their photos and history.
- **Personal Vault:** Records for IDs, deeds and access codes are encrypted in your browser before they are sent.
- **Backups:** Automatic daily database backups on the server, and exports you can protect with a passphrase.

Runs in the browser, installs on a phone like an app, and has light and dark themes in more than 100 languages. English and Turkish are reviewed most closely.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshot-phone-dark.png" />
    <img src="docs/assets/screenshot-phone.png" alt="Home, inventory and item screens on a phone" width="86%" />
  </picture>
</p>

<p align="center">
  <img src="docs/assets/screenshot-report.png" alt="Value report by room" width="49%" />
  <img src="docs/assets/screenshot-box-detail.png" alt="Contents of a storage box" width="49%" />
</p>

<details>
<summary>More screenshots</summary>

<br/>

<p align="center">
  <img src="docs/assets/screenshot-landing.png" alt="Landing page" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-boxes.png" alt="Boxes" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-borrow.png" alt="Borrow Center" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-vault.png" alt="Personal Vault" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-categories.png" alt="Categories" width="82%" />
</p>

</details>

## Install

### Desktop app

The easiest way to run it on your own computer.

1. Download the package for your system from [Releases](https://github.com/asdteke/HomeInventory/releases): `.dmg` for macOS, `.exe` or `.msi` for Windows, `.AppImage`, `.deb` or `.rpm` for Linux.
2. Open the app and install HomeInventory. The first install needs an internet connection.
3. Start HomeInventory. To use it on your phone, scan the QR code while on the same network.

More in the [desktop app guide](GUI_LAUNCHER.md).

### Docker

```bash
curl -O https://raw.githubusercontent.com/asdteke/HomeInventory/main/docker-compose.yml
touch .env  # optional settings, see .env.example
mkdir -p secrets
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD/secrets:/secrets" \
  ghcr.io/asdteke/homeinventory:latest node scripts/setup.mjs --docker --out /secrets
docker compose up -d
```

Then open `http://localhost:3001`. The image runs on amd64, arm64 and armv7. For a domain, a reverse proxy and updates, see the [Docker guide](DOCKER.md).

### From source

You need Node.js 22.24.0 or newer, npm 9 or newer, and Git.

```bash
git clone https://github.com/asdteke/HomeInventory.git
cd HomeInventory
npm run install-all
npm run setup
```

`npm run setup` creates `.env` and fills in the keys with strong random values. It never overwrites existing ones.

To run it on your own computer, set these in `.env`:

```env
NODE_ENV=development
PORT=3001
SITE_URL=http://localhost:5173
```

Then start the app. The interface opens at `http://localhost:5173` and the API at `http://localhost:3001`.

```bash
npm run dev
```

For production, set your own address as `SITE_URL` and `NODE_ENV=production`, then build and start:

```bash
npm run build
npm start
```

> **Back up your encryption key.** With Docker it is in the `secrets/` folder. From source it is `APP_ENCRYPTION_KEY` and `APP_ENCRYPTION_KEY_ID` in `.env`. Without it, encrypted data and photos cannot be recovered.

## Security

- Sensitive inventory, account and profile fields are encrypted with AES-256-GCM before they are stored.
- Photos are encrypted too, and location and camera details are removed from them.
- Members only see the homes they belong to.
- Sign-in supports passkeys, two-step verification, trusted devices and recovery keys. Google sign-in is optional.

> **What the server can read:** the main inventory key is kept on the server, so whoever runs it can decrypt the inventory. Use Personal Vault for records that need to stay out of their reach.

To report a vulnerability, see [SECURITY.md](SECURITY.md). For how data is handled, see the [privacy policy](PRIVACY.md).

## Documentation

- [DOCKER.md](DOCKER.md): Docker, reverse proxy, backup and updates
- [GUI_LAUNCHER.md](GUI_LAUNCHER.md): desktop app
- [README_ENVIRONMENT_SETUP.md](README_ENVIRONMENT_SETUP.md): settings and secrets
- [CHANGELOG.md](CHANGELOG.md): release history
- [ROADMAP.md](ROADMAP.md): what comes next
- [CONTRIBUTING.md](CONTRIBUTING.md): how to contribute

Built with React, Express and SQLite.

## Code signing policy

HomeInventory is preparing an application to SignPath Foundation for free Windows code signing. It has not been accepted yet, so current Windows packages are not signed by SignPath. See the [code signing policy](CODE_SIGNING.md) and the [privacy policy](PRIVACY.md).

## Contributing

Issues and pull requests are welcome. For a larger change, please open an issue first.

## License

[MIT](LICENSE). HomeInventory is an independent open-source project and is not connected to any product or company with a similar name.
