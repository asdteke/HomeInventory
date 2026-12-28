import { getRoomPresentation } from './roomDisplay';

interface Placed {
    room_id?: number | null;
    room_name?: string | null;
    location_name?: string | null;
    box_name?: string | null;
}

/** "Garaj, Metal raf" ya da kutudaysa "Garaj, Kamp malzemesi". */
export function itemPlace(item: Placed, language?: string): string {
    const room = item.room_name ? getRoomPresentation({ id: item.room_id, name: item.room_name } as any, language).name : '';
    return [room, item.box_name || item.location_name].filter(Boolean).join(', ');
}
