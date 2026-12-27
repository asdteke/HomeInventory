import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAdminTab, resolveSettingsSection } from '../client/src/components/settings/sections.ts';
import { matchesUserFilter } from '../client/src/components/admin/adminData.ts';

test('settings sections open from ?tab= and from the old hash links', () => {
    assert.equal(resolveSettingsSection('', ''), null);
    assert.equal(resolveSettingsSection('?tab=security', ''), 'security');
    assert.equal(resolveSettingsSection('?tab=settings-data', ''), 'data');
    assert.equal(resolveSettingsSection('', '#settings-account'), 'account');
    assert.equal(resolveSettingsSection('', '#settings-preferences'), 'appearance');
    assert.equal(resolveSettingsSection('', '#settings-data'), 'data');
    assert.equal(resolveSettingsSection('', '#houses'), 'houses');
    assert.equal(resolveSettingsSection('?tab=yok', '#settings-data'), 'data');
    assert.equal(resolveSettingsSection('?tab=constructor', ''), null);
});

test('admin tabs open from ?tab= and hash', () => {
    assert.equal(resolveAdminTab('', ''), null);
    assert.equal(resolveAdminTab('?tab=users', ''), 'users');
    assert.equal(resolveAdminTab('', '#backups'), 'backups');
    assert.equal(resolveAdminTab('?tab=yok', ''), null);
});

test('active user semantics include every non-banned account, including admins', () => {
    assert.equal(matchesUserFilter({ role: 'admin', is_banned: false }, 'active'), true);
    assert.equal(matchesUserFilter({ role: 'user', is_banned: false }, 'active'), true);
    assert.equal(matchesUserFilter({ role: 'user', is_banned: true }, 'active'), false);
    assert.equal(matchesUserFilter({ role: 'user', is_banned: true }, 'banned'), true);
    assert.equal(matchesUserFilter({ role: 'admin', is_banned: false }, 'admin'), true);
    assert.equal(matchesUserFilter({ role: 'user', is_banned: true }, 'all'), true);
});
