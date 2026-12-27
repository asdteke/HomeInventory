import { useRef, type ChangeEvent, type DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, ImagePlus, Trash2 } from 'lucide-react';
import FullscreenImage from './FullscreenImage';
import SecureImage from './SecureImage';

interface PhotoFieldProps {
    label: string;
    /** Yeni seçilen, henüz kaydedilmemiş görsel. */
    preview?: string | null;
    /** Sunucuda kayıtlı, yetkiyle indirilen görsel. */
    stored?: string | null;
    onSelect: (file: File) => void;
    onRemove: () => void;
    accept?: string;
    className?: string;
}

/** Fotoğrafın kendisi düğmedir: boşken ekler, doluyken tam ekran açar. */
export default function PhotoField({ label, preview, stored, onSelect, onRemove, accept = 'image/*', className = '' }: PhotoFieldProps) {
    const { t } = useTranslation();
    const cameraInputRef = useRef<HTMLInputElement>(null);
    const galleryInputRef = useRef<HTMLInputElement>(null);
    const filled = Boolean(preview || stored);

    const pick = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) onSelect(file);
    };
    const drop = (event: DragEvent) => {
        event.preventDefault();
        const file = event.dataTransfer.files?.[0];
        if (file?.type.startsWith('image/')) onSelect(file);
    };

    return (
        <div className={`photo-field ${filled ? '' : 'is-empty'} ${className}`.trim()} role="group" aria-label={label} onDragOver={(event) => event.preventDefault()} onDrop={drop}>
            {preview ? (
                <FullscreenImage src={preview} alt={label} className="photo">
                    <img src={preview} alt="" />
                </FullscreenImage>
            ) : stored ? (
                <FullscreenImage src={stored} alt={label} secure className="photo">
                    <SecureImage src={stored} alt="" />
                </FullscreenImage>
            ) : (
                <button type="button" className="photo photo-add" onClick={() => galleryInputRef.current?.click()}>
                    <Camera aria-hidden="true" />
                    <span>{t('items.add_photo')}</span>
                </button>
            )}
            <div className="photo-acts">
                <button type="button" className="is-camera" onClick={() => cameraInputRef.current?.click()}><Camera />{t('items.form.take_photo')}</button>
                <button type="button" onClick={() => galleryInputRef.current?.click()}><ImagePlus />{t('items.form.choose_from_gallery')}</button>
                {filled && <button type="button" className="is-danger" onClick={onRemove}><Trash2 />{t('items.form.remove_photo')}</button>}
            </div>
            <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={pick} />
            <input ref={galleryInputRef} type="file" accept={accept} className="hidden" onChange={pick} />
        </div>
    );
}
