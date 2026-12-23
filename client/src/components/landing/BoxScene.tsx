import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScanLine } from 'lucide-react';
import scene from '../../assets/landing/boxes.webp';
import { glass } from '../../lib/glass';
import type { DemoItem } from './demo';

/** Etiketlerin fotoğraftaki yeri, yüzde olarak: sol, üst, genişlik, yükseklik. */
const LABELS: Record<string, [number, number, number, number]> = {
    'K-01': [36.23, 59.44, 13.67, 14.09],
    'K-02': [72.05, 62.9, 14.4, 14.77],
    'K-03': [34.18, 24.31, 13.83, 14.4]
};

export default function BoxScene({ items }: { items: DemoItem[] }) {
    const { t } = useTranslation();
    const pick = (...ids: string[]) => ids.map((id) => items.find((item) => item.id === id)!);
    const boxes = [
        { code: 'K-01', content: pick('kettle', 'mug', 'bottle') },
        { code: 'K-02', content: pick('books') },
        { code: 'K-03', content: pick('camera', 'headphones', 'radio') }
    ];
    const [active, setActive] = useState(boxes[0].code);
    const box = boxes.find(({ code }) => code === active)!;
    const [left, top, width, height] = LABELS[active];

    return (
        <div className="box-scene">
            <div className="box-plane">
                <img src={scene} alt="" loading="lazy" decoding="async" width={1500} height={1000} />
                <span className="box-finder" aria-hidden="true" style={{ left: `${left - 2}%`, top: `${top - 3}%`, width: `${width + 4}%`, height: `${height + 6}%` }}><i /><i /><i /><i /></span>
                {boxes.map(({ code }) => {
                    const [x, y, w, h] = LABELS[code];
                    return (
                        <button
                            key={code}
                            type="button"
                            aria-pressed={code === active}
                            aria-label={`${t('landing.boxes.scan', { defaultValue: 'Scan the label' })}: ${code}`}
                            style={{ left: `${x - 2}%`, top: `${y - 3}%`, width: `${w + 4}%`, height: `${h + 6}%` }}
                            onClick={() => setActive(code)}
                            onMouseEnter={() => setActive(code)}
                        />
                    );
                })}
            </div>
            <div className="box-sheet glass" ref={glass} aria-live="polite">
                <p><ScanLine aria-hidden="true" /><strong>{box.code}</strong><span>{box.content[0].category}</span></p>
                <ul key={box.code}>
                    {box.content.map((item, index) => (
                        <li key={item.id} style={{ animationDelay: `${index * 55}ms` }}>
                            <span className="photo"><img src={item.photo} alt="" width={640} height={640} loading="lazy" /></span>
                            <span>{item.name}</span>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
}
