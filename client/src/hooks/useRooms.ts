import { useEffect, useState } from 'react';
import { fetchWithCache, getCachedData } from '../utils/apiCache';

export interface Room {
    id: number;
    name: string;
    description?: string;
}

const URL = '/api/rooms';

export function useRooms(): Room[] {
    const [rooms, setRooms] = useState<Room[]>(() => getCachedData(URL)?.rooms || []);
    useEffect(() => {
        let active = true;
        fetchWithCache(URL, (data) => active && setRooms(data.rooms || [])).catch(() => undefined);
        return () => { active = false; };
    }, []);
    return rooms;
}
