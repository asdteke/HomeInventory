import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import sharp from 'sharp';

const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));

async function startServer(t) {
    const dir = mkdtempSync(join(tmpdir(), 'homeinventory-trash-'));
    const uploads = join(dir, 'uploads');
    const dbPath = join(dir, 'inventory.db');
    const port = await new Promise((done) => {
        const probe = net.createServer().listen(0, '127.0.0.1', () => {
            const { port: free } = probe.address();
            probe.close(() => done(free));
        });
    });
    const logs = [];
    const child = spawn(process.execPath, ['server.js'], {
        cwd: repoRoot,
        env: {
            ...process.env,
            NODE_ENV: 'test', HOST: '127.0.0.1', PORT: String(port), SITE_URL: `http://127.0.0.1:${port}`,
            SECRET_PROVIDER: 'env', JWT_SECRET: 'integration-jwt-secret-1234567890',
            APP_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef', APP_ENCRYPTION_KEY_ID: 'integration-key',
            HOMEINVENTORY_DB_PATH: dbPath, HOMEINVENTORY_DATA_DIR: dir, HOMEINVENTORY_UPLOADS_DIR: uploads,
            GOOGLE_CLIENT_ID: 'google-client-id-test', GOOGLE_CLIENT_SECRET: 'google-client-secret-test',
            RESEND_API_KEY: '', SUPPORT_EMAIL: 'support@example.com'
        },
        stdio: ['ignore', 'pipe', 'pipe']
    });
    child.stdout.on('data', (chunk) => logs.push(String(chunk)));
    child.stderr.on('data', (chunk) => logs.push(String(chunk)));
    t.after(async () => {
        if (child.exitCode === null) {
            const gone = new Promise((done) => child.once('exit', done));
            child.kill('SIGTERM');
            await Promise.race([gone, sleep(3000).then(() => child.kill('SIGKILL'))]);
        }
        rmSync(dir, { recursive: true, force: true });
    });
    for (let attempt = 0; ; attempt += 1) {
        assert.equal(child.exitCode, null, logs.join(''));
        if (await fetch(`http://127.0.0.1:${port}/api/health`).then((response) => response.ok, () => false)) break;
        assert.ok(attempt < 300, `Server did not start\n${logs.join('')}`);
        await sleep(100);
    }
    const files = () => readdirSync(uploads, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).length;
    return { origin: `http://127.0.0.1:${port}`, dbPath, files };
}

function createClient(origin) {
    const cookies = new Map();
    return async (method, path, body) => {
        const form = body instanceof FormData;
        const response = await fetch(origin + path, {
            method,
            headers: {
                cookie: [...cookies].map((pair) => pair.join('=')).join('; '),
                ...(body && !form ? { 'content-type': 'application/json' } : {})
            },
            body: form ? body : body && JSON.stringify(body)
        });
        for (const cookie of response.headers.getSetCookie()) {
            const [pair] = cookie.split(';', 1);
            const at = pair.indexOf('=');
            cookies.set(pair.slice(0, at), pair.slice(at + 1));
        }
        const json = response.headers.get('content-type')?.includes('json');
        return { status: response.status, data: json ? await response.json() : await response.arrayBuffer() };
    };
}

const PASSWORD = 'Stronger!Pass123';
const register = async (client, username) => {
    const { status, data } = await client('POST', '/api/auth/register', {
        username, email: `${username}@example.com`, password: PASSWORD, mode: 'create', acceptedTerms: true, acknowledgedPrivacyNotice: true
    });
    assert.equal(status, 201);
    return data.user;
};
const image = () => sharp({ create: { width: 40, height: 40, channels: 3, background: '#c33' } }).png().toBuffer();
const addItem = async (client, fields, photo) => {
    const form = new FormData();
    for (const [key, value] of Object.entries({ quantity: 1, is_public: true, ...fields })) form.append(key, String(value));
    if (photo) form.append('photo', new Blob([photo], { type: 'image/png' }), 'a.png');
    const { status, data } = await client('POST', '/api/items', form);
    assert.equal(status, 201);
    return data.item;
};

test('a deleted item disappears everywhere and comes back complete', async (t) => {
    const { origin, dbPath, files } = await startServer(t);
    const owner = createClient(origin);
    const stranger = createClient(origin);
    await register(owner, 'trashowner');
    await register(stranger, 'trashstranger');

    const { data: { rooms } } = await owner('GET', '/api/rooms');
    const item = await addItem(owner, { name: 'Drill', quantity: 3, room_id: rooms[0].id, invoice_price: '120.50', invoice_currency: 'EUR' }, await image());
    const attachment = new FormData();
    attachment.append('attachment', new Blob(['%PDF-1.4\n%%EOF'], { type: 'application/pdf' }), 'manual.pdf');
    assert.equal((await owner('POST', `/api/items/${item.id}/attachments`, attachment)).status, 201);
    assert.equal((await owner('POST', '/api/maintenance', { item_id: item.id, task_name: 'Oil', next_due_date: '2030-01-01' })).status, 201);
    assert.equal((await owner('POST', '/api/shopping', { item_id: item.id, item_name: 'Drill', quantity: 1 })).status, 201);
    assert.equal((await owner('POST', `/api/items/${item.id}/borrow`, { borrower_type: 'external', borrower_name: 'Ali' })).status, 201);
    const before = (await owner('GET', `/api/items/${item.id}`)).data.item;
    const history = (await owner('GET', `/api/items/${item.id}/borrow-history`)).data.history;
    assert.equal(files(), 3);

    assert.equal((await owner('DELETE', `/api/items/${item.id}`)).status, 200);
    assert.equal((await owner('GET', `/api/items/${item.id}`)).status, 404);
    assert.equal((await owner('GET', '/api/items')).data.items.length, 0);
    assert.equal((await owner('GET', '/api/maintenance')).data.tasks.length, 0);
    assert.equal(files(), 3);

    const trash = (await owner('GET', '/api/items/trash')).data;
    assert.equal(trash.retention_days, 30);
    assert.deepEqual(trash.items.map(({ id, name, quantity }) => ({ id, name, quantity })), [{ id: item.id, name: 'Drill', quantity: 3 }]);
    assert.equal((await owner('GET', trash.items[0].thumbnail_path)).status, 200);

    // Nobody else can see, restore or purge it, and the row does not expose it in plain text.
    assert.equal((await stranger('GET', '/api/items/trash')).data.items.length, 0);
    assert.equal((await stranger('GET', trash.items[0].thumbnail_path)).status, 404);
    assert.equal((await stranger('POST', '/api/items/trash/restore', { item_ids: [item.id] })).status, 404);
    assert.equal((await stranger('POST', '/api/items/trash/purge', { item_ids: [item.id] })).data.deletedCount, 0);
    const db = new Database(dbPath);
    t.after(() => db.close());
    assert.doesNotMatch(db.prepare('SELECT payload FROM deleted_items').get().payload, /photo_path|item_id/);

    const restored = await owner('POST', '/api/items/trash/restore', { item_ids: [item.id] });
    assert.deepEqual(restored.data.restoredIds, [item.id]);
    assert.deepEqual((await owner('GET', `/api/items/${item.id}`)).data.item, before);
    assert.deepEqual((await owner('GET', `/api/items/${item.id}/borrow-history`)).data.history, history);
    assert.equal((await owner('GET', `/api/items/${item.id}/attachments`)).data.attachments.length, 1);
    assert.equal((await owner('GET', '/api/maintenance')).data.tasks[0].item_id, item.id);
    assert.equal(db.prepare('SELECT item_id FROM shopping_list').get().item_id, item.id);
    assert.equal((await owner('GET', '/api/items/trash')).data.items.length, 0);
    assert.equal((await owner('POST', '/api/items/trash/restore', { item_ids: [item.id] })).status, 404);
});

test('restoring survives a room removed in the meantime and purging leaves no file behind', async (t) => {
    const { origin, dbPath, files } = await startServer(t);
    const owner = createClient(origin);
    await register(owner, 'purgeowner');
    const { data: { room } } = await owner('POST', '/api/rooms', { name: 'Attic' });
    const kept = await addItem(owner, { name: 'Lamp', room_id: room.id }, await image());
    const gone = await addItem(owner, { name: 'Rug' }, await image());

    const bulk = await owner('POST', '/api/items/bulk', { action: 'delete', item_ids: [kept.id, gone.id] });
    assert.deepEqual([...bulk.data.deletedIds].sort(), [kept.id, gone.id].sort());
    assert.equal((await owner('DELETE', `/api/rooms/${room.id}`)).status, 200);
    assert.equal((await owner('POST', '/api/items/trash/restore', { item_ids: [kept.id] })).status, 200);
    assert.equal((await owner('GET', `/api/items/${kept.id}`)).data.item.room_id, null);

    assert.equal(files(), 4);
    assert.equal((await owner('POST', '/api/items/trash/purge')).data.deletedCount, 1);
    assert.equal(files(), 2);

    // Closing the account also clears what still waits in the trash.
    await owner('DELETE', `/api/items/${kept.id}`);
    const closed = await owner('POST', '/api/auth/delete-account', { currentPassword: PASSWORD, password: PASSWORD, confirmation: 'DELETE' });
    assert.equal(closed.status, 200, JSON.stringify(closed.data));
    assert.equal(files(), 0);
    const db = new Database(dbPath, { readonly: true });
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM deleted_items').get().count, 0);
    db.close();
});
