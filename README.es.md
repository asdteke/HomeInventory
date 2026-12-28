<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="client/public/brand/logo-full-dark.svg" />
    <img src="client/public/brand/logo-full-light.svg" alt="HomeInventory" width="380" />
  </picture>
</h1>

<p align="center">
  <strong>Ten siempre claro dónde está cada cosa en casa.</strong><br/>
  Un inventario doméstico privado que alojas tú, para una persona o para todo el hogar.
</p>

<p align="center">
  <a href="#funciones">Funciones</a> ·
  <a href="#instalación">Instalación</a> ·
  <a href="#seguridad">Seguridad</a> ·
  <a href="#documentación">Documentación</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshot-inventory-dark.png" />
    <img src="docs/assets/screenshot-inventory.png" alt="Inventario con fotos de cada objeto" width="100%" />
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

**Novedades de la 3.0:** interfaz rediseñada en la web, en el móvil y en la aplicación de escritorio, además de adición rápida, informe de valor y 30 días para recuperar lo eliminado. Tus datos se conservan. [Ver los cambios](CHANGELOG.md)

## Funciones

- **Encontrar:** Busca por nombre o habitación, escanea un código de barras o la etiqueta QR de una caja o un estante.
- **Añadir rápido:** Haz una foto, pega una lista entera o elige muchas fotos y ponles nombre una a una.
- **Cajas:** Anota qué hay en cada caja y dónde está, e imprime una etiqueta QR para ella.
- **Compartir el hogar:** Todos en casa ven los objetos compartidos. Lo que marques como privado solo lo ves tú.
- **Préstamos:** Mira quién tiene cada cosa y cuándo debe devolverla.
- **Recordatorios:** Fin de garantía, caducidad, pocas existencias y mantenimiento periódico, con lista de la compra.
- **Informe de valor:** Precios registrados sumados por habitación, para imprimir o abrir como hoja de cálculo.
- **Deshacer:** Los objetos eliminados se pueden recuperar durante 30 días, con sus fotos y su historial.
- **Bóveda personal:** Los registros de documentos de identidad, escrituras y códigos de acceso se cifran en tu navegador antes de enviarse.
- **Copias de seguridad:** Copias diarias automáticas de la base de datos en el servidor y exportaciones que puedes proteger con una frase de contraseña.

Funciona en el navegador, se instala en el móvil como una aplicación y tiene tema claro y oscuro en más de 100 idiomas. Los más revisados son el inglés y el turco.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/screenshot-phone-dark.png" />
    <img src="docs/assets/screenshot-phone.png" alt="Inicio, inventario y objeto en el móvil" width="86%" />
  </picture>
</p>

<p align="center">
  <img src="docs/assets/screenshot-report.png" alt="Informe de valor por habitación" width="49%" />
  <img src="docs/assets/screenshot-box-detail.png" alt="Contenido de una caja" width="49%" />
</p>

<details>
<summary>Más capturas</summary>

<br/>

<p align="center">
  <img src="docs/assets/screenshot-landing.png" alt="Página de presentación" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-boxes.png" alt="Cajas" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-borrow.png" alt="Centro de préstamos" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-vault.png" alt="Bóveda personal" width="82%" />
</p>
<p align="center">
  <img src="docs/assets/screenshot-categories.png" alt="Categorías" width="82%" />
</p>

</details>

## Instalación

### Aplicación de escritorio

La forma más sencilla de usarlo en tu propio ordenador.

1. Descarga el paquete para tu sistema desde [Releases](https://github.com/asdteke/HomeInventory/releases): `.dmg` para macOS, `.exe` o `.msi` para Windows, `.AppImage`, `.deb` o `.rpm` para Linux.
2. Abre la aplicación e instala HomeInventory. La primera instalación necesita conexión a internet.
3. Inicia HomeInventory. Para usarlo en el móvil, escanea el código QR desde la misma red.

Más detalles en la [guía de la aplicación de escritorio](GUI_LAUNCHER.md).

### Docker

```bash
curl -O https://raw.githubusercontent.com/asdteke/HomeInventory/main/docker-compose.yml
touch .env  # ajustes opcionales, ver .env.example
mkdir -p secrets
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD/secrets:/secrets" \
  ghcr.io/asdteke/homeinventory:latest node scripts/setup.mjs --docker --out /secrets
docker compose up -d
```

Después abre `http://localhost:3001`. La imagen funciona en amd64, arm64 y armv7. Para dominio, proxy inverso y actualizaciones, consulta la [guía de Docker](DOCKER.md).

### Desde el código fuente

Necesitas Node.js 22.24.0 o posterior, npm 9 o posterior y Git.

```bash
git clone https://github.com/asdteke/HomeInventory.git
cd HomeInventory
npm run install-all
npm run setup
```

`npm run setup` crea `.env` y rellena las claves con valores aleatorios seguros. Nunca sobrescribe los existentes.

Para usarlo en tu ordenador, define esto en `.env`:

```env
NODE_ENV=development
PORT=3001
SITE_URL=http://localhost:5173
```

Luego inicia la aplicación. La interfaz se abre en `http://localhost:5173` y la API en `http://localhost:3001`.

```bash
npm run dev
```

Para producción, pon tu dirección en `SITE_URL` y `NODE_ENV=production`; después compila e inicia:

```bash
npm run build
npm start
```

> **Guarda una copia de tu clave de cifrado.** Con Docker está en la carpeta `secrets/`. Desde el código fuente son `APP_ENCRYPTION_KEY` y `APP_ENCRYPTION_KEY_ID` en `.env`. Sin ella no se pueden recuperar los datos ni las fotos cifradas.

## Seguridad

- Los campos sensibles del inventario, la cuenta y el perfil se cifran con AES-256-GCM antes de guardarse.
- Las fotos también se cifran, y se eliminan sus datos de ubicación y cámara.
- Cada miembro solo ve los hogares a los que pertenece.
- El inicio de sesión admite llaves de acceso, verificación en dos pasos, dispositivos de confianza y claves de recuperación. Entrar con Google es opcional.

> **Qué puede leer el servidor:** la clave principal del inventario está en el servidor, así que quien lo administra puede descifrar el inventario. Usa la bóveda personal para lo que deba quedar fuera de su alcance.

Para informar de una vulnerabilidad, consulta [SECURITY.md](SECURITY.md). Sobre el tratamiento de los datos, la [política de privacidad](PRIVACY.md).

## Documentación

- [DOCKER.md](DOCKER.md): Docker, proxy inverso, copias y actualizaciones
- [GUI_LAUNCHER.md](GUI_LAUNCHER.md): aplicación de escritorio
- [README_ENVIRONMENT_SETUP.md](README_ENVIRONMENT_SETUP.md): ajustes y secretos
- [CHANGELOG.md](CHANGELOG.md): historial de versiones
- [ROADMAP.md](ROADMAP.md): próximos pasos
- [CONTRIBUTING.md](CONTRIBUTING.md): cómo contribuir
- [CODE_SIGNING.md](CODE_SIGNING.md): política de firma de código

Hecho con React, Express y SQLite.

## Contribuir

Los issues y pull requests son bienvenidos. Para un cambio grande, abre primero un issue.

## Licencia

[MIT](LICENSE). HomeInventory es un proyecto de código abierto independiente, sin relación con ningún producto o empresa de nombre similar.
