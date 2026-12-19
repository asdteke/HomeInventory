import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const lockfile = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));
const packageManifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const clientLockfile = JSON.parse(readFileSync(new URL('../client/package-lock.json', import.meta.url), 'utf8'));
const launcherLockfile = JSON.parse(readFileSync(new URL('../apps/launcher/package-lock.json', import.meta.url), 'utf8'));
const launcherRustDir = new URL('../apps/launcher/src-tauri/src/', import.meta.url);
const launcherRust = readdirSync(launcherRustDir)
    .filter((name) => name.endsWith('.rs'))
    .sort()
    .map((name) => readFileSync(new URL(name, launcherRustDir), 'utf8'))
    .join('\n');
const storeBuildScript = readFileSync(new URL('../scripts/build-store-windows.mjs', import.meta.url), 'utf8');

function numericVersion(version) {
    return String(version || '').split('.').map((part) => Number.parseInt(part, 10) || 0);
}

function isAtLeast(actual, minimum) {
    const actualParts = numericVersion(actual);
    const minimumParts = numericVersion(minimum);
    const length = Math.max(actualParts.length, minimumParts.length);

    for (let index = 0; index < length; index += 1) {
        const actualPart = actualParts[index] || 0;
        const minimumPart = minimumParts[index] || 0;
        if (actualPart !== minimumPart) {
            return actualPart > minimumPart;
        }
    }

    return true;
}

test('security-sensitive dependencies stay above patched versions', () => {
    const multerVersion = lockfile.packages?.['node_modules/multer']?.version;
    const semverVersion = lockfile.packages?.['node_modules/semver']?.version;
    const undiciVersion = lockfile.packages?.['node_modules/undici']?.version;
    const ipAddressVersion = lockfile.packages?.['node_modules/ip-address']?.version;
    const bodyParserVersion = lockfile.packages?.['node_modules/body-parser']?.version;
    const shellQuoteVersion = lockfile.packages?.['node_modules/shell-quote']?.version;
    const qsVersion = lockfile.packages?.['node_modules/qs']?.version;
    const axiosVersion = lockfile.packages?.['node_modules/axios']?.version;
    const clientAxiosVersion = clientLockfile.packages?.['node_modules/axios']?.version;
    const followRedirectsVersion = lockfile.packages?.['node_modules/follow-redirects']?.version;
    const clientFollowRedirectsVersion = clientLockfile.packages?.['node_modules/follow-redirects']?.version;
    const formDataVersion = lockfile.packages?.['node_modules/form-data']?.version;
    const clientFormDataVersion = clientLockfile.packages?.['node_modules/form-data']?.version;
    const i18nextVersion = lockfile.packages?.['node_modules/i18next']?.version;
    const clientI18nextVersion = clientLockfile.packages?.['node_modules/i18next']?.version;
    const i18nextHttpMiddlewareVersion = lockfile.packages?.['node_modules/i18next-http-middleware']?.version;
    const i18nextFsBackendVersion = lockfile.packages?.['node_modules/i18next-fs-backend']?.version;
    const sharpVersion = lockfile.packages?.['node_modules/sharp']?.version;
    const clientPostcssVersion = clientLockfile.packages?.['node_modules/postcss']?.version;
    const clientBrowserslistVersion = clientLockfile.packages?.['node_modules/browserslist']?.version;
    const clientPostcssSelectorParserVersion = clientLockfile.packages?.['node_modules/postcss-selector-parser']?.version;
    const launcherPostcssVersion = launcherLockfile.packages?.['node_modules/postcss']?.version;
    const reactRouterVersion = clientLockfile.packages?.['node_modules/react-router']?.version;
    const reactRouterDomVersion = clientLockfile.packages?.['node_modules/react-router-dom']?.version;

    assert.ok(isAtLeast(semverVersion, '7.8.6'), `semver ${semverVersion} is below patched 7.8.6`);
    assert.ok(isAtLeast(multerVersion, '2.5.0'), `multer ${multerVersion} is below patched 2.5.0`);
    // undici was only pulled in by cheerio; it may be absent from the lockfile.
    assert.ok(
        undiciVersion === undefined || isAtLeast(undiciVersion, '7.29.1'),
        `undici ${undiciVersion} is below patched 7.29.1`
    );
    assert.ok(isAtLeast(ipAddressVersion, '10.7.4'), `ip-address ${ipAddressVersion} is below patched 10.7.4`);
    assert.ok(isAtLeast(bodyParserVersion, '1.20.9'), `body-parser ${bodyParserVersion} is below patched 1.20.9`);
    assert.ok(isAtLeast(shellQuoteVersion, '1.10.0'), `shell-quote ${shellQuoteVersion} is below patched 1.10.0`);
    assert.ok(isAtLeast(qsVersion, '6.16.1'), `qs ${qsVersion} is below patched 6.16.1`);
    assert.ok(isAtLeast(axiosVersion, '1.18.1'), `root axios ${axiosVersion} is below patched 1.18.1`);
    assert.ok(isAtLeast(clientAxiosVersion, '1.18.1'), `client axios ${clientAxiosVersion} is below patched 1.18.1`);
    assert.ok(isAtLeast(followRedirectsVersion, '1.16.2'), `root follow-redirects ${followRedirectsVersion} is below patched 1.16.2`);
    assert.ok(isAtLeast(clientFollowRedirectsVersion, '1.16.2'), `client follow-redirects ${clientFollowRedirectsVersion} is below patched 1.16.2`);
    assert.ok(isAtLeast(formDataVersion, '4.0.6'), `root form-data ${formDataVersion} is below patched 4.0.6`);
    assert.ok(isAtLeast(clientFormDataVersion, '4.0.6'), `client form-data ${clientFormDataVersion} is below patched 4.0.6`);
    assert.ok(isAtLeast(i18nextVersion, '26.3.4'), `root i18next ${i18nextVersion} is below patched 26.3.4`);
    assert.ok(isAtLeast(clientI18nextVersion, '26.3.4'), `client i18next ${clientI18nextVersion} is below patched 26.3.4`);
    assert.ok(
        isAtLeast(i18nextHttpMiddlewareVersion, '3.9.7'),
        `i18next-http-middleware ${i18nextHttpMiddlewareVersion} is below patched 3.9.7`
    );
    assert.ok(isAtLeast(sharpVersion, '0.35.5'), `sharp ${sharpVersion} is below patched 0.35.5`);
    assert.ok(isAtLeast(clientPostcssVersion, '8.5.18'), `client postcss ${clientPostcssVersion} is below patched 8.5.18`);
    assert.ok(
        clientBrowserslistVersion === undefined || isAtLeast(clientBrowserslistVersion, '4.28.7'),
        `client browserslist ${clientBrowserslistVersion} is below patched 4.28.7`
    );
    assert.ok(
        clientPostcssSelectorParserVersion === undefined || isAtLeast(clientPostcssSelectorParserVersion, '6.1.3'),
        `client postcss-selector-parser ${clientPostcssSelectorParserVersion} is below patched 6.1.3`
    );
    assert.ok(isAtLeast(launcherPostcssVersion, '8.5.18'), `launcher postcss ${launcherPostcssVersion} is below patched 8.5.18`);
    assert.ok(isAtLeast(reactRouterVersion, '8.5.1'), `react-router ${reactRouterVersion} is below patched 8.5.1`);
    assert.equal(reactRouterDomVersion, undefined, 'react-router-dom should not reintroduce the vulnerable React Router 7 line');
    assert.equal(i18nextFsBackendVersion, undefined, 'i18next-fs-backend should not be reintroduced');
});

test('client and launcher Vite include the development server code execution fix', () => {
    for (const [name, dependencyLock] of [['client', clientLockfile], ['launcher', launcherLockfile]]) {
        const version = dependencyLock.packages?.['node_modules/vite']?.version;
        assert.ok(isAtLeast(version, '8.3.7'), `${name} vite ${version} is below patched 8.3.7`);
    }
});

test('client tooling does not reintroduce the unpatched braces dependency', () => {
    for (const path of Object.keys(clientLockfile.packages || {})) {
        assert.ok(!path.endsWith('node_modules/braces'), `Vulnerable braces dependency found at ${path}`);
    }
});

test('direct image and multipart dependencies stay pinned to audited releases', () => {
    assert.equal(packageManifest.dependencies?.multer, '2.5.0');
    assert.equal(packageManifest.dependencies?.sharp, '0.35.5');
});

test('Node.js runtime stays on the November 2026 security release or newer', () => {
    for (const manifestPath of ['../package.json', '../client/package.json', '../apps/launcher/package.json']) {
        const manifest = JSON.parse(readFileSync(new URL(manifestPath, import.meta.url), 'utf8'));
        const minimum = manifest.engines.node.replace(/^>=/, '');
        assert.ok(isAtLeast(minimum, '22.24.0'), `${manifestPath} permits vulnerable Node.js ${minimum}`);
    }
    const version = launcherRust.match(/const PORTABLE_NODE_VERSION: &str = "([^"]+)"/)?.[1];
    assert.ok(isAtLeast(version, '22.24.0'), `portable Node.js ${version} is below patched 22.24.0`);
});

test('portable Node.js archives are pinned to official SHA-256 values before extraction', () => {
    const windowsNodeHash = '4263b6f719b291ceec663d4416100e745429f3981e76eb97d362409e635e3366';
    assert.match(launcherRust, new RegExp(windowsNodeHash));
    assert.match(storeBuildScript, new RegExp(windowsNodeHash));
    assert.match(launcherRust, /verify_file_sha256\(\s*&bundled_node,/s);
    assert.match(launcherRust, /downloaded portable Node\.js archive SHA-256 mismatch/);
    assert.match(storeBuildScript, /actualNodeZipSha256 !== nodeZipSha256/);
});
