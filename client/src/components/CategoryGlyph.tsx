import { Armchair, BookOpen, Box, CookingPot, Dumbbell, Laptop, Package, Palette, Shirt, Wrench } from 'lucide-react';

/** Hazır kategorilerin simgeleri çizgi ikonla gelir; kullanıcının seçtiği emojiye dokunulmaz. */
const DEFAULT_GLYPHS: Record<string, typeof Package> = {
    '🍳': CookingPot, '💻': Laptop, '🎨': Palette, '🛋️': Armchair, '👕': Shirt,
    '📚': BookOpen, '🔧': Wrench, '⚽': Dumbbell, '📦': Box
};

export default function CategoryGlyph({ icon, className = '' }: { icon?: string | null; className?: string }) {
    const Glyph = icon ? DEFAULT_GLYPHS[icon] : Package;
    return Glyph
        ? <Glyph className={className} strokeWidth={1.75} aria-hidden="true" />
        : <span className={className} style={{ fontSize: '1.35em', lineHeight: 1 }} aria-hidden="true">{icon}</span>;
}
