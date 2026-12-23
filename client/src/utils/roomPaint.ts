import { ROOM_ALIAS_TO_ID, normalizeAliasText } from './defaultEntityAliases';

/** Duvar boyaları. Değerler tokens.css içindeki --paint-* değişkenleridir. */
export const PAINTS = ['clay', 'blue', 'mustard', 'aqua', 'olive', 'pink', 'concrete', 'leaf', 'kraft', 'plum'] as const;
export type Paint = typeof PAINTS[number];

export type RoomKind = 'living_room' | 'bedroom' | 'kitchen' | 'bathroom' | 'office' | 'kids_room' | 'garage' | 'balcony' | 'storage' | 'custom';

const KIND_PAINT: Record<Exclude<RoomKind, 'custom'>, Paint> = {
    living_room: 'clay',
    bedroom: 'blue',
    kitchen: 'mustard',
    bathroom: 'aqua',
    office: 'olive',
    kids_room: 'pink',
    garage: 'concrete',
    balcony: 'leaf',
    storage: 'kraft'
};
const CUSTOM_ORDER: Paint[] = ['plum', 'aqua', 'clay', 'leaf', 'blue', 'mustard', 'pink', 'olive', 'kraft', 'concrete'];

export interface PaintableRoom {
    id?: number | string | null;
    name?: string | null;
    paint?: string | null;
}

export function roomKind(room: PaintableRoom | null | undefined): RoomKind {
    const id = (ROOM_ALIAS_TO_ID as Record<string, string>)[normalizeAliasText(String(room?.name || '').trim())];
    return id && id in KIND_PAINT ? id as RoomKind : 'custom';
}

export function roomPaintName(room: PaintableRoom | null | undefined): Paint {
    if (room?.paint && (PAINTS as readonly string[]).includes(room.paint)) return room.paint as Paint;
    const kind = roomKind(room);
    return kind === 'custom' ? CUSTOM_ORDER[Math.abs(Number(room?.id) || 0) % CUSTOM_ORDER.length] : KIND_PAINT[kind];
}

export const paintVar = (paint: Paint) => `var(--paint-${paint})`;
export const roomPaint = (room: PaintableRoom | null | undefined) => paintVar(roomPaintName(room));
