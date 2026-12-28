import CategoryGlyph from './CategoryGlyph';
import SecureImage from './SecureImage';

interface ItemThumbProps {
    src?: string | null;
    icon?: string | null;
    className?: string;
    /** Eşya sayfasına geçerken bu fotoğraf taşınır. */
    heroId?: number;
    /** Büyük görsel inene kadar gösterilecek, zaten inmiş küçük görsel. */
    preview?: string | null;
    children?: React.ReactNode;
}

/** Eşyanın fotoğrafı; fotoğraf yoksa kategorisinin çizgi simgesi. */
export default function ItemThumb({ src, icon, className = '', heroId, preview, children }: ItemThumbProps) {
    const glyph = <CategoryGlyph icon={icon} />;
    return (
        <span className={`photo ${className}`.trim()} data-hero={heroId}>
            {src
                ? <SecureImage lazy src={src} alt="" fallback={preview && preview !== src ? <SecureImage src={preview} alt="" /> : <span className="photo-wait" />} />
                : glyph}
            {children}
        </span>
    );
}
