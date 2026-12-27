import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function read(relativePath) {
    return readFileSync(new URL(`../${relativePath}`, import.meta.url), 'utf8');
}

const boxEditorSource = read('client/src/components/BoxEditorDialog.tsx');
const photoFieldSource = read('client/src/components/PhotoField.tsx');
const personalVaultSource = read('client/src/components/PersonalVault.tsx');
const tooltipSource = read('client/src/components/Tooltip.tsx');
const layoutSource = read('client/src/components/Layout.tsx');
const shellCss = read('client/src/styles/shell.css');
const componentsCss = read('client/src/styles/components.css');
const dailyCss = read('client/src/styles/daily.css');
const english = JSON.parse(read('client/public/locales/en/translation.json'));
const turkish = JSON.parse(read('client/public/locales/tr/translation.json'));

test('picked and stored photos open in the shared fullscreen viewer', () => {
    assert.match(boxEditorSource, /<PhotoField/);
    assert.match(photoFieldSource, /<FullscreenImage src=\{preview\}/);
    assert.match(photoFieldSource, /<FullscreenImage src=\{stored\} alt=\{label\} secure/);
});

test('tooltips float above everything and flip below when there is no room above', () => {
    assert.match(tooltipSource, /import \{ createPortal \} from 'react-dom'/);
    assert.match(tooltipSource, /document\.body/);
    assert.match(tooltipSource, /top: fitsAbove \? triggerRect\.top - 8 : triggerRect\.bottom \+ 8/);
    assert.match(componentsCss, /\.tooltip \{ position: fixed; z-index: 10000/);
});

test('the sidebar and the page content fold together', () => {
    assert.match(layoutSource, /sidebarOpen \? '' : 'is-compact'/);
    assert.match(shellCss, /@property --lead \{ syntax: '<length>'/);
    assert.match(shellCss, /transition: --lead var\(--fold\)/);
    assert.match(shellCss, /transition: width var\(--fold\)/);
});

test('vault screens stay flat: no gradients, shadows or framed panels', () => {
    const vaultRules = dailyCss.match(/\/\* Kişisel kasa \*\/[\s\S]*?\/\* Tam ekran/)?.[0] || '';
    assert.match(vaultRules, /\.vault-gate/);
    assert.doesNotMatch(vaultRules, /gradient|box-shadow|border: 1px/);
});

test('personal vault camera capture reuses the encrypted photo preparation flow', () => {
    assert.match(personalVaultSource, /const cameraInputRef = useRef<HTMLInputElement>\(null\)/);
    assert.match(personalVaultSource, /ref=\{cameraInputRef\}[\s\S]*capture="environment"[\s\S]*onChange=\{handlePhotoFileChange\}/);
    assert.match(personalVaultSource, /onClick=\{\(\) => cameraInputRef\.current\?\.click\(\)\}/);
    assert.match(personalVaultSource, /t\('items\.form\.take_photo'/);
});

test('request copy explains policy-gated Borrow Center delivery without promising a notification', () => {
    const enCopy = english.borrow_requests.dialogs.request_subtitle;
    const trCopy = turkish.borrow_requests.dialogs.request_subtitle;
    assert.match(enCopy, /accepts requests from outside its household/);
    assert.match(enCopy, /Borrow Center/);
    assert.doesNotMatch(enCopy, /notif/i);
    assert.match(trCopy, /hanesi dışından gelen talepleri kabul ediyorsa/);
    assert.doesNotMatch(trCopy, /bildirim/i);
});

test('scanner chrome uses product tokens instead of its own brand colours', () => {
    const scannerRules = dailyCss.match(/\/\* Tarayıcılar[\s\S]*$/)?.[0] || '';
    assert.match(scannerRules, /var\(--hi-bg-elevated\)/);
    assert.match(scannerRules, /var\(--hi-success\)/);
    assert.doesNotMatch(scannerRules, /data-brand|linear-gradient/);
});

