import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { mkdtempSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const rootPackage = JSON.parse(readFileSync(join(repoRoot, 'package.json'), 'utf8'));
const releaseVersion = rootPackage.version;
const requiredNodeMajor = Number(String(rootPackage.engines.node).match(/>=\s*(\d+)/)?.[1]);
const managedArchiveBuilder = readFileSync(
  join(repoRoot, 'scripts/build-managed-app-archive.mjs'),
  'utf8'
);

function runScriptResult(script, args) {
  return spawnSync(process.execPath, [join(repoRoot, 'scripts', script), ...args], {
    cwd: repoRoot,
    encoding: 'utf8'
  });
}

function runScript(script, args) {
  const result = runScriptResult(script, args);
  assert.equal(result.status, 0, `${script} failed:\n${result.stdout}\n${result.stderr}`);
}

function createPublicReleaseFixture() {
  const root = mkdtempSync(join(tmpdir(), 'homeinventory-release-assets-'));
  const source = join(root, 'source');
  const output = join(root, 'public');
  mkdirSync(source, { recursive: true });

  const updaterArtifacts = [
    `HomeInventory Launcher_${releaseVersion}_darwin-aarch64.app.tar.gz`,
    `HomeInventory Launcher_${releaseVersion}_darwin-x86_64.app.tar.gz`,
    `HomeInventory Launcher_${releaseVersion}_windows-x86_64.exe`,
    `HomeInventory Launcher_${releaseVersion}_windows-x86_64.msi`,
    `HomeInventory Launcher_${releaseVersion}_linux-x86_64.AppImage`,
    `HomeInventory Launcher_${releaseVersion}_linux-x86_64.deb`,
    `HomeInventory Launcher_${releaseVersion}_linux-x86_64.rpm`
  ];
  for (const name of updaterArtifacts) {
    writeFileSync(join(source, name), 'artifact');
    writeFileSync(join(source, `${name}.sig`), `signature-${name}`);
  }

  for (const platform of ['darwin-aarch64', 'darwin-x86_64']) {
    writeFileSync(join(source, `HomeInventory Launcher_${releaseVersion}_${platform}.dmg`), 'dmg');
  }
  const managedArchive = Buffer.from('managed-app');
  const managedArchiveSha256 = createHash('sha256').update(managedArchive).digest('hex');
  const managedArchiveUrl =
    `https://github.com/asdteke/HomeInventory/releases/download/v${releaseVersion}/homeinventory-app.tar.gz`;
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const signatureMessage = [
    releaseVersion,
    managedArchiveSha256,
    managedArchiveUrl,
    requiredNodeMajor,
    true,
    true
  ].join(':');
  const signatureV2 = sign(null, Buffer.from(signatureMessage), privateKey).toString('hex');
  const publicKeyRaw = publicKey
    .export({ format: 'der', type: 'spki' })
    .subarray(-32)
    .toString('base64');

  writeFileSync(join(source, 'homeinventory-app.tar.gz'), managedArchive);
  writeFileSync(join(source, 'homeinventory-app-manifest.json'), JSON.stringify({
    version: releaseVersion,
    sha256: managedArchiveSha256,
    url: managedArchiveUrl,
    nodeMajor: requiredNodeMajor,
    rootInstall: true,
    clientInstall: true,
    signatureV2
  }));

  runScript('create-tauri-latest-json.mjs', [
    '--assets-dir', source,
    '--output', join(source, 'latest.json'),
    '--version', releaseVersion,
    '--release-tag', `v${releaseVersion}`
  ]);

  const latest = JSON.parse(readFileSync(join(source, 'latest.json'), 'utf8'));
  assert.match(latest.platforms['windows-x86_64'].url, /windows-x86_64\.exe$/);
  assert.match(latest.platforms['linux-x86_64'].url, /linux-x86_64\.AppImage$/);

  runScript('stage-public-release-assets.mjs', [
    '--source', source,
    '--output', output,
    '--version', releaseVersion
  ]);

  return { output, publicKeyRaw };
}

test('public release contains supported installers and required updater files without signature sidecars', () => {
  const { output, publicKeyRaw } = createPublicReleaseFixture();

  runScript('verify-tauri-release-assets.mjs', [
    '--assets-dir', output,
    '--version', releaseVersion,
    '--public-key-base64', publicKeyRaw,
    '--public'
  ]);

  const names = readdirSync(output).sort();
  assert.equal(names.length, 12);
  assert.equal(names.some((name) => name.endsWith('.sig')), false);
  assert.equal(names.some((name) => name.endsWith('.msi')), true);
  assert.equal(names.some((name) => name.endsWith('.deb')), true);
  assert.equal(names.some((name) => name.endsWith('.rpm')), true);

  const publicLatest = JSON.parse(readFileSync(join(output, 'latest.json'), 'utf8'));
  for (const entry of Object.values(publicLatest.platforms)) {
    const name = decodeURIComponent(new URL(entry.url).pathname.split('/').pop());
    assert.equal(name.includes(' '), false);
    assert.equal(names.includes(name), true, `latest.json references missing public asset ${name}`);
  }
});

test('release verifier rejects a tampered managed app archive', () => {
  const { output, publicKeyRaw } = createPublicReleaseFixture();
  writeFileSync(join(output, 'homeinventory-app.tar.gz'), 'tampered-managed-app');

  const result = runScriptResult('verify-tauri-release-assets.mjs', [
    '--assets-dir', output,
    '--version', releaseVersion,
    '--public-key-base64', publicKeyRaw,
    '--public'
  ]);

  assert.notEqual(result.status, 0, 'tampered managed app archive was accepted');
  assert.match(
    `${result.stdout}\n${result.stderr}`,
    /Managed app manifest SHA-256 does not match homeinventory-app\.tar\.gz/
  );
});

test('macOS packages build updater app bundles with the compact Tauri-controlled DMG layout', () => {
  const tauriConfig = JSON.parse(
    readFileSync(join(repoRoot, 'apps/launcher/src-tauri/tauri.conf.json'), 'utf8')
  );
  const dmg = tauriConfig.bundle.macOS.dmg;

  assert.deepEqual(dmg.windowSize, { width: 660, height: 400 });
  assert.deepEqual(dmg.appPosition, { x: 180, y: 170 });
  assert.deepEqual(dmg.applicationFolderPosition, { x: 480, y: 170 });
  assert.equal(dmg.background, 'dmg/background.png');
  assert.ok(existsSync(join(repoRoot, 'apps/launcher/src-tauri', dmg.background)));

  const workflow = readFileSync(
    join(repoRoot, '.github/workflows/launcher-packages.yml'),
    'utf8'
  );
  assert.match(workflow, /name: macos-aarch64[\s\S]*?bundles: app,dmg/);
  assert.match(workflow, /name: macos-x86_64[\s\S]*?bundles: app,dmg/);
  assert.doesNotMatch(workflow, /hdiutil create/);
  assert.match(workflow, /echo "mode=ad-hoc"/);
  assert.match(workflow, /Apple Developer ID signing secrets are missing\. Using ad-hoc macOS signing\./);
  assert.doesNotMatch(
    workflow,
    /All Apple Developer ID and notarization secrets are required for a public macOS release\./
  );
});

test('managed app archives only copy Git-visible release sources', () => {
  assert.match(
    managedArchiveBuilder,
    /git[\s\S]*ls-files[\s\S]*--cached[\s\S]*--others[\s\S]*--exclude-standard/
  );
  assert.doesNotMatch(managedArchiveBuilder, /for \(const entry of readdirSync\(repoRoot\)\)/);
});

test('a release with ad-hoc macOS packages stays a draft until they are signed', () => {
  const packages = readFileSync(join(repoRoot, '.github/workflows/launcher-packages.yml'), 'utf8');
  assert.match(packages, /draft: \$\{\{ steps\.visibility\.outputs\.draft \}\}/);
  // Half a set of Apple secrets must not open a release with unsigned packages.
  const step = packages.slice(packages.indexOf('id: visibility'), packages.indexOf('- name: Replace existing release'));
  const script = step.slice(step.indexOf('run: |') + 6).replace(/^ {10}/gm, '');
  const draft = (env) => {
    const output = join(mkdtempSync(join(tmpdir(), 'homeinventory-draft-')), 'output');
    const result = spawnSync('bash', ['-c', script], { env: { PATH: process.env.PATH, GITHUB_OUTPUT: output, ...env } });
    assert.equal(result.status, 0);
    return readFileSync(output, 'utf8').trim();
  };
  const certificate = { CERTIFICATE: 'x', CERTIFICATE_PASSWORD: 'x' };
  const notary = { NOTARY_APPLE_ID: 'x', NOTARY_PASSWORD: 'x', NOTARY_TEAM_ID: 'x' };
  assert.equal(draft({}), 'draft=true');
  assert.equal(draft({ ...certificate, ...notary, NOTARY_TEAM_ID: '' }), 'draft=true');
  assert.equal(draft({ ...certificate, ...notary, CERTIFICATE_PASSWORD: '' }), 'draft=true');
  assert.equal(draft({ ...certificate, ...notary }), 'draft=false');

  const publish = readFileSync(join(repoRoot, '.github/workflows/publish-signed-macos.yml'), 'utf8');
  const order = ['sha256sum --check --strict', 'signer sign', 'update-latest-signatures.mjs', '--public', '--draft=false']
    .map((step) => publish.indexOf(step));
  assert.ok(order.every((position, index) => position > (order[index - 1] ?? 0)));
});

test('new updater signatures go into latest.json only when they match the file', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const keyId = Buffer.from('0102030405060708', 'hex');
  const wrap = (text) => Buffer.from(text).toString('base64');
  const rawKey = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32);
  const pubkey = wrap(`untrusted comment: test\n${Buffer.concat([Buffer.from('Ed'), keyId, rawKey]).toString('base64')}\n`);
  const minisign = (file) => {
    const signature = sign(null, createHash('blake2b512').update(file).digest(), privateKey);
    const comment = 'timestamp:1\tfile:app';
    return wrap([
      'untrusted comment: test',
      Buffer.concat([Buffer.from('ED'), keyId, signature]).toString('base64'),
      `trusted comment: ${comment}`,
      sign(null, Buffer.concat([signature, Buffer.from(comment)]), privateKey).toString('base64')
    ].join('\n'));
  };
  const dir = mkdtempSync(join(tmpdir(), 'homeinventory-signatures-'));
  const latest = { version: '9.9.9', platforms: { 'darwin-aarch64': { url: 'https://example.com/app.tar.gz', signature: 'old' } } };
  const args = ['--assets-dir', dir, '--public-key', pubkey];
  writeFileSync(join(dir, 'app.tar.gz'), 'signed app');
  writeFileSync(join(dir, 'latest.json'), JSON.stringify(latest));
  assert.notEqual(runScriptResult('update-latest-signatures.mjs', args).status, 0);

  writeFileSync(join(dir, 'app.tar.gz.sig'), minisign(Buffer.from('signed app')));
  runScript('update-latest-signatures.mjs', args);
  assert.equal(existsSync(join(dir, 'app.tar.gz.sig')), false);
  assert.notEqual(JSON.parse(readFileSync(join(dir, 'latest.json'), 'utf8')).platforms['darwin-aarch64'].signature, 'old');

  writeFileSync(join(dir, 'app.tar.gz'), 'another app');
  assert.notEqual(runScriptResult('update-latest-signatures.mjs', args).status, 0);
});
