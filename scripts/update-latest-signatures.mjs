// Puts new updater signatures (<artifact>.sig) into latest.json and then checks every
// platform's signature against the public key that ships in the launcher.
import { createHash, createPublicKey, verify } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));

function readArg(name, fallback = '') {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : fallback;
}

function ed25519Key(raw) {
  return createPublicKey({
    key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), raw]),
    format: 'der',
    type: 'spki'
  });
}

/** Both arguments are base64-wrapped minisign text, as Tauri stores them. */
export function verifyUpdaterSignature(file, signatureBase64, publicKeyBase64) {
  const keyLines = Buffer.from(publicKeyBase64, 'base64').toString('utf8').trim().split(/\r?\n/);
  const lines = Buffer.from(signatureBase64, 'base64').toString('utf8').trim().split(/\r?\n/);
  const key = Buffer.from(keyLines.at(-1), 'base64');
  const signature = Buffer.from(lines[1] || '', 'base64');
  const globalSignature = Buffer.from(lines[3] || '', 'base64');
  if (key.length !== 42 || signature.length !== 74 || globalSignature.length !== 64) return false;
  if (!key.subarray(2, 10).equals(signature.subarray(2, 10))) return false;

  const publicKey = ed25519Key(key.subarray(10));
  const algorithm = signature.subarray(0, 2).toString();
  if (algorithm !== 'ED' && algorithm !== 'Ed') return false;
  const message = algorithm === 'ED' ? createHash('blake2b512').update(file).digest() : file;
  const comment = Buffer.from((lines[2] || '').replace(/^trusted comment: /, ''));
  return verify(null, message, publicKey, signature.subarray(10))
    && verify(null, Buffer.concat([signature.subarray(10), comment]), publicKey, globalSignature);
}

function main() {
  const assetsDir = resolve(repoRoot, readArg('assets-dir', 'release-assets'));
  const publicKey = readArg('public-key') || JSON.parse(
    readFileSync(join(repoRoot, 'apps/launcher/src-tauri/tauri.conf.json'), 'utf8')
  ).plugins.updater.pubkey;
  const latestPath = join(assetsDir, 'latest.json');
  const latest = JSON.parse(readFileSync(latestPath, 'utf8'));

  for (const [platform, entry] of Object.entries(latest.platforms)) {
    const name = decodeURIComponent(new URL(entry.url).pathname.split('/').pop());
    const signaturePath = join(assetsDir, `${name}.sig`);
    if (existsSync(signaturePath)) {
      entry.signature = readFileSync(signaturePath, 'utf8').trim();
      rmSync(signaturePath);
    }
    if (!verifyUpdaterSignature(readFileSync(join(assetsDir, name)), entry.signature, publicKey)) {
      console.error(`Updater signature does not match ${name}.`);
      process.exit(1);
    }
    console.log(`${platform}: updater signature verified`);
  }
  writeFileSync(latestPath, `${JSON.stringify(latest, null, 2)}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
