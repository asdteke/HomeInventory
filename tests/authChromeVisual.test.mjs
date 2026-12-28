import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const loginSource = readFileSync(
  new URL('../client/src/components/Login.tsx', import.meta.url),
  'utf8'
);
const registerSource = readFileSync(
  new URL('../client/src/components/Register.tsx', import.meta.url),
  'utf8'
);
const shellSource = readFileSync(
  new URL('../client/src/components/AccessShell.tsx', import.meta.url),
  'utf8'
);
const accessStyles = readFileSync(
  new URL('../client/src/styles/access.css', import.meta.url),
  'utf8'
);

test('sign-in screens share one calm single-column shell', () => {
  for (const source of [loginSource, registerSource]) {
    assert.match(source, /<AccessShell/);
    assert.doesNotMatch(source, /kicker|eyebrow|trust_signal|gradient/i);
  }
  assert.match(shellSource, /<LanguageSwitcher/);
  assert.match(shellSource, /toggleTheme/);
  assert.match(accessStyles, /\.access-main\s*\{[^}]*max-width:\s*416px;/s);
  assert.doesNotMatch(accessStyles, /gradient/);
});

test('household mode remains both draggable and directly clickable', () => {
  assert.match(registerSource, /onPointerDown=\{handleModePointerDown\}/);
  assert.match(registerSource, /onPointerMove=\{handleModePointerMove\}/);
  assert.match(registerSource, /onClick=\{\(\) => \{\s*setMode\(option\.value\);/s);
  assert.match(registerSource, /const clickProgress = trackBounds/);
  assert.match(registerSource, /const finalProgress = suppressModeClickRef\.current \? drag\.currentProgress : clickProgress/);
  assert.match(registerSource, /role="tab"/);
});
