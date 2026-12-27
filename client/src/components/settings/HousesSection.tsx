import { Suspense, lazy, useEffect, useState, type FormEvent } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { copyTextToClipboard } from '../../utils/clipboard';
import { parseServerTimestamp } from '../../utils/appFormatting';
import IconActionButton from '../IconActionButton';
import { ConfirmDialog } from '../ModalDialog';
import { EmptyState, LoadingState } from '../ProductUI';
import { CheckLine, Field, FormDialog, ModalLoading, Row, type House, type Notify, type SettingsUser } from './parts';

const HouseKeyModal = lazy(() => import('../HouseKeyModal'));

export interface OwnPendingRequest {
    id: number;
    requested_house_name: string;
    created_at: string;
}

interface HouseMember {
    id: number;
    username: string;
    joined_at?: string;
    is_owner: number;
}

interface JoinRequest {
    id: number;
    username: string;
    requested_house_name: string;
    created_at: string;
}

interface HousesSectionProps {
    user: SettingsUser | null;
    houses: House[] | null;
    ownRequests: OwnPendingRequest[];
    activeHouseId: number | null | undefined;
    onActiveHouse: (id: number | null | undefined) => void;
    reloadHouses: () => Promise<void>;
    notify: Notify;
}

export default function HousesSection({ user, houses, ownRequests, activeHouseId, onActiveHouse, reloadHouses, notify }: HousesSectionProps) {
    const { t: tRaw } = useTranslation();
    const t = tRaw as any;
    const { refreshUser } = useAuth();
    const [houseKey, setHouseKey] = useState('');
    const [members, setMembers] = useState<HouseMember[]>([]);
    const [requests, setRequests] = useState<JoinRequest[]>([]);
    const [canManage, setCanManage] = useState(false);
    const [loadingMembers, setLoadingMembers] = useState(false);
    const [memberAction, setMemberAction] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [dialog, setDialog] = useState<'' | 'join' | 'create' | 'reveal' | 'copy' | 'key'>('');
    const [acknowledged, setAcknowledged] = useState(false);
    const [joinKey, setJoinKey] = useState('');
    const [houseName, setHouseName] = useState('');
    const [leaving, setLeaving] = useState<House | null>(null);
    const [kicking, setKicking] = useState<HouseMember | null>(null);
    const [transferring, setTransferring] = useState<HouseMember | null>(null);

    const activeHouse = houses?.find((house) => house.id === activeHouseId) || null;

    const fetchMembers = async (isCurrent = () => true) => {
        setLoadingMembers(true);
        try {
            const res = await axios.get('/api/houses/members');
            if (!isCurrent()) return;
            setMembers(res.data.members);
            setRequests(res.data.pendingRequests || []);
            setCanManage(Boolean(res.data.viewerCanManageMembers));
        } catch (err) {
            console.error('Error fetching members:', err);
        } finally {
            if (isCurrent()) setLoadingMembers(false);
        }
    };

    // Ev değişince eskisinin anahtarı ve üyeleri ekranda kalmaz.
    useEffect(() => {
        let current = true;
        setHouseKey('');
        setMembers([]);
        setRequests([]);
        setCanManage(false);
        if (activeHouseId) {
            axios.get('/api/houses/key')
                .then((res) => { if (current) setHouseKey(res.data.key); })
                .catch((err) => console.error('Error fetching house key:', err));
            void fetchMembers(() => current);
        }
        return () => { current = false; };
    }, [activeHouseId]);

    const open = (next: typeof dialog) => {
        setError('');
        setAcknowledged(false);
        setDialog(next);
    };

    const switchHouse = async (houseId: number) => {
        if (houseId === activeHouseId) return;
        setBusy(true);
        try {
            const res = await axios.post('/api/houses/switch', { house_id: houseId });
            await refreshUser();
            onActiveHouse(houseId);
            window.dispatchEvent(new Event('houseChanged'));
            notify.success(t('settings.messages.house_switched', { name: res.data.house.name }));
        } catch {
            notify.error(t('settings.messages.house_switch_error'));
        } finally {
            setBusy(false);
        }
    };

    const joinHouse = async (event: FormEvent) => {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            await axios.post('/api/houses/join', { key: joinKey, name: houseName });
            await reloadHouses();
            await refreshUser();
            setDialog('');
            setJoinKey('');
            setHouseName('');
            notify.success(t('settings.messages.house_request_sent_success'));
        } catch (err: any) {
            setError(err.response?.data?.error || t('settings.messages.house_join_error'));
        } finally {
            setBusy(false);
        }
    };

    const createHouse = async (event: FormEvent) => {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            const res = await axios.post('/api/houses', { name: houseName });
            await refreshUser();
            onActiveHouse(res.data.house.id);
            await reloadHouses();
            window.dispatchEvent(new Event('houseChanged'));
            setDialog('');
            setHouseName('');
            notify.success(t('settings.messages.house_created_success', { name: res.data.house.name }));
        } catch (err: any) {
            setError(err.response?.data?.error || t('settings.messages.house_create_error'));
        } finally {
            setBusy(false);
        }
    };

    const leaveHouse = async () => {
        if (!leaving) return;
        setBusy(true);
        try {
            await axios.post(`/api/houses/${leaving.id}/leave`);
            await refreshUser();
            // Etkin evden çıkılınca yerine geçeni sunucu seçer.
            if (leaving.id === activeHouseId) {
                const res = await axios.get('/api/auth/me');
                onActiveHouse(res.data.user.active_house_id);
                window.dispatchEvent(new Event('houseChanged'));
            }
            await reloadHouses();
            setLeaving(null);
            notify.show({ title: t('settings.messages.house_left_success'), description: t('settings.my_houses.leave_success_body') });
        } catch (err: any) {
            notify.error(err.response?.data?.error || t('settings.messages.house_left_error'));
        } finally {
            setBusy(false);
        }
    };

    const answerRequest = async (request: JoinRequest, answer: 'approve' | 'reject') => {
        setMemberAction(`${answer}-${request.id}`);
        try {
            await axios.post(`/api/houses/requests/${request.id}/${answer}`);
            await fetchMembers();
            await reloadHouses();
            notify.success(t(answer === 'approve' ? 'settings.messages.request_approved' : 'settings.messages.request_rejected'));
        } catch (err: any) {
            notify.error(err.response?.data?.error || t('settings.messages.request_action_error'));
        } finally {
            setMemberAction('');
        }
    };

    const kickMember = async () => {
        if (!kicking) return;
        setMemberAction(`kick-${kicking.id}`);
        try {
            await axios.post(`/api/houses/members/${kicking.id}/kick`);
            await fetchMembers();
            setKicking(null);
            notify.show({ title: t('settings.messages.member_kicked'), description: t('settings.house_info.kick_success_body', { name: kicking.username }) });
        } catch (err: any) {
            notify.error(err.response?.data?.error || t('settings.messages.member_kick_error'));
        } finally {
            setMemberAction('');
        }
    };

    const transferOwner = async () => {
        if (!transferring) return;
        setMemberAction(`transfer-${transferring.id}`);
        try {
            await axios.post(`/api/houses/members/${transferring.id}/transfer-owner`);
            await Promise.all([fetchMembers(), reloadHouses(), refreshUser()]);
            setTransferring(null);
            window.dispatchEvent(new Event('houseChanged'));
            notify.show({
                title: t('settings.messages.house_owner_transferred'),
                description: t('settings.house_info.transfer_owner_success_body', { name: transferring.username })
            });
        } catch (err: any) {
            notify.error(err.response?.data?.error || t('settings.messages.house_owner_transfer_error'));
        } finally {
            setMemberAction('');
        }
    };

    const notifyCopied = () => notify.show({ title: t('settings.house_info.copy_success_title'), description: t('settings.house_info.copy_success_body') });
    const copyKey = async () => {
        try {
            await copyTextToClipboard(houseKey);
            setDialog('');
            notifyCopied();
        } catch (err) {
            console.error('House key copy failed:', err);
            notify.error(t('settings.house_info.copy_error'));
        }
    };

    if (!houses) return <LoadingState compact title={t('common.loading')} />;

    const actions = (
        <>
            <button type="button" className="btn-secondary" onClick={() => open('create')}>{t('settings.my_houses.new_house')}</button>
            <button type="button" className="btn-secondary" onClick={() => open('join')}>{t('settings.my_houses.join_house')}</button>
        </>
    );

    return (
        <>
            {houses.length === 0
                ? <EmptyState title={t('settings.my_houses.no_house')} description={t('settings.my_houses.empty_description')} actions={actions} />
                : (
                    <>
                        {houses.map((house) => (
                            <Row
                                key={house.id}
                                title={house.name}
                                detail={[
                                    t('settings.my_houses.member_count', { count: house.member_count }),
                                    t('settings.my_houses.item_count', { count: house.item_count || 0 }),
                                    house.is_owner === 1 && t('settings.my_houses.owner')
                                ].filter(Boolean).join(', ')}
                            >
                                {house.id === activeHouseId
                                    ? <span className="tag">{t('settings.my_houses.active')}</span>
                                    : <button type="button" className="btn-secondary btn-sm" onClick={() => switchHouse(house.id)} disabled={busy}>{t('settings.my_houses.switch')}</button>}
                                <IconActionButton label={`${t('settings.my_houses.leave')}: ${house.name}`} icon={LogOut} tone="danger" disabled={busy} onClick={() => setLeaving(house)} />
                            </Row>
                        ))}
                        <div className="set-acts">{actions}</div>
                    </>
                )}

            {ownRequests.length > 0 && (
                <section>
                    <h3>{t('settings.pending_requests.title')}</h3>
                    {ownRequests.map((request) => (
                        <Row
                            key={request.id}
                            title={request.requested_house_name}
                            detail={t('settings.pending_requests.waiting_since', { date: parseServerTimestamp(request.created_at) })}
                        />
                    ))}
                </section>
            )}

            {activeHouseId && requests.length > 0 && (
                <section>
                    <h3>{t('settings.house_info.pending_requests')}</h3>
                    {requests.map((request) => (
                        <Row
                            key={request.id}
                            title={request.username}
                            detail={<>{request.requested_house_name && <>{request.requested_house_name}<br /></>}{t('settings.pending_requests.waiting_since', { date: parseServerTimestamp(request.created_at) })}</>}
                        >
                            {canManage && (
                                <>
                                    <button type="button" className="btn-secondary btn-sm" onClick={() => answerRequest(request, 'reject')} disabled={Boolean(memberAction)}>{t('settings.house_info.reject')}</button>
                                    <button type="button" className="btn-primary btn-sm" onClick={() => answerRequest(request, 'approve')} disabled={Boolean(memberAction)}>{t('settings.house_info.approve')}</button>
                                </>
                            )}
                        </Row>
                    ))}
                </section>
            )}

            {activeHouseId && (
                <>
                    <section>
                        <h3>{t('settings.house_info.members_title', { count: members.length })}{houses.length > 1 && activeHouse && <span>{activeHouse.name}</span>}</h3>
                        {loadingMembers && members.length === 0 && <LoadingState compact title={t('settings.house_info.loading_members')} />}
                        {!loadingMembers && members.length === 0 && <p className="set-note">{t('settings.house_info.no_members')}</p>}
                        {members.map((member) => (
                            <Row
                                key={member.id}
                                lead={<span className="avatar" aria-hidden="true">{member.username?.[0]?.toUpperCase() || '?'}</span>}
                                title={<>{member.username}{member.id === user?.id && <> {t('settings.house_info.you')}</>}</>}
                                detail={member.joined_at && t('settings.house_info.joined_at', { date: parseServerTimestamp(member.joined_at) })}
                            >
                                {member.is_owner === 1 && <span className="tag">{t('settings.my_houses.owner')}</span>}
                                {canManage && member.id !== user?.id && member.is_owner !== 1 && (
                                    <>
                                        <button type="button" className="btn-secondary btn-sm" onClick={() => setTransferring(member)} disabled={Boolean(memberAction)}>{t('settings.house_info.transfer_owner')}</button>
                                        <button type="button" className="btn-secondary btn-sm is-danger" onClick={() => setKicking(member)} disabled={Boolean(memberAction)}>{t('settings.house_info.kick')}</button>
                                    </>
                                )}
                            </Row>
                        ))}
                    </section>

                    <section>
                        <h3>{t('settings.house_info.key_label')}</h3>
                        <p className="set-note">{t('settings.house_info.share_warning_body')}</p>
                        <div className="set-acts">
                            <button type="button" className="btn-secondary" onClick={() => open('reveal')} disabled={!houseKey}>{t('settings.house_info.show_securely')}</button>
                            <button type="button" className="btn-secondary" onClick={() => open('copy')} disabled={!houseKey}>{t('settings.house_info.copy')}</button>
                        </div>
                    </section>
                </>
            )}

            <FormDialog
                isOpen={dialog === 'join'}
                title={t('settings.modals.join_house.title')}
                error={error}
                submitLabel={busy ? t('settings.modals.join_house.joining') : t('settings.modals.join_house.submit')}
                busy={busy}
                submitDisabled={!joinKey.trim()}
                onClose={() => setDialog('')}
                onSubmit={joinHouse}
            >
                <Field label={t('settings.house_info.key_label')} hint={t('settings.modals.join_house.key_help')}>
                    <input autoFocus type="text" value={joinKey} onChange={(event) => setJoinKey(event.target.value)} className="input-field" placeholder={t('settings.modals.join_house.key_placeholder')} autoComplete="off" required />
                </Field>
                <Field label={t('settings.modals.join_house.name_label')}>
                    <input type="text" value={houseName} onChange={(event) => setHouseName(event.target.value)} className="input-field" placeholder={t('settings.modals.join_house.name_placeholder')} />
                </Field>
            </FormDialog>

            <FormDialog
                isOpen={dialog === 'create'}
                title={t('settings.modals.create_house.title')}
                error={error}
                submitLabel={busy ? t('settings.modals.create_house.creating') : t('settings.modals.create_house.submit')}
                busy={busy}
                onClose={() => setDialog('')}
                onSubmit={createHouse}
            >
                <Field label={t('settings.modals.create_house.name_label')} hint={t('settings.modals.create_house.name_help')}>
                    <input autoFocus type="text" value={houseName} onChange={(event) => setHouseName(event.target.value)} className="input-field" placeholder={t('settings.modals.create_house.name_placeholder')} />
                </Field>
                <p className="field-hint">{t('settings.modals.create_house.info').replace(/^[^\p{L}]+/u, '')}</p>
            </FormDialog>

            <ConfirmDialog
                isOpen={Boolean(leaving)}
                title={t('settings.my_houses.leave_title')}
                description={leaving ? t('settings.messages.house_leave_confirm', { name: leaving.name }) : ''}
                confirmLabel={busy ? t('settings.my_houses.leaving') : t('settings.my_houses.leave')}
                cancelLabel={t('common.cancel')}
                confirmButtonClassName="btn-danger"
                tone="danger"
                confirming={busy}
                onClose={() => !busy && setLeaving(null)}
                onConfirm={leaveHouse}
            >
                <p>{t('settings.my_houses.leave_warning')}</p>
            </ConfirmDialog>

            <ConfirmDialog
                isOpen={Boolean(kicking)}
                title={t('settings.house_info.kick_title')}
                description={kicking ? t('settings.messages.member_kick_confirm', { name: kicking.username }) : ''}
                confirmLabel={memberAction ? t('settings.house_info.kicking') : t('settings.house_info.kick')}
                cancelLabel={t('common.cancel')}
                confirmButtonClassName="btn-danger"
                tone="danger"
                confirming={Boolean(memberAction)}
                onClose={() => !memberAction && setKicking(null)}
                onConfirm={kickMember}
            >
                <p>{t('settings.house_info.kick_warning')}</p>
            </ConfirmDialog>

            <ConfirmDialog
                isOpen={Boolean(transferring)}
                title={t('settings.house_info.transfer_owner_title')}
                description={transferring ? t('settings.house_info.transfer_owner_confirm', { name: transferring.username }) : ''}
                confirmLabel={memberAction ? t('settings.house_info.transferring_owner') : t('settings.house_info.transfer_owner')}
                cancelLabel={t('common.cancel')}
                confirming={Boolean(memberAction)}
                onClose={() => !memberAction && setTransferring(null)}
                onConfirm={transferOwner}
            >
                <p>{t('settings.house_info.transfer_owner_warning')}</p>
            </ConfirmDialog>

            <ConfirmDialog
                isOpen={dialog === 'reveal'}
                title={t('settings.house_info.reveal_confirm_title')}
                description={t('settings.house_info.reveal_confirm_body')}
                confirmLabel={t('settings.house_info.show_securely')}
                cancelLabel={t('common.cancel')}
                confirmDisabled={!acknowledged}
                onClose={() => setDialog('')}
                onConfirm={() => setDialog('key')}
            >
                <CheckLine checked={acknowledged} onChange={setAcknowledged} title={t('settings.house_info.reveal_confirm_acknowledge')} />
            </ConfirmDialog>

            <ConfirmDialog
                isOpen={dialog === 'copy'}
                title={t('settings.house_info.copy_confirm_title')}
                description={t('settings.house_info.copy_confirm_tip')}
                confirmLabel={t('settings.house_info.copy')}
                cancelLabel={t('common.cancel')}
                confirmDisabled={!acknowledged}
                onClose={() => setDialog('')}
                onConfirm={copyKey}
            >
                <CheckLine checked={acknowledged} onChange={setAcknowledged} title={t('settings.house_info.copy_confirm_acknowledge')} />
            </ConfirmDialog>

            {dialog === 'key' && (
                <Suspense fallback={<ModalLoading />}>
                    <HouseKeyModal
                        houseKey={houseKey}
                        title={t('settings.house_info.modal_title')}
                        subtitle={t('settings.house_info.modal_subtitle')}
                        warning={t('settings.house_info.share_warning_body')}
                        confirmLabel={t('common.close')}
                        onCopied={notifyCopied}
                        onConfirm={() => setDialog('')}
                    />
                </Suspense>
            )}
        </>
    );
}
