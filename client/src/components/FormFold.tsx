import { useId, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

interface FormFoldProps {
    title: string;
    /** Bölüm kapalıyken içindeki dolu alanların özeti. */
    summary?: string;
    open: boolean;
    onToggle: () => void;
    children: ReactNode;
}

/** Durumunu formun tuttuğu açılır bölüm; hatalı alan olunca dışarıdan açılabilir. */
export default function FormFold({ title, summary, open, onToggle, children }: FormFoldProps) {
    const id = useId();
    return (
        <section className={`fold ${open ? 'is-open' : ''}`}>
            <button type="button" id={`${id}-trigger`} className="fold-trigger" onClick={onToggle} aria-expanded={open} aria-controls={id}>
                <span className="min-w-0 flex-1">
                    <h2>{title}</h2>
                    {!open && summary && <p className="truncate">{summary}</p>}
                </span>
                <ChevronDown className="fold-chevron" aria-hidden="true" />
            </button>
            <div id={id} role="region" aria-labelledby={`${id}-trigger`} className="fold-body">
                <div><div className="form-stack">{children}</div></div>
            </div>
        </section>
    );
}
