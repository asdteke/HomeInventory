import { useLayoutEffect, useMemo } from 'react';
import { ChevronDown, ChevronLeft } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { AccessTools } from './AccessShell';
import BrandLogo from './BrandLogo';
import { pageCommitted } from '../lib/pageTransition';

const SECTION_TITLE_PATTERN = /^(?:\d+\.\s+|#{2,3}\s+)(.+)$/;
const TURKISH_CHAR_MAP: Record<string, string> = {
    'ı': 'i',
    'İ': 'i',
    'ş': 's',
    'Ş': 's',
    'ğ': 'g',
    'Ğ': 'g',
    'ü': 'u',
    'Ü': 'u',
    'ö': 'o',
    'Ö': 'o',
    'ç': 'c',
    'Ç': 'c'
};

type BodyBlock = { kind: 'text'; text: string } | { kind: 'list'; items: string[] };

/** Satırları metindeki sırasıyla paragraf ve listelere ayırır. */
function splitBody(rawBody: string): BodyBlock[] {
    const blocks: BodyBlock[] = [];
    String(rawBody || '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .forEach((line) => {
            if (!line.startsWith('- ')) {
                blocks.push({ kind: 'text', text: line });
                return;
            }
            const item = line.replace(/^- /, '').trim();
            const last = blocks[blocks.length - 1];
            if (last?.kind === 'list') last.items.push(item);
            else blocks.push({ kind: 'list', items: [item] });
        });
    return blocks;
}

function renderInlineEmphasis(text: string | null | undefined): React.ReactNode[] {
    const value = String(text || '');
    const parts = value.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);

    return parts.map((part, index) => {
        if (part.startsWith('**') && part.endsWith('**')) {
            return (
                <strong key={`${part}-${index}`}>{part.slice(2, -2)}</strong>
            );
        }

        return <span key={`${part}-${index}`}>{part}</span>;
    });
}

function normalizeForSlug(value: string): string {
    return String(value || '')
        .split('')
        .map((char) => TURKISH_CHAR_MAP[char] || char)
        .join('')
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '');
}

function createSectionId(title: string, index: number, usedIds: Map<string, number>): string {
    const base = normalizeForSlug(title)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || `section-${index + 1}`;

    const duplicateCount = usedIds.get(base) || 0;
    usedIds.set(base, duplicateCount + 1);

    return duplicateCount === 0 ? base : `${base}-${duplicateCount + 1}`;
}

function looksLikeDocumentHeading(block: string): boolean {
    const lines = String(block || '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

    return lines.length === 1 && lines[0].length <= 90 && !SECTION_TITLE_PATTERN.test(lines[0]);
}

interface ParsedSection {
    title: string;
    id: string;
    blocks: BodyBlock[];
}

interface ParsedLegalContent {
    documentHeading: string;
    intro: BodyBlock[];
    sections: ParsedSection[];
}

function parseLegalContent(content: string): ParsedLegalContent {
    const blocks = String(content || '')
        .split(/\n\s*\n/)
        .map((block) => block.trim())
        .filter(Boolean);

    let documentHeading = '';
    const usedIds = new Map<string, number>();
    const bodyBlocks = [...blocks];
    const intro: string[] = [];
    const sections: { title: string; id: string; body: string }[] = [];

    if (bodyBlocks.length && looksLikeDocumentHeading(bodyBlocks[0])) {
        documentHeading = bodyBlocks.shift() || '';
    }

    bodyBlocks.forEach((block) => {
        const lines = block.split('\n');
        const firstLine = lines[0]?.trim() || '';
        const sectionMatch = firstLine.match(SECTION_TITLE_PATTERN);

        if (sectionMatch) {
            lines.shift();
            const title = sectionMatch[1].trim();
            sections.push({
                title,
                id: createSectionId(title, sections.length, usedIds),
                body: lines.join('\n').trim()
            });
            return;
        }

        if (sections.length === 0) {
            intro.push(block);
            return;
        }

        sections[sections.length - 1].body = `${sections[sections.length - 1].body}\n\n${block}`.trim();
    });

    return {
        documentHeading,
        intro: intro.flatMap(splitBody),
        sections: sections.map(({ title, id, body }) => ({ title, id, blocks: splitBody(body) }))
    };
}

export interface SummaryBlockItem {
    title: string;
    description?: string;
    items: string[];
    shortcuts?: { label: string; title: string }[];
}

export interface LegalDocumentPageProps {
    title: string;
    description: string;
    content: string;
    summaryBlock?: SummaryBlockItem;
    supportLabel: string;
    supportValue: string;
    supportHref?: string;
    backLabel: string;
    translationLanguage?: string;
}

function LegalBody({ blocks }: { blocks: BodyBlock[] }) {
    return blocks.map((block, index) => (block.kind === 'text'
        ? <p key={index}>{renderInlineEmphasis(block.text)}</p>
        : <ul key={index}>{block.items.map((item) => <li key={item}>{renderInlineEmphasis(item)}</li>)}</ul>));
}

export default function LegalDocumentPage({
    title,
    description,
    content,
    summaryBlock,
    supportLabel,
    supportValue,
    supportHref,
    backLabel,
    translationLanguage
}: LegalDocumentPageProps) {
    const { i18n } = useTranslation();
    const { hash } = useLocation();
    const documentLanguage = translationLanguage || i18n.resolvedLanguage || i18n.language || 'en';
    const documentT = i18n.getFixedT(documentLanguage);
    const parsed = useMemo(() => parseLegalContent(content), [content]);

    useLayoutEffect(() => {
        const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
        if (target) target.scrollIntoView();
        else window.scrollTo(0, 0);
        pageCommitted();
        // Yalnız açılışta; sonrasında bölüm bağlantılarını tarayıcı kaydırır.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const summaryShortcuts = (summaryBlock?.shortcuts || []).flatMap((shortcut) => {
        const section = parsed.sections.find((entry) => entry.title === shortcut.title);
        return section ? [{ id: section.id, label: shortcut.label }] : [];
    });
    const contents = parsed.sections.map((section) => <a key={section.id} href={`#${section.id}`}>{section.title}</a>);

    return (
        <div id="document-top" className="legal" lang={documentLanguage}>
            <header className="legal-top">
                <Link to="/" className="access-brand"><BrandLogo variant="full" size="sm" /></Link>
                <AccessTools />
            </header>

            <main className="legal-main">
                <Link to="/" className="legal-back"><ChevronLeft aria-hidden="true" />{backLabel}</Link>
                <h1>{title}</h1>
                <p className="access-lead">{renderInlineEmphasis(description)}</p>

                {summaryBlock && (
                    <section className="legal-summary">
                        <h2>{summaryBlock.title}</h2>
                        {summaryBlock.description && <p>{renderInlineEmphasis(summaryBlock.description)}</p>}
                        <ul>{summaryBlock.items.map((item) => <li key={item}>{renderInlineEmphasis(item)}</li>)}</ul>
                        {summaryShortcuts.length > 0 && (
                            <nav aria-label={documentT('legal.jump_to')}>
                                {summaryShortcuts.map((shortcut) => <a key={shortcut.id} href={`#${shortcut.id}`}>{shortcut.label}</a>)}
                            </nav>
                        )}
                    </section>
                )}

                {contents.length > 0 && (
                    <details className="legal-contents">
                        <summary>{documentT('legal.contents')}<ChevronDown aria-hidden="true" /></summary>
                        <nav aria-label={documentT('legal.contents')}>{contents}</nav>
                    </details>
                )}

                <LegalBody blocks={parsed.intro} />
                {parsed.sections.map((section) => (
                    <section key={section.id} id={section.id}>
                        <h2>{section.title}</h2>
                        <LegalBody blocks={section.blocks} />
                    </section>
                ))}

                <footer>
                    <p>{supportLabel}</p>
                    <a
                        href={supportHref || `mailto:${supportValue}`}
                        target={supportHref?.startsWith('http') ? '_blank' : undefined}
                        rel={supportHref?.startsWith('http') ? 'noreferrer' : undefined}
                        className="text-link"
                    >
                        {supportValue}
                    </a>
                </footer>
            </main>

            {contents.length > 0 && (
                <aside className="legal-aside">
                    <nav aria-label={documentT('legal.on_this_page')}>
                        <strong>{documentT('legal.on_this_page')}</strong>
                        {contents}
                    </nav>
                </aside>
            )}
        </div>
    );
}
