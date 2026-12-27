import { useEffect, useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import {
    BookOpen,
    Brush,
    CookingPot,
    Dumbbell,
    Gamepad2,
    Gift,
    Guitar,
    Laptop,
    Lightbulb,
    Package,
    Palette,
    Pencil,
    Pill,
    Plug,
    Plus,
    Shirt,
    Sofa,
    Sprout,
    ToyBrick,
    Trash2,
    Wrench
} from 'lucide-react';
import FloatingToast from './FloatingToast';
import IconActionButton from './IconActionButton';
import ModalDialog, { ConfirmDialog } from './ModalDialog';
import { OrganizeBar } from './OrganizationHub';
import PageLink from './PageLink';
import { EmptyState, LoadingState } from './ProductUI';
import { BRAND_KEY } from '../constants/branding';
import { fetchWithCache, getCachedData, hasCache, invalidateCache } from '../utils/apiCache';
import { getCategoryPresentation } from '../utils/categoryDisplay';

const DEFAULT_CATEGORY_COLOR = BRAND_KEY === 'homeinventory' ? '#6f9978' : '#2868d8';
const CATEGORIES_URL = '/api/categories';
const ITEM_CACHE_PATTERN = /^\/api\/items/;

interface CategoryIconOption {
    value: string;
    icon: React.ComponentType<any>;
    label: string;
}

const CATEGORY_ICON_OPTIONS: CategoryIconOption[] = [
    { value: '📦', icon: Package, label: 'General' },
    { value: '🍳', icon: CookingPot, label: 'Kitchen' },
    { value: '💻', icon: Laptop, label: 'Electronics' },
    { value: '🎨', icon: Palette, label: 'Hobbies' },
    { value: '🛋️', icon: Sofa, label: 'Furniture' },
    { value: '👕', icon: Shirt, label: 'Clothing' },
    { value: '📚', icon: BookOpen, label: 'Books' },
    { value: '🔧', icon: Wrench, label: 'Tools' },
    { value: '⚽', icon: Dumbbell, label: 'Sports' },
    { value: '🎮', icon: Gamepad2, label: 'Games' },
    { value: '🎸', icon: Guitar, label: 'Music' },
    { value: '🌱', icon: Sprout, label: 'Garden' },
    { value: '💡', icon: Lightbulb, label: 'Lighting' },
    { value: '🔌', icon: Plug, label: 'Appliances' },
    { value: '🧹', icon: Brush, label: 'Cleaning' },
    { value: '🛠️', icon: Wrench, label: 'Repair' },
    { value: '🎒', icon: Package, label: 'Bags' },
    { value: '💊', icon: Pill, label: 'Health' },
    { value: '🧸', icon: ToyBrick, label: 'Kids' },
    { value: '🎁', icon: Gift, label: 'Gifts' }
];

const CATEGORY_ICON_BY_VALUE = new Map<string, CategoryIconOption>(
    CATEGORY_ICON_OPTIONS.map((option) => [option.value, option])
);

interface Category {
    id: number | string;
    name: string;
    icon: string;
    color: string;
}

function isValidHexColor(value: string | null | undefined): boolean {
    return /^#[0-9a-fA-F]{6}$/.test(String(value || '').trim());
}

function getCategoryIconOption(category: Category, visibleName: string = ''): CategoryIconOption {
    const iconValue = String(category?.icon || '').trim();
    const directMatch = CATEGORY_ICON_BY_VALUE.get(iconValue);

    if (directMatch) {
        return directMatch;
    }

    const searchableName = `${category?.name || ''} ${visibleName}`.toLowerCase();

    if (searchableName.includes('mutfak') || searchableName.includes('kitchen')) return CATEGORY_ICON_BY_VALUE.get('🍳')!;
    if (searchableName.includes('elektronik') || searchableName.includes('electronic')) return CATEGORY_ICON_BY_VALUE.get('💻')!;
    if (searchableName.includes('hobi') || searchableName.includes('hobb')) return CATEGORY_ICON_BY_VALUE.get('🎨')!;
    if (searchableName.includes('mobilya') || searchableName.includes('furniture')) return CATEGORY_ICON_BY_VALUE.get('🛋️')!;
    if (searchableName.includes('giyim') || searchableName.includes('cloth')) return CATEGORY_ICON_BY_VALUE.get('👕')!;
    if (searchableName.includes('kitap') || searchableName.includes('book')) return CATEGORY_ICON_BY_VALUE.get('📚')!;
    if (searchableName.includes('alet') || searchableName.includes('tool')) return CATEGORY_ICON_BY_VALUE.get('🔧')!;
    if (searchableName.includes('spor') || searchableName.includes('sport')) return CATEGORY_ICON_BY_VALUE.get('⚽')!;

    return CATEGORY_ICON_BY_VALUE.get('📦')!;
}

export default function CategoryManager() {
    const { t, i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language;
    const [categories, setCategories] = useState<Category[]>(() => getCachedData(CATEGORIES_URL)?.categories || []);
    const [loading, setLoading] = useState(!hasCache(CATEGORIES_URL));
    const [editing, setEditing] = useState<Category | 'new' | null>(null);
    const [formData, setFormData] = useState({ name: '', icon: '📦', color: DEFAULT_CATEGORY_COLOR });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [pendingDeleteCategory, setPendingDeleteCategory] = useState<Category | null>(null);
    const [deleteSubmitting, setDeleteSubmitting] = useState(false);
    const [toast, setToast] = useState<{ title: string; description?: string; tone?: 'success' | 'danger' | 'warning' } | null>(null);

    const fetchCategories = async () => {
        try {
            await fetchWithCache(CATEGORIES_URL, (data) => setCategories(data.categories || []));
        } catch {
            setToast({ title: t('categories.load_error'), tone: 'danger' });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { void fetchCategories(); }, []);

    const refresh = () => {
        invalidateCache(CATEGORIES_URL);
        invalidateCache(ITEM_CACHE_PATTERN);
        return fetchCategories();
    };

    const openForm = (category: Category | 'new') => {
        setFormData(category === 'new'
            ? { name: '', icon: '📦', color: DEFAULT_CATEGORY_COLOR }
            : { name: getCategoryPresentation(category, language).name, icon: category.icon, color: category.color });
        setError('');
        setEditing(category);
    };

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (saving || !editing) return;
        setError('');
        if (!formData.name.trim()) {
            setError(t('categories.name_required', { defaultValue: 'Kategori adı gerekli' }));
            return;
        }
        if (!isValidHexColor(formData.color)) {
            setError(t('categories.color_required', { defaultValue: 'Color must be in #RRGGBB format' }));
            return;
        }
        setSaving(true);
        try {
            if (editing === 'new') await axios.post(CATEGORIES_URL, formData);
            else await axios.put(`${CATEGORIES_URL}/${editing.id}`, formData);
            setEditing(null);
            await refresh();
        } catch (submitError: any) {
            setError(submitError.response?.data?.error || t('common.error'));
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!pendingDeleteCategory) return;
        setDeleteSubmitting(true);
        try {
            await axios.delete(`${CATEGORIES_URL}/${pendingDeleteCategory.id}`);
            setCategories((current) => current.filter((category) => category.id !== pendingDeleteCategory.id));
            setToast({
                title: t('categories.delete_success_title', { defaultValue: 'Category deleted' }),
                description: t('categories.delete_success_body', { defaultValue: 'The category was removed from your inventory structure.' }),
                tone: 'success'
            });
            void refresh();
        } catch (deleteError: any) {
            setToast({ title: t('common.error'), description: deleteError.response?.data?.error || t('categories.delete_error'), tone: 'danger' });
        } finally {
            setPendingDeleteCategory(null);
            setDeleteSubmitting(false);
        }
    };

    if (loading) return <LoadingState title={t('common.loading')} />;

    const pickerColor = isValidHexColor(formData.color) ? formData.color : DEFAULT_CATEGORY_COLOR;

    return (
        <>
            <h1 className="page-title-lg clear-top truncate">{t('categories.title')}</h1>
            <OrganizeBar />

            {categories.length === 0 ? (
                <EmptyState
                    title={t('categories.empty_title', { defaultValue: 'No categories yet' })}
                    description={t('categories.empty_description', { defaultValue: 'Create a few categories so new items follow the same structure and are easier to scan later.' })}
                    actions={<button type="button" onClick={() => openForm('new')} className="btn-primary">{t('categories.new_category')}</button>}
                />
            ) : (
                <div className="category-rows">
                    {categories.map((category) => {
                        const { name } = getCategoryPresentation(category, language);
                        const CategoryIcon = getCategoryIconOption(category, name).icon;
                        return (
                            <div key={category.id} className="item-row">
                                <PageLink to={`/items?category_id=${category.id}`}>
                                    <CategoryIcon className="category-glyph" style={{ color: category.color }} aria-hidden="true" />
                                    <strong className="truncate">{name}</strong>
                                </PageLink>
                                <IconActionButton label={t('categories.edit_action', { defaultValue: 'Edit category' })} aria-label={`${t('categories.edit_action')}: ${name}`} icon={Pencil} onClick={() => openForm(category)} />
                                <IconActionButton label={t('categories.delete_action', { defaultValue: 'Delete category' })} aria-label={`${t('categories.delete_action')}: ${name}`} icon={Trash2} tone="danger" onClick={() => setPendingDeleteCategory(category)} />
                            </div>
                        );
                    })}
                    <button type="button" className="row-new" onClick={() => openForm('new')}><Plus aria-hidden="true" />{t('categories.new_category')}</button>
                </div>
            )}

            <ModalDialog
                isOpen={Boolean(editing)}
                title={editing === 'new' ? t('categories.new_title') : t('categories.edit_title')}
                onClose={() => !saving && setEditing(null)}
                footer={(
                    <>
                        <button type="button" onClick={() => setEditing(null)} disabled={saving} className="btn-secondary">{t('common.cancel')}</button>
                        <button type="submit" form="category-form" disabled={saving} className="btn-primary">{saving ? t('common.loading') : editing === 'new' ? t('common.add') : t('common.save')}</button>
                    </>
                )}
            >
                <form id="category-form" onSubmit={handleSubmit} noValidate className="form-stack">
                    <label className="field">
                        <span className="field-label">{t('categories.name_label')}</span>
                        <input autoFocus type="text" value={formData.name} onChange={(event) => setFormData({ ...formData, name: event.target.value })} className="input-field" aria-required="true" aria-invalid={Boolean(error) && !formData.name.trim()} />
                    </label>
                    <div className="field">
                        <span className="field-label" id="category-icon-label">{t('categories.icon_label')}</span>
                        <div className="icon-picker" role="radiogroup" aria-labelledby="category-icon-label">
                            {CATEGORY_ICON_OPTIONS.map(({ value, icon: Icon, label }) => {
                                const text = t(`categories.icons.${label.toLowerCase()}`, { defaultValue: label });
                                return (
                                    <button key={value} type="button" role="radio" aria-checked={formData.icon === value} onClick={() => setFormData({ ...formData, icon: value })} aria-label={text} title={text}>
                                        <Icon aria-hidden="true" />
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                    <div className="field">
                        <span className="field-label">{t('categories.color_label')}</span>
                        <div className="color-field">
                            <input type="color" value={pickerColor} onChange={(event) => setFormData({ ...formData, color: event.target.value })} aria-label={t('categories.color_label')} />
                            <input type="text" value={formData.color} onChange={(event) => setFormData({ ...formData, color: event.target.value.trim() })} pattern="#[0-9a-fA-F]{6}" aria-label={`${t('categories.color_label')} (#RRGGBB)`} aria-invalid={Boolean(error) && !isValidHexColor(formData.color)} className="input-field code" />
                        </div>
                    </div>
                    {error && <p className="field-error" role="alert">{error}</p>}
                </form>
            </ModalDialog>

            <ConfirmDialog
                isOpen={Boolean(pendingDeleteCategory)}
                title={t('categories.delete_title', { defaultValue: 'Delete this category?' })}
                description={<><strong>{pendingDeleteCategory ? getCategoryPresentation(pendingDeleteCategory, language).name : ''}</strong><br />{t('categories.delete_warning', { defaultValue: 'Items already using this category may need to be reassigned to keep filters and counts clear.' })}</>}
                confirmLabel={deleteSubmitting ? t('common.deleting', { defaultValue: 'Deleting...' }) : t('common.delete')}
                cancelLabel={t('common.cancel')}
                confirmButtonClassName="btn-danger"
                tone="danger"
                confirming={deleteSubmitting}
                onClose={() => !deleteSubmitting && setPendingDeleteCategory(null)}
                onConfirm={handleDelete}
            />

            <FloatingToast open={Boolean(toast)} title={toast?.title} description={toast?.description} tone={toast?.tone} onClose={() => setToast(null)} />
        </>
    );
}
