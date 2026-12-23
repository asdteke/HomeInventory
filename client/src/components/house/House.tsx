import { useMemo, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import ItemThumb from '../ItemThumb';
import RoomArt from './RoomArt';
import { getRoomPresentation } from '../../utils/roomDisplay';
import { roomKind, roomPaint, type RoomKind } from '../../utils/roomPaint';
import { formatNumberForLanguage } from '../../utils/appFormatting';
import '../../styles/house.css';

export interface HouseItem {
    id: number;
    name: string;
    thumbnail_path: string | null;
    category_icon: string | null;
    location_name?: string | null;
    box_name?: string | null;
}

export interface HouseRoom {
    id: number;
    name: string;
    description?: string;
    paint?: string | null;
    count: number;
    attention: number;
    items: HouseItem[];
}

interface HouseProps {
    rooms: HouseRoom[];
    /** Arama sürerken: oda kimliği → eşleşen eşyalar. Boş değilse yalnız bu odaların ışığı yanar. */
    matches?: Map<number, HouseItem[]> | null;
    waking?: boolean;
    perFloor: number;
}

const GROUND: RoomKind[] = ['living_room', 'kitchen', 'garage'];

/** Odaları katlara dağıtır: depo çatıya, yaşam alanları zemine, kalanı aralara. */
export function planFloors(rooms: HouseRoom[], perFloor: number) {
    const attic = rooms.find((room) => roomKind(room) === 'storage') || null;
    const rest = rooms.filter((room) => room !== attic);
    const ground = rest.filter((room) => GROUND.includes(roomKind(room)));
    const upper = rest.filter((room) => !ground.includes(room));

    // Zemin boş kalmasın, taşarsa fazlası üst kata çıksın.
    while (ground.length < Math.min(perFloor, 2) && upper.length) ground.push(upper.pop()!);
    while (ground.length > perFloor) upper.push(ground.pop()!);

    const floors: HouseRoom[][] = [];
    const floorCount = Math.ceil(upper.length / perFloor);
    for (let index = 0, start = 0; index < floorCount; index += 1) {
        const size = Math.ceil((upper.length - start) / (floorCount - index));
        floors.push(upper.slice(start, start + size));
        start += size;
    }
    floors.push(ground);
    return { attic, floors: floors.filter((floor) => floor.length) };
}

function Room({ room, matched, searching, order, attic = false }: {
    room: HouseRoom; matched?: HouseItem[]; searching: boolean; order: number; attic?: boolean;
}) {
    const { t, i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language;
    const kind = roomKind(room);
    const name = getRoomPresentation(room, language).name;
    const lit = Boolean(matched?.length);
    const items = lit ? matched! : room.items;
    const limit = attic ? 5 : 4;
    const total = lit ? matched!.length : room.count;

    return (
        <div
            className={`room is-${kind} ${attic ? 'is-attic' : ''} ${lit ? 'is-lit' : ''} ${searching && !lit ? 'is-off' : ''} ${room.count ? '' : 'is-empty'}`}
            style={{ '--paint': roomPaint(room), '--i': order, flexGrow: 10 + Math.min(room.count, 12) } as CSSProperties}
        >
            <RoomArt kind={kind} />
            <Link
                to={`/items?room_id=${room.id}`}
                viewTransition
                className="room-door"
                aria-label={t('house.room_aria', { room: name, count: room.count, defaultValue: '{{room}}: {{count}} items' })}
            >
                <span className="room-name">{name}</span>
                {room.attention > 0 && (
                    <span className="room-alert" title={t('house.attention', { count: room.attention, defaultValue: '{{count}} need attention' })}>
                        {formatNumberForLanguage(room.attention, language)}
                    </span>
                )}
                <span className="room-count">{formatNumberForLanguage(room.count, language)}</span>
            </Link>
            {items.length > 0 && (
                <div className="room-shelf">
                    {items.slice(0, limit).map((item) => (
                        <Link key={item.id} to={`/items/${item.id}/edit`} viewTransition className="room-item" title={item.name}>
                            <ItemThumb src={item.thumbnail_path} icon={item.category_icon} paint={roomPaint(room)} />
                            <span className="sr-only">{item.name}</span>
                        </Link>
                    ))}
                    {!lit && total > limit && <span className="room-more">+{formatNumberForLanguage(total - Math.min(limit, items.length), language)}</span>}
                    {lit && (
                        <span className="room-found">
                            <strong>{matched![0].name}</strong>
                            {matched!.length > 1
                                ? t('house.more_matches', { count: matched!.length - 1, defaultValue: '+{{count}} more' })
                                : matched![0].box_name || matched![0].location_name || null}
                        </span>
                    )}
                </div>
            )}
        </div>
    );
}

export default function House({ rooms, matches = null, waking = false, perFloor }: HouseProps) {
    const plan = useMemo(() => planFloors(rooms, perFloor), [rooms, perFloor]);
    const searching = matches !== null;
    let order = 0;

    return (
        <div className={`house ${waking ? 'is-waking' : ''}`} style={{ '--floors': plan.floors.length } as CSSProperties}>
            <div className="house-roof">
                <span className="house-chimney" aria-hidden="true" />
                <div className="house-gable">
                    {plan.attic && <Room room={plan.attic} attic searching={searching} matched={matches?.get(plan.attic.id)} order={order++} />}
                </div>
            </div>
            <div className="house-body">
                {plan.floors.map((floor, floorIndex) => (
                    <div className="house-floor" key={floor.map((room) => room.id).join('-')} style={{ '--floor': plan.floors.length - floorIndex } as CSSProperties}>
                        {floor.map((room) => (
                            <Room key={room.id} room={room} searching={searching} matched={matches?.get(room.id)} order={order++} />
                        ))}
                    </div>
                ))}
            </div>
        </div>
    );
}
