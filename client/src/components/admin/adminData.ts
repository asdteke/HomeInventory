function toSafeNumber(value: any): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
}

export interface AdminStats {
    users: {
        total: number;
        admins: number;
        banned: number;
        locked: number;
        new_today: number;
        new_week: number;
    };
    households: {
        total: number;
        memberships: number;
        pending_requests: number;
    };
    inventory: {
        items: number;
        public_items: number;
        private_items: number;
        active_borrows: number;
        rooms: number;
        categories: number;
        locations: number;
    };
    server: {
        memory_percent: number;
        uptime_hours: number;
        uploads_mb: number;
        node_version: string;
        email_configured: boolean;
        error_log_count: number;
    };
    recent_activity: any[];
    recent_users: any[];
}

export function normalizeAdminStats(raw: any): AdminStats {
    const source = raw && typeof raw === 'object' ? raw : {};
    const users = source.users && typeof source.users === 'object' ? source.users : {};
    const households = source.households && typeof source.households === 'object' ? source.households : {};
    const inventory = source.inventory && typeof source.inventory === 'object' ? source.inventory : {};
    const server = source.server && typeof source.server === 'object' ? source.server : {};

    return {
        users: {
            total: toSafeNumber(users.total),
            admins: toSafeNumber(users.admins),
            banned: toSafeNumber(users.banned),
            locked: toSafeNumber(users.locked),
            new_today: toSafeNumber(users.new_today),
            new_week: toSafeNumber(users.new_week)
        },
        households: {
            total: toSafeNumber(households.total),
            memberships: toSafeNumber(households.memberships),
            pending_requests: toSafeNumber(households.pending_requests)
        },
        inventory: {
            items: toSafeNumber(inventory.items),
            public_items: toSafeNumber(inventory.public_items),
            private_items: toSafeNumber(inventory.private_items),
            active_borrows: toSafeNumber(inventory.active_borrows),
            rooms: toSafeNumber(inventory.rooms),
            categories: toSafeNumber(inventory.categories),
            locations: toSafeNumber(inventory.locations)
        },
        server: {
            memory_percent: toSafeNumber(server.memory_percent),
            uptime_hours: toSafeNumber(server.uptime_hours),
            uploads_mb: toSafeNumber(server.uploads_mb),
            node_version: server.node_version || '',
            email_configured: Boolean(server.email_configured),
            error_log_count: toSafeNumber(server.error_log_count)
        },
        recent_activity: Array.isArray(source.recent_activity) ? source.recent_activity : [],
        recent_users: Array.isArray(source.recent_users) ? source.recent_users : []
    };
}

export interface AdminUser {
    id: string;
    username: string;
    role: string;
    created_at: string;
    last_login: string | null;
    is_banned: boolean;
    failed_login_count: number;
    house_count: number;
    owned_item_count: number;
    pending_house_requests: number;
    passkey_count: number;
}

export function normalizeAdminUsers(rawUsers: any[]): AdminUser[] {
    return Array.isArray(rawUsers)
        ? rawUsers.map((user) => ({
            id: String(user?.id || ''),
            username: String(user?.username || ''),
            role: String(user?.role || ''),
            created_at: String(user?.created_at || ''),
            last_login: user?.last_login ? String(user.last_login) : null,
            is_banned: Boolean(user?.is_banned),
            failed_login_count: toSafeNumber(user?.failed_login_count),
            house_count: toSafeNumber(user?.house_count),
            owned_item_count: toSafeNumber(user?.owned_item_count),
            pending_house_requests: toSafeNumber(user?.pending_house_requests),
            passkey_count: toSafeNumber(user?.passkey_count)
        }))
        : [];
}

export interface AdminLogEntry {
    id: string;
    created_at?: string;
    timestamp?: string;
    type?: string;
    file?: string;
    action?: string;
    details?: string;
    error?: string;
}

export interface ErrorLogEntry {
    timestamp: string;
    error: string;
    file: string;
}

export interface AdminLogs {
    adminLogs: AdminLogEntry[];
    errorLogs: ErrorLogEntry[];
}

export function normalizeAdminLogs(raw: any): AdminLogs {
    const source = raw && typeof raw === 'object' ? raw : {};
    return {
        adminLogs: Array.isArray(source.adminLogs) ? source.adminLogs : [],
        errorLogs: Array.isArray(source.errorLogs) ? source.errorLogs : []
    };
}

export interface EmailStatus {
    configured: boolean;
    from: string;
    rateLimit: string;
    provider: string;
}

export function normalizeEmailStatus(raw: any): EmailStatus {
    const source = raw && typeof raw === 'object' ? raw : {};
    return {
        configured: Boolean(source.configured),
        from: source.from || '',
        rateLimit: source.rateLimit || '',
        provider: source.provider || ''
    };
}

export const USER_FILTERS = ['all', 'active', 'banned', 'admin'] as const;
export type UserFilterType = typeof USER_FILTERS[number];

/** Engelli olmayan her hesap etkindir; yöneticiler de. */
export function matchesUserFilter(user: Pick<AdminUser, 'role' | 'is_banned'>, filter: UserFilterType): boolean {
    if (filter === 'admin') return user.role === 'admin';
    if (filter === 'banned') return user.is_banned;
    if (filter === 'active') return !user.is_banned;
    return true;
}
