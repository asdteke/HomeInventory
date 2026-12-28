/** Ayar bölümleri `?tab=` ile adreslenir; eski `#settings-...` bağlantıları da çözülür. */
export const SETTINGS_SECTIONS = ['account', 'houses', 'security', 'borrow', 'appearance', 'data', 'about'] as const;
export type SettingsSectionId = typeof SETTINGS_SECTIONS[number];

export const ADMIN_TABS = ['dashboard', 'users', 'logs', 'email', 'backups'] as const;
export type AdminTabId = typeof ADMIN_TABS[number];

const SECTION_ALIASES: Record<string, SettingsSectionId> = {
    preferences: 'appearance',
    language: 'appearance',
    theme: 'appearance',
    household: 'houses',
    members: 'houses',
    password: 'security',
    passkeys: 'security',
    '2fa': 'security',
    'borrow-requests': 'borrow',
    backup: 'data'
};

const ADMIN_ALIASES: Record<string, AdminTabId> = { overview: 'dashboard', activity: 'logs', mail: 'email' };

function resolve<T extends string>(search: string, hash: string, ids: readonly T[], aliases: Record<string, T>): T | null {
    for (const raw of [new URLSearchParams(search).get('tab'), hash.replace(/^#/, '')]) {
        const name = String(raw || '').trim().toLowerCase().replace(/^settings-/, '');
        if (!name) continue;
        if ((ids as readonly string[]).includes(name)) return name as T;
        if (Object.hasOwn(aliases, name)) return aliases[name];
    }
    return null;
}

export const resolveSettingsSection = (search: string, hash: string) => resolve(search, hash, SETTINGS_SECTIONS, SECTION_ALIASES);
export const resolveAdminTab = (search: string, hash: string) => resolve(search, hash, ADMIN_TABS, ADMIN_ALIASES);
