import fs from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import db from '../database.js';
import { decryptFromStorage, encryptForStorage } from './encryption.js';
import { resolveStoredMediaPath } from './mediaStorage.js';
import { encryptBorrowerName } from './protectedFields.js';
import { getUploadsRoot } from './runtimePaths.js';

/**
 * Deleted items leave the items table at once, so no list, search, count or
 * media lookup can reach them. Their rows and files are kept here for a while
 * so the owner can bring them back.
 */
export const TRASH_RETENTION_DAYS = 30;

const TRASH_PAYLOAD_PURPOSE = 'inventory.trash.payload';
const PURGE_INTERVAL_MS = 12 * 60 * 60 * 1000;
const ITEM_MEDIA_COLUMNS = ['photo_path', 'thumbnail_path', 'invoice_photo_path', 'invoice_thumbnail_path'];

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const uploadsRoot = getUploadsRoot(repoRoot);

const deletedBorrowerName = () => encryptBorrowerName('Silinmiş hesap');
const placeholders = (values) => values.map(() => '?').join(',');
const itemMedia = (item) => ITEM_MEDIA_COLUMNS.map((column) => item[column]).filter(Boolean);

function insertRow(table, row) {
    const columns = db.prepare(`SELECT name FROM pragma_table_info('${table}')`).all()
        .map(({ name }) => name)
        .filter((name) => row[name] !== undefined);
    return db.prepare(`INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders(columns)})`)
        .run(...columns.map((column) => row[column]))
        .lastInsertRowid;
}

function readPayload(entry) {
    return JSON.parse(decryptFromStorage(entry.payload, { purpose: TRASH_PAYLOAD_PURPOSE }));
}

/** Moves one item and everything attached to it into the trash. Call inside a transaction. */
export function moveItemToTrash(item) {
    const related = (table) => db.prepare(`SELECT * FROM ${table} WHERE item_id = ?`).all(item.id);
    const relatedIds = (table) => db.prepare(`SELECT id FROM ${table} WHERE item_id = ?`).all(item.id).map(({ id }) => id);
    const payload = {
        item,
        borrows: related('item_borrows'),
        maintenance: related('item_maintenance'),
        attachments: related('item_attachments'),
        requests: db.prepare('SELECT id, borrow_id FROM borrow_requests WHERE item_id = ?').all(item.id),
        activity: relatedIds('item_activity'),
        shopping: relatedIds('shopping_list')
    };

    db.prepare(`
        INSERT OR REPLACE INTO deleted_items (id, house_key, user_id, thumbnail_path, payload)
        VALUES (?, ?, ?, ?, ?)
    `).run(
        item.id,
        item.house_key,
        item.user_id,
        item.thumbnail_path || item.photo_path || null,
        encryptForStorage(JSON.stringify(payload), { purpose: TRASH_PAYLOAD_PURPOSE })
    );

    db.prepare(`
        UPDATE borrow_requests
        SET status = CASE WHEN status = 'pending' THEN 'cancelled' ELSE status END,
            item_id = NULL,
            borrow_id = NULL,
            updated_at = CURRENT_TIMESTAMP
        WHERE item_id = ?
    `).run(item.id);
    db.prepare('DELETE FROM item_borrows WHERE item_id = ?').run(item.id);
    db.prepare('DELETE FROM items WHERE id = ?').run(item.id);
}

/** The place may have been moved, removed or made private while the item was in the trash. */
function currentPlacement(item) {
    const usable = (table, id) => (id
        ? db.prepare(`SELECT * FROM ${table} WHERE id = ? AND house_key = ? AND (is_public = 1 OR created_by = ?)`)
            .get(id, item.house_key, item.user_id)
        : null);
    const exists = (table, id) => (id
        ? db.prepare(`SELECT id FROM ${table} WHERE id = ? AND house_key = ?`).get(id, item.house_key)?.id || null
        : null);

    const box = usable('boxes', item.box_id);
    const location = usable('locations', box ? box.location_id : item.location_id);
    return {
        category_id: exists('categories', item.category_id),
        box_id: box?.id || null,
        location_id: location?.id || null,
        room_id: exists('rooms', box ? box.room_id : (location?.room_id || item.room_id))
    };
}

function restoreEntry(entry) {
    const { item, borrows, maintenance, attachments, requests, activity, shopping } = readPayload(entry);
    const userExists = db.prepare('SELECT 1 FROM users WHERE id = ?');
    const member = (id) => (id && userExists.get(id) ? id : null);
    const idTaken = Boolean(db.prepare('SELECT 1 FROM items WHERE id = ?').get(item.id));

    const itemId = Number(insertRow('items', {
        ...item,
        ...currentPlacement(item),
        id: idTaken ? undefined : item.id
    }));

    for (const borrow of borrows) {
        const borrowerGone = borrow.borrower_user_id && !member(borrow.borrower_user_id);
        insertRow('item_borrows', {
            ...borrow,
            item_id: itemId,
            borrower_user_id: member(borrow.borrower_user_id),
            lent_by_user_id: member(borrow.lent_by_user_id) || item.user_id,
            returned_by_user_id: member(borrow.returned_by_user_id),
            return_requested_by_user_id: member(borrow.return_requested_by_user_id),
            // An account deleted in the meantime must not come back by name.
            ...(borrowerGone ? { borrower_type: 'external', borrower_name: deletedBorrowerName(), borrower_contact: null } : {})
        });
    }
    for (const task of maintenance) {
        insertRow('item_maintenance', { ...task, item_id: itemId, created_by: member(task.created_by) || item.user_id });
    }
    for (const attachment of attachments) {
        insertRow('item_attachments', { ...attachment, item_id: itemId, uploaded_by: member(attachment.uploaded_by) || item.user_id });
    }
    for (const request of requests) {
        db.prepare('UPDATE borrow_requests SET item_id = ?, borrow_id = ? WHERE id = ? AND item_id IS NULL')
            .run(itemId, request.borrow_id, request.id);
    }
    const relink = (table, ids) => {
        const update = db.prepare(`UPDATE ${table} SET item_id = ? WHERE id = ? AND item_id IS NULL AND house_key = ?`);
        for (const id of ids) update.run(itemId, id, item.house_key);
    };
    relink('item_activity', activity);
    relink('shopping_list', shopping);

    db.prepare('DELETE FROM deleted_items WHERE id = ?').run(entry.id);
    return itemId;
}

function ownEntries({ userId, houseKey, ids = null }) {
    return db.prepare(`
        SELECT *
        FROM deleted_items
        WHERE user_id = ? AND house_key = ?
          ${ids ? `AND id IN (${placeholders(ids)})` : ''}
        ORDER BY deleted_at DESC, id DESC
    `).all(userId, houseKey, ...(ids || []));
}

/** Only the owner sees their deleted items, the same rule as for deleting. */
export function listTrash({ userId, houseKey }) {
    return ownEntries({ userId, houseKey }).map((entry) => ({ ...readPayload(entry).item, deleted_at: entry.deleted_at }));
}

export function restoreFromTrash({ userId, houseKey, ids }) {
    return db.transaction(() => ownEntries({ userId, houseKey, ids }).map(restoreEntry))();
}

function removeFiles(storedPaths) {
    for (const storedPath of new Set(storedPaths.filter(Boolean))) {
        const fullPath = resolveStoredMediaPath(storedPath, { repoRoot, mediaRoot: uploadsRoot, allowedPrefixes: ['uploads'] });
        if (!fullPath) continue;
        try {
            fs.unlinkSync(fullPath);
        } catch (error) {
            if (error?.code !== 'ENOENT') console.warn(`[Trash] ${error.message}`);
        }
    }
}

function entryMedia(entry) {
    try {
        const { item, attachments } = readPayload(entry);
        return [...itemMedia(item), ...attachments.map(({ stored_path }) => stored_path)];
    } catch (error) {
        console.warn(`[Trash] ${error.message}`);
        return [entry.thumbnail_path].filter(Boolean);
    }
}

function purgeEntries(entries) {
    const media = entries.flatMap(entryMedia);
    const remove = db.prepare('DELETE FROM deleted_items WHERE id = ?');
    db.transaction(() => entries.forEach(({ id }) => remove.run(id)))();
    removeFiles(media);
    return entries.length;
}

export function purgeTrash({ userId, houseKey, ids = null }) {
    return purgeEntries(ownEntries({ userId, houseKey, ids }));
}

export function purgeExpiredTrash() {
    return purgeEntries(db.prepare(`
        SELECT * FROM deleted_items WHERE deleted_at < datetime('now', '-${TRASH_RETENTION_DAYS} days')
    `).all());
}

export function startTrashPurge() {
    const run = () => {
        try {
            purgeExpiredTrash();
        } catch (error) {
            console.error('[Trash] Purge failed:', error.message);
        }
    };
    run();
    setInterval(run, PURGE_INTERVAL_MS).unref();
}

/**
 * Every stored file behind a user's or a house's items: photos, invoices,
 * attachments and whatever still sits in the trash. Collect before deleting
 * the rows; remove with deleteItemMediaFiles once the rows are gone.
 */
export function collectItemMediaPaths(column, value) {
    if (column !== 'user_id' && column !== 'house_key') throw new TypeError('Unknown owner column');
    return [...new Set([
        ...db.prepare(`SELECT ${ITEM_MEDIA_COLUMNS.join(', ')} FROM items WHERE ${column} = ?`).all(value).flatMap(itemMedia),
        ...db.prepare(`
            SELECT item_attachments.stored_path
            FROM item_attachments
            JOIN items ON items.id = item_attachments.item_id
            WHERE items.${column} = ?
        `).all(value).map(({ stored_path }) => stored_path),
        ...db.prepare(`SELECT * FROM deleted_items WHERE ${column} = ?`).all(value).flatMap(entryMedia)
    ])];
}

export { removeFiles as deleteItemMediaFiles };
