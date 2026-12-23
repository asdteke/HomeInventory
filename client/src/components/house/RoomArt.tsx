import type { ReactNode } from 'react';
import type { RoomKind } from '../../utils/roomPaint';

/* Kesitteki mobilyalar. İki ton: a = uzak, b = yakın. Zemin y=100. */
const ART: Record<RoomKind, ReactNode> = {
    living_room: (
        <>
            <path className="a" d="M150 100V44h3v56zM139 44l5-20h15l5 20z" />
            <path className="b" d="M24 58q0-8 8-8h76q8 0 8 8v18H24z" />
            <path className="a" d="M34 62h34v16H34zM72 62h34v16H72z" />
            <path className="b" d="M14 70q0-6 6-6t6 6v10h88V70q0-6 6-6t6 6v24H14zM20 94h5v6h-5zM115 94h5v6h-5z" />
        </>
    ),
    bedroom: (
        <>
            <path className="a" d="M18 46q0-6 6-6h4v60H18z" />
            <path className="a" d="M30 64q0-6 6-6h22q6 0 6 6v8H30z" />
            <path className="b" d="M28 72h112q8 0 8 8v14H28zM30 94h6v6h-6zM138 94h6v6h-6z" />
            <path className="a" d="M64 72h76q8 0 8 8v6H64z" />
            <path className="b" d="M160 76h24v24h-24z" /><path className="a" d="M170 76v-8h4v8zM163 68l4-12h10l4 12z" />
        </>
    ),
    kitchen: (
        <>
            <path className="b" d="M14 28h34v72H14z" /><path className="a" d="M17 31h28v22H17zM17 56h28v41H17z" />
            <path className="b" d="M54 64h112v36H54z" /><path className="a" d="M57 70h30v27H57zM90 70h34v27H90zM127 70h36v27h-36z" />
            <path className="b" d="M52 60h116v5H52zM94 50h22v10H94zM116 52h9v3h-9z" />
            <path className="a" d="M142 60V48q0-7 7-7t7 7v2h-3v-2q0-4-4-4t-4 4v12z" />
        </>
    ),
    bathroom: (
        <>
            <path className="b" d="M18 66h104v8q0 18-18 18H36q-18 0-18-18zM32 92h7v8h-7zM101 92h7v8h-7z" />
            <path className="a" d="M14 62h112v6H14zM30 62V38q0-9 9-9t9 9h-4q0-5-5-5t-5 5v24z" />
            <path className="b" d="M142 60h34v8q0 10-10 10h-3v22h-8V78h-3q-10 0-10-10z" />
            <path className="a" d="M144 22h30v28h-30z" />
        </>
    ),
    office: (
        <>
            <path className="a" d="M52 34h50v30H52zM73 64h8v6h-8z" />
            <path className="b" d="M20 70h122v6H20zM26 76h5v24h-5zM100 76h36v24h-36z" />
            <path className="a" d="M103 79h30v8h-30zM103 89h30v8h-30z" />
            <path className="a" d="M158 28h28v72h-28z" /><path className="b" d="M161 32h5v16h-5zM167 35h4v13h-4zM172 32h6v16h-6zM161 54h8v16h-8zM171 57h5v13h-5zM162 78h20v16h-20z" />
        </>
    ),
    kids_room: (
        <>
            <path className="b" d="M20 30h5v70h-5zM118 30h5v70h-5zM25 46h93v8H25zM25 82h93v9H25z" />
            <path className="a" d="M28 38h22v8H28zM28 74h22v8H28zM50 42h68v5H50zM50 78h68v5H50z" />
            <path className="a" d="M146 100 164 62l18 38z" /><path className="b" d="M158 100l6-16 6 16z" />
        </>
    ),
    garage: (
        <>
            <path className="b" d="M14 82q0-10 12-12l16-3 14-15q4-4 10-4h34q7 0 12 5l13 13 12 3q9 2 9 11v10H14z" />
            <path className="a" d="M52 66l10-11q2-2 6-2h10v13zM83 53h16q4 0 7 3l10 10H83z" />
            <circle className="a" cx="42" cy="90" r="10" /><circle className="a" cx="114" cy="90" r="10" />
            <path className="b" d="M158 36h30v4h-30zM158 64h30v4h-30zM158 36h3v64h-3zM185 36h3v64h-3z" /><path className="a" d="M163 50h11v14h-11zM176 54h8v10h-8zM164 80h18v20h-18z" />
        </>
    ),
    balcony: (
        <>
            <path className="a" d="M36 70c-10-4-15-15-13-25 9 2 14 10 13 25zm0 0c1-14 8-24 18-25 1 11-6 21-18 25zm0 0c-4-14-3-24 1-32 6 9 5 21-1 32z" />
            <path className="b" d="M24 70h24l-4 22H28z" />
            <path className="b" d="M8 62h184v4H8zM8 96h184v4H8z" />
            <path className="b" d="M64 66h3v30h-3zM80 66h3v30h-3zM96 66h3v30h-3zM112 66h3v30h-3zM128 66h3v30h-3zM144 66h3v30h-3zM160 66h3v30h-3zM176 66h3v30h-3z" />
        </>
    ),
    storage: (
        <>
            <path className="b" d="M20 62h46v38H20z" /><path className="a" d="M39 62h8v14h-8z" />
            <path className="a" d="M30 32h34v30H30z" /><path className="b" d="M44 32h6v10h-6z" />
            <path className="b" d="M74 74h36v26H74z" /><path className="a" d="M89 74h6v9h-6z" />
            <path className="a" d="M138 40h5v60h-5zM166 40h5v60h-5zM143 50h23v4h-23zM143 66h23v4h-23zM143 82h23v4h-23z" />
        </>
    ),
    custom: (
        <>
            <path className="b" d="M20 56h80v38H20zM26 94h5v6h-5zM89 94h5v6h-5z" /><path className="a" d="M24 60h34v30H24zM62 60h34v30H62z" />
            <path className="a" d="M36 56V40h16v16zM64 56V32h12v24z" />
            <path className="b" d="M136 74h34v5h-34zM139 79h4v21h-4zM163 79h4v21h-4z" /><path className="a" d="M136 44h5v30h-5z" />
        </>
    )
};

export default function RoomArt({ kind }: { kind: RoomKind }) {
    return (
        <svg className="room-art" viewBox="0 0 200 100" preserveAspectRatio="xMinYMax meet" aria-hidden="true">
            {ART[kind]}
        </svg>
    );
}
