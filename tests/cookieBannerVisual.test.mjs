import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const styles = readFileSync(new URL('../client/src/styles/access.css', import.meta.url), 'utf8');
const banner = readFileSync(new URL('../client/src/components/CookieBanner.tsx', import.meta.url), 'utf8');

test('cookie notice uses an opaque theme surface', () => {
  assert.match(banner, /className="cookie-note"/);
  const rules = [...styles.matchAll(/\.cookie-note\s*\{([^}]*)\}/gs)].map((match) => match[1]);
  assert.ok(rules.some((rule) => /background:\s*var\(--hi-bg-elevated\)\s*;/.test(rule)));

  for (const rule of rules) {
    assert.doesNotMatch(rule, /background:[^;]*(?:transparent|--glass|rgba?\()/);
    assert.doesNotMatch(rule, /backdrop-filter/);
  }
});
