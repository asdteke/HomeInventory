<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="client/public/brand/logo-full-dark.svg" />
    <img src="client/public/brand/logo-full-light.svg" alt="HomeInventory" width="380" />
  </picture>
</h1>

<p align="center">
  <strong>Immer wissen, wo zu Hause was ist.</strong><br/>
  Ein privates Haushaltsinventar, das du selbst hostest, für dich allein oder den ganzen Haushalt.
</p>

<p align="center">
  <a href="#funktionen">Funktionen</a> ·
  <a href="#installation">Installation</a> ·
  <a href="#sicherheit">Sicherheit</a> ·
  <a href="#dokumentation">Dokumentation</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshot-inventory-dark.png" />
    <img src="docs/assets/screenshot-inventory.png" alt="Inventar mit Fotos der Gegenstände" width="100%" />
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

**Neu in 3.0:** eine neu gestaltete Oberfläche im Web, auf dem Handy und in der Desktop-App, dazu schnelles Hinzufügen, ein Wertbericht und 30 Tage Zeit, Gelöschtes wiederherzustellen. Vorhandene Daten bleiben erhalten. [Alle Änderungen](CHANGELOG.md)

## Funktionen

- **Finden:** Nach Name oder Raum suchen, einen Barcode scannen oder das QR-Etikett an Box oder Regal scannen.
- **Schnell hinzufügen:** Ein Foto machen, eine ganze Liste einfügen oder viele Fotos auswählen und nacheinander benennen.
- **Boxen:** Festhalten, was in jeder Box liegt und wo sie steht, und ein QR-Etikett dafür drucken.
- **Haushalt teilen:** Gemeinsame Gegenstände sehen alle im Haushalt. Was du als privat markierst, siehst nur du.
- **Verleihen:** Sehen, wer was hat und wann es zurückkommt.
- **Erinnerungen:** Garantieende, Ablaufdatum, niedriger Bestand und regelmäßige Wartung, dazu eine Einkaufsliste.
- **Wertbericht:** Erfasste Preise nach Räumen summiert, zum Drucken oder als Tabelle.
- **Rückgängig machen:** Gelöschte Gegenstände lassen sich 30 Tage lang samt Fotos und Verlauf wiederherstellen.
- **Persönlicher Tresor:** Einträge für Ausweise, Urkunden und Zugangscodes werden im Browser verschlüsselt, bevor sie gesendet werden.
- **Backups:** Automatische tägliche Datenbank-Backups auf dem Server und Exporte, die du mit einer Passphrase schützen kannst.

Läuft im Browser, lässt sich auf dem Handy wie eine App installieren und bietet ein helles und ein dunkles Design in über 100 Sprachen. Am gründlichsten geprüft sind Englisch und Türkisch.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshot-phone-dark.png" />
    <img src="docs/assets/screenshot-phone.png" alt="Startseite, Inventar und Gegenstand auf dem Handy" width="86%" />
  </picture>
</p>

<p align="center">
  <img src="docs/assets/screenshot-report.png" alt="Wertbericht nach Räumen" width="49%" />
  <img src="docs/assets/screenshot-box-detail.png" alt="Inhalt einer Box" width="49%" />
</p>

<details>
<summary>Weitere Screenshots</summary>

<br/>

<p align="center">
  <img src="docs/assets/screenshot-landing.png" alt="Startseite für Besucher" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-boxes.png" alt="Boxen" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-borrow.png" alt="Ausleihcenter" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-vault.png" alt="Persönlicher Tresor" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-categories.png" alt="Kategorien" width="82%" />
</p>

</details>

## Installation

### Desktop-App

Der einfachste Weg auf dem eigenen Computer.

1. Lade das Paket für dein System unter [Releases](https://github.com/asdteke/HomeInventory/releases) herunter: `.dmg` für macOS, `.exe` oder `.msi` für Windows, `.AppImage`, `.deb` oder `.rpm` für Linux.
2. Öffne die App und installiere HomeInventory. Die erste Installation braucht eine Internetverbindung.
3. Starte HomeInventory. Für das Handy scannst du im selben Netzwerk den QR-Code.

Mehr in der [Anleitung zur Desktop-App](GUI_LAUNCHER.md).

### Docker

```bash
curl -O https://raw.githubusercontent.com/asdteke/HomeInventory/main/docker-compose.yml
touch .env  # optionale Einstellungen, siehe .env.example
mkdir -p secrets
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD/secrets:/secrets" \
  ghcr.io/asdteke/homeinventory:latest node scripts/setup.mjs --docker --out /secrets
docker compose up -d
```

Öffne danach `http://localhost:3001`. Das Image läuft auf amd64, arm64 und armv7. Zu Domain, Reverse Proxy und Updates siehe die [Docker-Anleitung](DOCKER.md).

### Aus dem Quellcode

Du brauchst Node.js 22.24.0 oder neuer, npm 9 oder neuer und Git.

```bash
git clone https://github.com/asdteke/HomeInventory.git
cd HomeInventory
npm run install-all
npm run setup
```

`npm run setup` legt `.env` an und füllt die Schlüssel mit starken Zufallswerten. Vorhandene Werte werden nie überschrieben.

Für den eigenen Computer setze in `.env`:

```env
NODE_ENV=development
PORT=3001
SITE_URL=http://localhost:5173
```

Starte dann die App. Die Oberfläche läuft unter `http://localhost:5173`, die API unter `http://localhost:3001`.

```bash
npm run dev
```

Für den Produktivbetrieb trägst du deine Adresse als `SITE_URL` und `NODE_ENV=production` ein, dann baust und startest du:

```bash
npm run build
npm start
```

> **Sichere deinen Verschlüsselungsschlüssel.** Bei Docker liegt er im Ordner `secrets/`. Bei der Installation aus dem Quellcode sind es `APP_ENCRYPTION_KEY` und `APP_ENCRYPTION_KEY_ID` in `.env`. Ohne ihn lassen sich verschlüsselte Daten und Fotos nicht wiederherstellen.

## Sicherheit

- Sensible Inventar-, Konto- und Profilfelder werden vor dem Speichern mit AES-256-GCM verschlüsselt.
- Auch Fotos werden verschlüsselt; Standort- und Kameradaten werden daraus entfernt.
- Mitglieder sehen nur die Haushalte, zu denen sie gehören.
- Die Anmeldung unterstützt Passkeys, Zwei-Faktor-Authentifizierung, vertrauenswürdige Geräte und Wiederherstellungsschlüssel. Google-Anmeldung ist optional.

> **Was der Server lesen kann:** Der Hauptschlüssel liegt auf dem Server. Wer ihn betreibt, kann das Inventar also entschlüsseln. Nutze den persönlichen Tresor für Einträge, auf die auch der Betreiber keinen Zugriff haben soll.

Sicherheitslücken meldest du über [SECURITY.md](SECURITY.md). Zum Umgang mit Daten siehe die [Datenschutzerklärung](PRIVACY.md).

## Dokumentation

- [DOCKER.md](DOCKER.md): Docker, Reverse Proxy, Backup und Updates
- [GUI_LAUNCHER.md](GUI_LAUNCHER.md): Desktop-App
- [README_ENVIRONMENT_SETUP.md](README_ENVIRONMENT_SETUP.md): Einstellungen und Secrets
- [CHANGELOG.md](CHANGELOG.md): Versionsverlauf
- [ROADMAP.md](ROADMAP.md): was als Nächstes kommt
- [CONTRIBUTING.md](CONTRIBUTING.md): wie du beitragen kannst
- [CODE_SIGNING.md](CODE_SIGNING.md): Richtlinie zur Codesignierung

Entwickelt mit React, Express und SQLite.

## Mitwirken

Issues und Pull Requests sind willkommen. Bei größeren Änderungen öffne bitte zuerst ein Issue.

## Lizenz

[MIT](LICENSE). HomeInventory ist ein unabhängiges Open-Source-Projekt und steht mit keinem Produkt oder Unternehmen ähnlichen Namens in Verbindung.
