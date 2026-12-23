import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Box, CornerDownLeft, Plus, ScanLine, Search } from 'lucide-react';
import ItemThumb from './ItemThumb';
import RoomRef from './RoomRef';
import { useItemIndex } from '../hooks/useItemIndex';
import { useRooms } from '../hooks/useRooms';
import { fetchWithCache, getCachedData } from '../utils/apiCache';
import { getRoomPresentation } from '../utils/roomDisplay';
import { matchScore } from '../utils/textSearch';

export interface PaletteLink {
    to: string;
    label: string;
    icon: ComponentType<{ className?: string }>;
}

interface CommandPaletteProps {
    onClose: () => void;
    onScan: () => void;
    links: PaletteLink[];
}

interface Entry {
    key: string;
    group: string;
    run: () => void;
    body: React.ReactNode;
}

const ITEM_LIMIT = 7;

/** ⌘K: eşya, kutu, oda ve sayfa tek kutudan bulunur. */
export default function CommandPalette({ onClose, onScan, links }: CommandPaletteProps) {
    const { t, i18n } = useTranslation();
    const navigate = useNavigate();
    const language = i18n.resolvedLanguage || i18n.language;
    const [query, setQuery] = useState('');
    const [active, setActive] = useState(0);
    const [boxes, setBoxes] = useState<any[]>(() => getCachedData('/api/boxes')?.boxes || []);
    const inputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLDivElement>(null);
    const items = useItemIndex();
    const { rooms, paintOf } = useRooms();

    useEffect(() => {
        const previous = document.activeElement as HTMLElement | null;
        inputRef.current?.focus();
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        fetchWithCache('/api/boxes', (data) => setBoxes(data.boxes || [])).catch(() => undefined);
        return () => {
            document.body.style.overflow = overflow;
            previous?.focus?.({ preventScroll: true });
        };
    }, []);

    const entries = useMemo<Entry[]>(() => {
        const go = (to: string) => () => { onClose(); navigate(to, { viewTransition: true }); };
        const trimmed = query.trim();
        const ranked = <T,>(list: T[], score: (entry: T) => number) => list
            .map((entry) => ({ entry, value: score(entry) }))
            .filter(({ value }) => value > 0)
            .sort((a, b) => b.value - a.value)
            .map(({ entry }) => entry);

        const foundItems = trimmed
            ? ranked(items, (item) => matchScore(trimmed, item.name, item.room_name, item.location_name, item.box_name, item.box_code, item.category_name))
            : items;
        const foundRooms = trimmed ? ranked(rooms, (room) => matchScore(trimmed, getRoomPresentation(room, language).name, room.name)) : [];
        const foundBoxes = trimmed ? ranked(boxes, (box) => matchScore(trimmed, box.name, box.code)) : [];
        const foundLinks = trimmed ? ranked(links, (link) => matchScore(trimmed, link.label)) : links;

        return [
            ...foundItems.slice(0, trimmed ? ITEM_LIMIT : 4).map((item) => ({
                key: `item-${item.id}`,
                group: trimmed ? t('navigation.inventory') : t('palette.recent', { defaultValue: 'Recent items' }),
                run: go(`/items/${item.id}/edit`),
                body: (
                    <>
                        <ItemThumb src={item.thumbnail_path} icon={item.category_icon} paint={paintOf(item.room_id, item.room_name)} />
                        <span className="palette-copy">
                            <strong>{item.name}</strong>
                            <small>
                                {item.room_id ? <RoomRef room={{ id: item.room_id, name: item.room_name }} paint={paintOf(item.room_id, item.room_name)} /> : t('house.unplaced', { defaultValue: 'No room yet' })}
                                {(item.box_name || item.location_name) && <span className="truncate">{item.box_name || item.location_name}</span>}
                            </small>
                        </span>
                        <span className="palette-meta">×{item.quantity}</span>
                    </>
                )
            })),
            ...(trimmed && foundItems.length > ITEM_LIMIT ? [{
                key: 'all-items',
                group: t('navigation.inventory'),
                run: go(`/items?search=${encodeURIComponent(trimmed)}`),
                body: <><Search /><span>{t('palette.show_all', { count: foundItems.length, defaultValue: 'Show all {{count}} matches' })}</span></>
            }] : []),
            ...foundRooms.slice(0, 4).map((room) => ({
                key: `room-${room.id}`, group: t('navigation.rooms'), run: go(`/items?room_id=${room.id}`), body: <RoomRef room={room} />
            })),
            ...foundBoxes.slice(0, 4).map((box) => ({
                key: `box-${box.id}`, group: t('navigation.boxes'), run: go(`/organize/boxes/${box.id}`),
                body: <><Box /><span className="truncate">{box.name}</span><span className="palette-meta code">{box.code}</span></>
            })),
            {
                key: 'new',
                group: t('palette.actions', { defaultValue: 'Actions' }),
                run: go(trimmed ? `/items/new?name=${encodeURIComponent(trimmed)}` : '/items/new'),
                body: <><Plus /><span className="truncate">{trimmed
                    ? t('palette.add_named', { name: trimmed, defaultValue: 'Add “{{name}}”' })
                    : t('navigation.new_item')}</span></>
            },
            ...(trimmed ? [] : [{
                key: 'scan', group: t('palette.actions', { defaultValue: 'Actions' }), run: () => { onClose(); onScan(); },
                body: <><ScanLine /><span>{t('navigation.scan_item_qr', { defaultValue: 'Scan item QR' })}</span></>
            }]),
            ...foundLinks.map((link) => ({
                key: link.to, group: t('palette.pages', { defaultValue: 'Pages' }), run: go(link.to),
                body: <><link.icon /><span>{link.label}</span></>
            }))
        ];
    }, [query, items, rooms, boxes, links, language, t, navigate, onClose, onScan, paintOf]);

    useEffect(() => setActive(0), [query]);
    useEffect(() => {
        listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    }, [active]);

    const handleKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'ArrowDown') { event.preventDefault(); setActive((index) => (index + 1) % entries.length); }
        else if (event.key === 'ArrowUp') { event.preventDefault(); setActive((index) => (index - 1 + entries.length) % entries.length); }
        else if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); entries[active]?.run(); }
        else if (event.key === 'Escape') { event.preventDefault(); onClose(); }
        else if (event.key === 'Tab') event.preventDefault();
    };

    return createPortal(
        <div className="palette-scrim" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <div className="palette" role="dialog" aria-modal="true" aria-label={t('palette.title', { defaultValue: 'Search' })} onKeyDown={handleKeyDown}>
                <label className="palette-field">
                    <Search aria-hidden="true" />
                    <input
                        ref={inputRef}
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder={t('palette.placeholder', { defaultValue: 'Find an item, box or room' })}
                        role="combobox"
                        aria-expanded="true"
                        aria-controls="palette-list"
                        aria-activedescendant={entries[active] ? `palette-${entries[active].key}` : undefined}
                        autoComplete="off"
                        spellCheck={false}
                    />
                    <button type="button" className="palette-close" onClick={onClose} aria-label={t('common.close')}>esc</button>
                </label>
                <div className="palette-list" id="palette-list" role="listbox" ref={listRef}>
                    {entries.map((entry, index) => (
                        <div key={entry.key} role="presentation">
                            {entry.group !== entries[index - 1]?.group && <p className="palette-group">{entry.group}</p>}
                            <div
                                id={`palette-${entry.key}`}
                                role="option"
                                aria-selected={index === active}
                                className="palette-entry"
                                onMouseMove={() => index !== active && setActive(index)}
                                onClick={entry.run}
                            >
                                {entry.body}
                                <CornerDownLeft className="palette-enter" aria-hidden="true" />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>,
        document.body
    );
}
