import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const page = read('../client/src/components/LandingPage.tsx');
const parts = readdirSync(new URL('../client/src/components/landing/', import.meta.url))
    .map((name) => read(`../client/src/components/landing/${name}`))
    .join('\n');
const styles = read('../client/src/styles/landing.css');
const source = `${page}\n${parts}`;

function lookup(dictionary, key) {
    return key.split('.').reduce((node, part) => node?.[part], dictionary);
}

test('landing copy exists in the English and Turkish dictionaries', () => {
    const keys = [...source.matchAll(/\bt\('([\w.]+)'/g)].map((match) => match[1]);
    for (const id of parts.matchAll(/\{ id: '(\w+)', name: '/g)) keys.push(`landing.demo.${id[1]}`);
    for (const id of page.matchAll(/\{ id: '(\w+)', label: '/g)) keys.push(`landing.vault.${id[1]}`);
    assert.ok(keys.length > 40, 'expected the key scan to find the page copy');
    for (const language of ['en', 'tr']) {
        const dictionary = JSON.parse(read(`../client/public/locales/${language}/translation.json`));
        const missing = keys.filter((key) => typeof lookup(dictionary, key) !== 'string');
        assert.deepEqual(missing, [], `${language} is missing landing copy`);
    }
});

test('landing sits on the same ground as the app, without its own page background', () => {
    assert.doesNotMatch(source, /gradient\(/);
    assert.doesNotMatch(styles, /gradient\(/);
    const root = styles.match(/\.landing \{[^}]*\}/)?.[0] || '';
    assert.ok(root, 'expected the landing root rule');
    assert.doesNotMatch(root, /background/);
});

test('sample photos ship with the page instead of coming from another host', () => {
    const photos = [...parts.matchAll(/assets\/landing\/([\w-]+\.webp)/g)].map((match) => match[1]);
    assert.ok(photos.length >= 13);
    for (const photo of photos) {
        assert.ok(existsSync(new URL(`../client/src/assets/landing/${photo}`, import.meta.url)), `${photo} is missing`);
    }
    assert.doesNotMatch(source, /src="https?:/);
});

test('landing motion stops for people who ask for less of it', () => {
    assert.match(parts, /if \(!settled \|\| touched \|\| calm\(\)\) return undefined;/);
    assert.match(parts, /prefers-reduced-motion: reduce/);
});

test('landing leads to registration, sign-in and the legal pages', () => {
    assert.equal((page.match(/to="\/register"/g) || []).length, 2);
    for (const path of ['/login', '/privacy-policy', '/terms-of-service']) assert.ok(page.includes(`to="${path}"`), `${path} is not linked`);
});
