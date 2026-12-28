import { useEffect, useId, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { Check, ChevronDown, Lock, Plus, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface CreatableLocationSelectProps {
    roomId?: string | number | null;
    value?: string | number | null;
    locations: any[];
    allowPrivate: boolean;
    onChange: (locationId: string) => void;
    onCreated: (location: any) => void;
    onError: (message: string) => void;
}

export default function CreatableLocationSelect({
    roomId,
    value,
    locations,
    allowPrivate,
    onChange,
    onCreated,
    onError
}: CreatableLocationSelectProps) {
    const { t } = useTranslation();
    const listboxId = useId();
    const inputRef = useRef<HTMLInputElement>(null);
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [creating, setCreating] = useState(false);
    const [newLocationPublic, setNewLocationPublic] = useState(!allowPrivate);
    const [saving, setSaving] = useState(false);

    const selectedLocation = useMemo(() => (
        locations.find((location) => String(location.id) === String(value || ''))
    ), [locations, value]);
    const selectedName = selectedLocation?.name || '';
    const normalizedSearch = search.trim().toLocaleLowerCase();
    const filteredLocations = useMemo(() => (
        locations.filter((location) => (
            !normalizedSearch
            || String(location.name || '').toLocaleLowerCase().includes(normalizedSearch)
        ))
    ), [locations, normalizedSearch]);
    const exactMatch = locations.some((location) => (
        String(location.name || '').trim().toLocaleLowerCase() === normalizedSearch
    ));

    useEffect(() => {
        setOpen(false);
        setSearch('');
        setCreating(false);
        setNewLocationPublic(!allowPrivate);
    }, [roomId]);

    useEffect(() => {
        if (!open) setSearch(selectedName);
    }, [open, selectedName]);

    useEffect(() => {
        if (!allowPrivate) setNewLocationPublic(true);
    }, [allowPrivate]);

    const close = (restoreSelection = true) => {
        if (saving) return;
        setOpen(false);
        setCreating(false);
        if (restoreSelection) setSearch(selectedName);
    };

    const choose = (location: any) => {
        onChange(String(location.id));
        setSearch(location.name);
        setCreating(false);
        setOpen(false);
    };

    const createLocation = async () => {
        const nextName = search.trim();
        if (!nextName || !roomId || saving) return;
        setSaving(true);
        try {
            const response = await axios.post('/api/locations', {
                name: nextName,
                room_id: roomId,
                is_public: allowPrivate ? newLocationPublic : true
            });
            const newLocation = response.data.location;
            setSearch(newLocation.name);
            setOpen(false);
            setCreating(false);
            onCreated(newLocation);
        } catch {
            onError(t('items.messages.location_add_error'));
        } finally {
            setSaving(false);
        }
    };

    if (!roomId) return null;

    const listed = open && !creating && filteredLocations.length > 0;

    return (
        <div
            className="place-select"
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) close();
            }}
        >
            <div className="place-input">
                <input
                    ref={inputRef}
                    type="text"
                    value={search}
                    onChange={(event) => {
                        setSearch(event.target.value);
                        setOpen(true);
                        setCreating(false);
                        if (value) onChange('');
                    }}
                    onFocus={() => setOpen(true)}
                    onKeyDown={(event) => {
                        if (event.key === 'Escape' && open) {
                            event.preventDefault();
                            close();
                        }
                        if (event.key === 'Enter' && open) {
                            event.preventDefault();
                            const match = locations.find((location) => String(location.name || '').trim().toLocaleLowerCase() === normalizedSearch);
                            if (match) choose(match);
                            else if (creating) void createLocation();
                            else if (normalizedSearch) setCreating(true);
                        }
                    }}
                    className="input-field"
                    placeholder={t('items.form.location_placeholder')}
                    aria-label={t('items.form.location')}
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={open}
                    aria-controls={listboxId}
                    maxLength={120}
                />
                {search && (
                    <button
                        type="button"
                        onClick={() => {
                            onChange('');
                            setSearch('');
                            setCreating(false);
                            setOpen(true);
                            inputRef.current?.focus();
                        }}
                        aria-label={t('common.clear')}
                    >
                        <X aria-hidden="true" />
                    </button>
                )}
                <button
                    type="button"
                    onClick={() => {
                        setOpen((current) => !current);
                        inputRef.current?.focus();
                    }}
                    aria-label={t('items.form.location')}
                    aria-expanded={open}
                >
                    <ChevronDown className={`transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
            </div>

            {open && (
                <div
                    className="place-menu"
                    // WebKit (macOS launcher WebView, Safari) does not focus buttons on click, so
                    // the root onBlur would close the menu before the click lands. Keep focus put.
                    onMouseDown={(event) => event.preventDefault()}
                >
                    <div id={listboxId} role="listbox" aria-label={t('items.form.location')} hidden={!listed}>
                        {listed && filteredLocations.map((location) => {
                            const selected = String(location.id) === String(value || '');
                            const locationPublic = location.is_public === undefined || Boolean(location.is_public);
                            return (
                                <button key={location.id} type="button" role="option" aria-selected={selected} onClick={() => choose(location)}>
                                    <span className="truncate">{location.name}</span>
                                    {!locationPublic && <Lock aria-label={t('items.form.location_private')} />}
                                    {selected && <Check className="ms-auto" aria-hidden="true" />}
                                </button>
                            );
                        })}
                    </div>

                    {!creating && normalizedSearch && !exactMatch && (
                        <button type="button" onClick={() => setCreating(true)}>
                            <Plus aria-hidden="true" />
                            <span className="truncate">{t('items.form.location_create', { name: search.trim() })}</span>
                        </button>
                    )}

                    {!creating && filteredLocations.length === 0 && !normalizedSearch && (
                        <p className="field-hint">{t('items.form.location_empty')}</p>
                    )}

                    {creating && (
                        <div className="place-create">
                            <strong className="truncate">{search.trim()}</strong>
                            {allowPrivate && (
                                <label className="setting-row">
                                    <span>{t('items.form.location_public')}</span>
                                    <button
                                        type="button"
                                        role="switch"
                                        aria-checked={newLocationPublic}
                                        aria-label={t('items.form.location_privacy')}
                                        className="switch"
                                        onClick={() => setNewLocationPublic((current) => !current)}
                                    />
                                </label>
                            )}
                            <div className="flex flex-wrap gap-2">
                                <button type="button" onClick={() => void createLocation()} disabled={saving} className="btn-primary btn-sm">
                                    {saving ? t('items.form.location_saving') : t('items.form.location_save')}
                                </button>
                                <button type="button" onClick={() => setCreating(false)} disabled={saving} className="btn-secondary btn-sm">
                                    {t('common.cancel')}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
