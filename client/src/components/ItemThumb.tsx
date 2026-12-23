import type { CSSProperties } from 'react';
import CategoryGlyph from './CategoryGlyph';
import SecureImage from './SecureImage';

interface ItemThumbProps {
    src?: string | null;
    icon?: string | null;
    paint?: string;
    className?: string;
    /** Aynı adı taşıyan iki ekran arasında fotoğraf büyüyerek geçer. */
    transitionName?: string;
}

export default function ItemThumb({ src, icon, paint, className = '', transitionName }: ItemThumbProps) {
    const glyph = <CategoryGlyph icon={icon} />;
    return (
        <span className={`thumb ${className}`.trim()} style={{ '--paint': paint, viewTransitionName: transitionName } as CSSProperties}>
            {src ? <SecureImage src={src} alt="" fallback={glyph} /> : glyph}
        </span>
    );
}
