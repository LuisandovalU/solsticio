import { useEffect } from 'react';
import { toast } from 'sonner';
import {
  isSupabaseConfigured,
  mapSupabaseUserToProfile,
  supabase,
} from '../lib/supabase';
import { useSolsticioStore } from '../store/useSolsticioStore';
import type {
  GiftItem,
  PendingGiftItem,
  TreeLightsMode,
  TreeOrnamentsStyle,
  TreeRecord,
  TreeTopperType,
  VipInviteRecord,
} from '../types/solsticio';
import { extractTreeSlugFromLocation, isTreeTimeLocked } from '../utils/moderationUtils';
import { soundEngine } from '../utils/soundEngine';

/**
 * Orchestrates:
 * 1. URL query parameter capture (`?tree=<slug>&vip=<token>`)
 * 2. Supabase Google OAuth session lifecycle
 * 3. Initial tree, `public_gifts` (server-side time-locked), owner spoiler-free `pending` queue & `vip_invites` load
 * 4. Supabase Realtime subscription (`INSERT` / `UPDATE` / `DELETE` on `public.gifts`) triggering live 3D Rapier sky drops
 */
export function useSupabaseSync() {
  const setAuthUser = useSolsticioStore((s) => s.setAuthUser);
  const setUrlVipToken = useSolsticioStore((s) => s.setUrlVipToken);
  const setIsLoadingTree = useSolsticioStore((s) => s.setIsLoadingTree);
  const setActiveTreeFromBackend = useSolsticioStore((s) => s.setActiveTreeFromBackend);
  const upsertRealtimeApprovedGift = useSolsticioStore(
    (s) => s.upsertRealtimeApprovedGift
  );
  const upsertRealtimePendingGift = useSolsticioStore((s) => s.upsertRealtimePendingGift);
  const removeRealtimeGift = useSolsticioStore((s) => s.removeRealtimeGift);
  const triggerPulse = useSolsticioStore((s) => s.triggerPulse);

  const authUser = useSolsticioStore((s) => s.authUser);
  const activeTreeId = useSolsticioStore((s) => s.activeTree.id);
  const activeTreeOwnerId = useSolsticioStore((s) => s.activeTree.ownerId);
  const activeTreeUnlockAt = useSolsticioStore((s) => s.activeTree.unlockAt);

  // 1. Capture `?vip=<token>` from URL (works in both Supabase & Local Demo Mode!)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const vip = params.get('vip')?.trim();
    if (vip) {
      setUrlVipToken(vip);
      toast('✦ Invitación VIP detectada', {
        description: 'Tu pase de un solo uso está listo para dejar un regalo.',
      });
    }
  }, [setUrlVipToken]);

  // 2. Supabase Auth Google OAuth Session Sync
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    supabase.auth.getSession().then(({ data: { session } }) => {
      setAuthUser(session?.user ? mapSupabaseUserToProfile(session.user) : null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthUser(session?.user ? mapSupabaseUserToProfile(session.user) : null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [setAuthUser]);

  // 3. Hydrate Tree by `?tree=<slug>` (or Owner's latest tree / first public tree) from Supabase
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    const client = supabase;

    let cancelled = false;

    async function loadTreeData() {
      setIsLoadingTree(true);
      try {
        const requestedSlug = extractTreeSlugFromLocation();

        let treeRow: Record<string, unknown> | null = null;
        const treeColumns =
          'id, slug, owner_id, owner_name, edition, atmosphere, glaze_color, topper, lights_mode, ornaments_style, unlock_at, privacy_mode, secret_question, require_approval, created_at';

        if (requestedSlug) {
          const { data } = await client
            .from('trees')
            .select(treeColumns)
            .eq('slug', requestedSlug)
            .maybeSingle();
          treeRow = data;
        }

        if (!treeRow && authUser && !authUser.isDemo) {
          const { data } = await client
            .from('trees')
            .select(treeColumns)
            .eq('owner_id', authUser.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          treeRow = data;
        }

        if (!treeRow) {
          const { data } = await client
            .from('trees')
            .select(treeColumns)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          treeRow = data;
        }

        if (!treeRow || cancelled) {
          setIsLoadingTree(false);
          return;
        }

        const treeRecord: TreeRecord = {
          id: String(treeRow.id),
          slug: String(treeRow.slug),
          ownerId: String(treeRow.owner_id),
          ownerName: String(treeRow.owner_name),
          edition: treeRow.edition as TreeRecord['edition'],
          atmosphere: treeRow.atmosphere as TreeRecord['atmosphere'],
          glazeColor: (treeRow.glaze_color as string | undefined) ?? undefined,
          topper: (treeRow.topper as TreeTopperType | undefined) ?? undefined,
          lightsMode: (treeRow.lights_mode as TreeLightsMode | undefined) ?? undefined,
          ornamentsStyle:
            (treeRow.ornaments_style as TreeOrnamentsStyle | undefined) ?? undefined,
          unlockAt: (treeRow.unlock_at as string | null) ?? null,
          privacyMode: treeRow.privacy_mode as TreeRecord['privacyMode'],
          secretQuestion: (treeRow.secret_question as string | null) ?? null,
          requireApproval: Boolean(treeRow.require_approval),
          createdAt: String(treeRow.created_at),
        };

        // Load public approved gifts through `public_gifts` view (enforces `message: null` before `unlock_at`)
        const { data: pubGifts } = await client
          .from('public_gifts')
          .select('*')
          .eq('tree_id', treeRecord.id)
          .order('created_at', { ascending: true });

        const mappedGifts: GiftItem[] = (pubGifts ?? []).map((row) => ({
          id: row.id,
          treeId: row.tree_id,
          senderUserId: row.sender_user_id,
          archetype: row.archetype,
          sender: row.sender_name,
          senderAvatar: row.sender_avatar,
          senderEmailMasked: row.sender_email_masked,
          message: row.message ?? null,
          isLocked: Boolean(row.is_locked),
          unlockAt: treeRecord.unlockAt,
          aiVerified: Boolean(row.ai_verified),
          status: 'approved',
          seal: row.seal,
          bodyColor: row.box_color,
          accentColor: row.ribbon_color,
          pattern: row.pattern,
          ribbonStyle: row.ribbon_style,
          bowStyle: row.bow_style,
          charm: row.charm,
          createdAt: row.created_at,
          spawnPosition: [row.spawn_x, 0.3, row.spawn_z],
          spawnRotation: [0, row.rotation_y ?? 0, 0],
          isFreshDrop: false,
        }));

        // If viewer is the Tree Owner, load spoiler-free pending gifts (no `message` column!) + VIP invites
        let pendingList: PendingGiftItem[] = [];
        let invitesList: VipInviteRecord[] = [];

        if (authUser && authUser.id === treeRecord.ownerId) {
          const { data: pendRows } = await client
            .from('gifts')
            .select(
              'id, tree_id, sender_user_id, sender_name, sender_avatar, sender_email_masked, box_color, ribbon_color, archetype, seal, pattern, ribbon_style, bow_style, charm, status, ai_verified, spawn_x, spawn_z, rotation_y, created_at'
            )
            .eq('tree_id', treeRecord.id)
            .eq('status', 'pending')
            .order('created_at', { ascending: false });

          pendingList = (pendRows ?? []).map((p) => ({
            id: p.id,
            treeId: p.tree_id,
            senderUserId: p.sender_user_id,
            senderName: p.sender_name,
            senderAvatar: p.sender_avatar,
            senderEmailMasked: p.sender_email_masked,
            archetype: p.archetype,
            seal: p.seal,
            bodyColor: p.box_color,
            accentColor: p.ribbon_color,
            pattern: p.pattern,
            ribbonStyle: p.ribbon_style,
            bowStyle: p.bow_style,
            charm: p.charm,
            aiVerified: Boolean(p.ai_verified),
            spawnX: p.spawn_x,
            spawnZ: p.spawn_z,
            rotationY: p.rotation_y ?? 0,
            createdAt: p.created_at,
          }));

          const { data: invRows } = await client
            .from('vip_invites')
            .select('*')
            .eq('tree_id', treeRecord.id)
            .order('created_at', { ascending: false });

          invitesList = (invRows ?? []).map((inv) => ({
            id: inv.id,
            treeId: inv.tree_id,
            token: inv.token,
            usedBy: inv.used_by,
            usedAt: inv.used_at,
            createdAt: inv.created_at,
          }));
        }

        if (!cancelled) {
          setActiveTreeFromBackend(treeRecord, mappedGifts, pendingList, invitesList);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingTree(false);
        }
      }
    }

    void loadTreeData();
    return () => {
      cancelled = true;
    };
  }, [authUser, setActiveTreeFromBackend, setIsLoadingTree]);

  // 4. SUPABASE REALTIME: Live 3D Rapier Sky Drop on `INSERT` / `UPDATE` -> `status = 'approved'`
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !activeTreeId) return;
    if (activeTreeId.startsWith('demo-tree')) return;

    const client = supabase;

    const channel = client
      .channel(`solsticio-tree-${activeTreeId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'gifts',
          filter: `tree_id=eq.${activeTreeId}`,
        },
        async (payload) => {
          if (payload.eventType === 'DELETE') {
            const oldId = (payload.old as { id?: string })?.id;
            if (oldId) {
              removeRealtimeGift(oldId);
            }
            return;
          }

          const row = payload.new as Record<string, unknown>;
          if (!row?.id) return;

          // Case A: Gift became `approved` (either direct INSERT or owner UPDATE from `pending` -> `approved`)
          if (row.status === 'approved') {
            // Query `public_gifts` so `message` is fetched if unlocked, or strictly null if `now() < unlock_at`
            const { data: pubGift } = await client
              .from('public_gifts')
              .select('*')
              .eq('id', String(row.id))
              .maybeSingle();

            const locked = pubGift
              ? Boolean(pubGift.is_locked)
              : isTreeTimeLocked(activeTreeUnlockAt);

            const liveGift: GiftItem = {
              id: String(row.id),
              treeId: String(row.tree_id),
              senderUserId: String(row.sender_user_id ?? ''),
              archetype: (row.archetype as GiftItem['archetype']) ?? 'atelier',
              sender: String(row.sender_name ?? 'Amigo'),
              senderAvatar: (row.sender_avatar as string | null) ?? null,
              senderEmailMasked: (row.sender_email_masked as string | null) ?? null,
              message: pubGift?.message ?? null,
              isLocked: locked,
              unlockAt: activeTreeUnlockAt,
              aiVerified: Boolean(row.ai_verified),
              status: 'approved',
              seal: (row.seal as GiftItem['seal']) ?? 'deseo',
              bodyColor: String(row.box_color ?? '#efeae0'),
              accentColor: String(row.ribbon_color ?? '#d8b777'),
              pattern: row.pattern as GiftItem['pattern'],
              ribbonStyle: row.ribbon_style as GiftItem['ribbonStyle'],
              bowStyle: row.bow_style as GiftItem['bowStyle'],
              charm: row.charm as GiftItem['charm'],
              createdAt: String(row.created_at ?? new Date().toISOString()),
              spawnPosition: [
                Number(row.spawn_x ?? 1.35),
                5.6,
                Number(row.spawn_z ?? 0.95),
              ],
              spawnRotation: [0.18, Number(row.rotation_y ?? 0), -0.14],
              isFreshDrop: true,
            };

            const insertedNew = upsertRealtimeApprovedGift(liveGift);
            if (insertedNew) {
              triggerPulse();
              void soundEngine.playGiftDropRelease();
              toast(`✦ Nuevo regalo de ${liveGift.sender}`, {
                description: 'Acaba de caer sobre el pedestal de terrazo.',
              });
            }
            return;
          }

          // Case B: New `pending` gift arrived for the Tree Owner's Spoiler-Free Inbox
          if (
            row.status === 'pending' &&
            authUser &&
            authUser.id === activeTreeOwnerId
          ) {
            const pendingItem: PendingGiftItem = {
              id: String(row.id),
              treeId: String(row.tree_id),
              senderUserId: String(row.sender_user_id ?? ''),
              senderName: String(row.sender_name ?? 'Amigo'),
              senderAvatar: (row.sender_avatar as string | null) ?? null,
              senderEmailMasked: (row.sender_email_masked as string | null) ?? null,
              archetype: (row.archetype as PendingGiftItem['archetype']) ?? 'atelier',
              seal: (row.seal as PendingGiftItem['seal']) ?? 'deseo',
              bodyColor: String(row.box_color ?? '#efeae0'),
              accentColor: String(row.ribbon_color ?? '#d8b777'),
              pattern: row.pattern as PendingGiftItem['pattern'],
              ribbonStyle: row.ribbon_style as PendingGiftItem['ribbonStyle'],
              bowStyle: row.bow_style as PendingGiftItem['bowStyle'],
              charm: row.charm as PendingGiftItem['charm'],
              aiVerified: Boolean(row.ai_verified),
              spawnX: Number(row.spawn_x ?? 1.35),
              spawnZ: Number(row.spawn_z ?? 0.95),
              rotationY: Number(row.rotation_y ?? 0),
              createdAt: String(row.created_at ?? new Date().toISOString()),
            };

            const added = upsertRealtimePendingGift(pendingItem);
            if (added) {
              toast(`Solicitud de regalo de ${pendingItem.senderName}`, {
                description: 'Verificado por IA · Revisa tu bandeja sin spoilers.',
              });
            }
          }

          // Case C: Gift rejected
          if (row.status === 'rejected') {
            removeRealtimeGift(String(row.id));
          }
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [
    activeTreeId,
    activeTreeOwnerId,
    activeTreeUnlockAt,
    authUser,
    removeRealtimeGift,
    triggerPulse,
    upsertRealtimeApprovedGift,
    upsertRealtimePendingGift,
  ]);
}
