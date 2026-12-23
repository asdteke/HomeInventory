import { useCallback, useEffect, useState } from 'react';
import { fetchWithCache, getCachedData } from '../utils/apiCache';
import { roomPaint, type PaintableRoom } from '../utils/roomPaint';

export interface Room extends PaintableRoom {
    id: number;
    name: string;
    description?: string;
}

const URL = '/api/rooms';

export function useRooms() {
    const [rooms, setRooms] = useState<Room[]>(() => getCachedData(URL)?.rooms || []);
    useEffect(() => {
        let active = true;
        fetchWithCache(URL, (data) => active && setRooms(data.rooms || [])).catch(() => undefined);
        return () => { active = false; };
    }, []);
    const paintOf = useCallback((roomId?: number | string | null, name?: string | null) => {
        if (!roomId && !name) return undefined;
        return roomPaint(rooms.find((room) => String(room.id) === String(roomId)) || { id: roomId, name });
    }, [rooms]);
    return { rooms, paintOf };
}
