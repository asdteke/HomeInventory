import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { getRoomPresentation } from '../utils/roomDisplay';
import { roomPaint, type PaintableRoom } from '../utils/roomPaint';

/** Oda adı, yanında duvar rengiyle. */
export default function RoomRef({ room, paint, className = '' }: { room: PaintableRoom; paint?: string; className?: string }) {
    const { i18n } = useTranslation();
    return (
        <span className={`room-ref ${className}`.trim()}>
            <span className="paint" style={{ '--paint': paint || roomPaint(room) } as CSSProperties} aria-hidden="true" />
            <span className="truncate">{getRoomPresentation(room, i18n.resolvedLanguage || i18n.language).name}</span>
        </span>
    );
}
