-- ============================================================================
-- SOLSTICIO — ESQUEMA MULTI-USUARIO EN VIVO, CÁPSULA DE TIEMPO Y ESCUDO ANTI-TROLLS
-- Ejecutar completo en el SQL Editor de Supabase
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. TABLA: trees (Árboles escultóricos de cada anfitrión)
create table if not exists public.trees (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,48}$'),
  owner_id uuid not null references auth.users(id) on delete cascade,
  owner_name text not null check (char_length(owner_name) between 1 and 80),
  edition text not null default 'ceramic' check (edition in ('ceramic', 'crystal', 'obsidian')),
  atmosphere text not null default 'solsticio' check (atmosphere in ('marfil', 'ocaso', 'solsticio')),
  glaze_color text not null default '#1b362b' check (glaze_color ~ '^#[0-9a-fA-F]{6}$'),
  topper text not null default 'estrella' check (topper in ('estrella', 'luna', 'rombo', 'corazon', 'flor')),
  lights_mode text not null default 'navidenas' check (lights_mode in ('navidenas', 'calidas', 'apagadas')),
  ornaments_style text not null default 'cristal' check (ornaments_style in ('cristal', 'antiguas', 'ceramica', 'sin')),
  unlock_at timestamptz null,
  privacy_mode text not null default 'google_only' check (privacy_mode in ('google_only', 'secret_question', 'vip_invite')),
  secret_question text null check (secret_question is null or char_length(secret_question) <= 160),
  secret_answer_hash text null,
  require_approval boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_trees_slug on public.trees(slug);
create index if not exists idx_trees_owner_id on public.trees(owner_id);

-- Migración idempotente por si `public.trees` ya existía antes de agregar personalización visual:
alter table public.trees add column if not exists glaze_color text not null default '#1b362b';
alter table public.trees add column if not exists topper text not null default 'estrella';
alter table public.trees add column if not exists lights_mode text not null default 'navidenas';
alter table public.trees add column if not exists ornaments_style text not null default 'cristal';

-- 2. TABLA: gifts (Regalos verificados por Edge Function + IA)
create table if not exists public.gifts (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references public.trees(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id) on delete cascade,
  sender_name text not null check (char_length(sender_name) between 1 and 80),
  sender_avatar text null,
  sender_email_masked text null,
  message text not null check (char_length(message) between 1 and 220),
  box_color text not null check (box_color ~ '^#[0-9a-fA-F]{6}$'),
  ribbon_color text not null check (ribbon_color ~ '^#[0-9a-fA-F]{6}$'),
  archetype text not null check (archetype in ('atelier', 'hatbox', 'orb', 'cofre', 'bombonera', 'prisma')),
  seal text not null check (seal in ('deseo', 'carino', 'gratitud', 'nostalgia', 'alegria', 'paz', 'promesa', 'hogar')),
  pattern text not null default 'liso' check (pattern in ('liso', 'raya', 'motas', 'damasco', 'constelacion')),
  ribbon_style text not null default 'cruz' check (ribbon_style in ('cruz', 'banda', 'diagonal')),
  bow_style text not null default 'lazo' check (bow_style in ('lazo', 'roseton', 'nudo', 'sin')),
  charm text not null default 'ninguno' check (charm in ('ninguno', 'estrella', 'campana', 'ramita')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  ai_verified boolean not null default false,
  is_anonymous boolean not null default false,
  spawn_x double precision not null default 1.32,
  spawn_z double precision not null default 0.94,
  rotation_y double precision not null default 0.0,
  created_at timestamptz not null default now()
);

create index if not exists idx_gifts_tree_status on public.gifts(tree_id, status);
create index if not exists idx_gifts_tree_sender on public.gifts(tree_id, sender_user_id);

-- Migración idempotente si `public.gifts` ya existía sin anonimato opt-in:
alter table public.gifts add column if not exists is_anonymous boolean not null default false;

-- 3. TABLA: vip_invites (Enlaces de un solo uso para WhatsApp)
create table if not exists public.vip_invites (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references public.trees(id) on delete cascade,
  token text not null unique,
  used_by uuid null references auth.users(id) on delete set null,
  used_at timestamptz null,
  created_at timestamptz not null default now()
);

create index if not exists idx_vip_invites_token on public.vip_invites(token);
create index if not exists idx_vip_invites_tree on public.vip_invites(tree_id);

-- ============================================================================
-- SEGURIDAD RLS ESTRICTA + PROTECCIÓN DE COLUMNAS (CERO SPOILERS / CERO BYPASS)
-- ============================================================================

alter table public.trees enable row level security;
alter table public.gifts enable row level security;
alter table public.vip_invites enable row level security;

-- A. Permisos en TREES: proteger `secret_answer_hash` de lectura pública en red
revoke all on public.trees from anon, authenticated;
grant select (
  id, slug, owner_id, owner_name, edition, atmosphere,
  glaze_color, topper, lights_mode, ornaments_style,
  unlock_at, privacy_mode, secret_question, require_approval, created_at
) on public.trees to anon, authenticated;
grant insert (
  slug, owner_id, owner_name, edition, atmosphere,
  glaze_color, topper, lights_mode, ornaments_style,
  unlock_at, privacy_mode, secret_question, secret_answer_hash, require_approval
) on public.trees to authenticated;
grant update (
  slug, owner_name, edition, atmosphere,
  glaze_color, topper, lights_mode, ornaments_style,
  unlock_at, privacy_mode, secret_question, secret_answer_hash, require_approval
) on public.trees to authenticated;
grant delete on public.trees to authenticated;

drop policy if exists "trees_public_read" on public.trees;
create policy "trees_public_read"
  on public.trees for select
  to anon, authenticated
  using (true);

drop policy if exists "trees_owner_insert" on public.trees;
create policy "trees_owner_insert"
  on public.trees for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "trees_owner_update" on public.trees;
create policy "trees_owner_update"
  on public.trees for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "trees_owner_delete" on public.trees;
create policy "trees_owner_delete"
  on public.trees for delete
  to authenticated
  using (auth.uid() = owner_id);

-- B. Permisos en GIFTS:
--    1. PROHIBIDO INSERT directo desde cliente (solo service_role vía Edge Function `submit-gift`).
--    2. PROHIBIDO SELECT directo de la columna `message` en la tabla base (ni por REST ni por Realtime WAL)
--       para blindar cartas selladas antes de `unlock_at` y evitar spoilers en la bandeja del dueño.
revoke all on public.gifts from anon, authenticated;
grant select (
  id, tree_id, sender_user_id, sender_name, sender_avatar, sender_email_masked, is_anonymous,
  box_color, ribbon_color, archetype, seal, pattern, ribbon_style, bow_style, charm, status, ai_verified,
  spawn_x, spawn_z, rotation_y, created_at
) on public.gifts to anon, authenticated;
grant update (status) on public.gifts to authenticated;
grant delete on public.gifts to authenticated;

-- Público solo ve filas aprobadas; el dueño del árbol también ve las pendientes para su bandeja Realtime sin spoiler
drop policy if exists "gifts_public_or_owner_select" on public.gifts;
create policy "gifts_public_or_owner_select"
  on public.gifts for select
  to anon, authenticated
  using (
    status = 'approved'
    or exists (
      select 1 from public.trees t
      where t.id = gifts.tree_id and t.owner_id = auth.uid()
    )
  );

-- Solo el dueño del árbol puede aprobar/rechazar regalos de su árbol
drop policy if exists "gifts_owner_moderate" on public.gifts;
create policy "gifts_owner_moderate"
  on public.gifts for update
  to authenticated
  using (
    exists (
      select 1 from public.trees t
      where t.id = gifts.tree_id and t.owner_id = auth.uid()
    )
  )
  with check (
    status in ('pending', 'approved', 'rejected')
    and exists (
      select 1 from public.trees t
      where t.id = gifts.tree_id and t.owner_id = auth.uid()
    )
  );

-- Solo el dueño del árbol puede eliminar regalos colocados en su árbol en 1 clic
drop policy if exists "gifts_owner_delete" on public.gifts;
create policy "gifts_owner_delete"
  on public.gifts for delete
  to authenticated
  using (
    exists (
      select 1 from public.trees t
      where t.id = gifts.tree_id and t.owner_id = auth.uid()
    )
  );

-- C. Permisos en VIP_INVITES: solo el dueño gestiona sus tokens; el consumo lo ejecuta `submit-gift`
revoke all on public.vip_invites from anon, authenticated;
grant select, insert, delete on public.vip_invites to authenticated;

drop policy if exists "vip_invites_owner_select" on public.vip_invites;
create policy "vip_invites_owner_select"
  on public.vip_invites for select
  to authenticated
  using (
    exists (
      select 1 from public.trees t
      where t.id = vip_invites.tree_id and t.owner_id = auth.uid()
    )
  );

drop policy if exists "vip_invites_owner_insert" on public.vip_invites;
create policy "vip_invites_owner_insert"
  on public.vip_invites for insert
  to authenticated
  with check (
    used_by is null
    and used_at is null
    and exists (
      select 1 from public.trees t
      where t.id = vip_invites.tree_id and t.owner_id = auth.uid()
    )
  );

drop policy if exists "vip_invites_owner_delete" on public.vip_invites;
create policy "vip_invites_owner_delete"
  on public.vip_invites for delete
  to authenticated
  using (
    exists (
      select 1 from public.trees t
      where t.id = vip_invites.tree_id and t.owner_id = auth.uid()
    )
  );

-- ============================================================================
-- VISTA PÚBLICA `public_gifts` (CÁPSULA DE TIEMPO SERVER-SIDE)
-- - Solo expone regalos con `status = 'approved'`
-- - Si `now() < tree.unlock_at`, devuelve `message = NULL` (imposible espiar por red)
-- ============================================================================

create or replace view public.public_gifts
with (security_invoker = false)
as
select
  g.id,
  g.tree_id,
  g.sender_user_id,
  case when g.is_anonymous then 'Regalo sorpresa' else g.sender_name end as sender_name,
  case when g.is_anonymous then null else g.sender_avatar end as sender_avatar,
  case when g.is_anonymous then null else g.sender_email_masked end as sender_email_masked,
  g.is_anonymous,
  case
    when t.unlock_at is null or now() >= t.unlock_at then g.message
    else null
  end as message,
  (t.unlock_at is not null and now() < t.unlock_at) as is_locked,
  t.unlock_at,
  g.box_color,
  g.ribbon_color,
  g.archetype,
  g.seal,
  g.pattern,
  g.ribbon_style,
  g.bow_style,
  g.charm,
  g.status,
  g.ai_verified,
  g.spawn_x,
  g.spawn_z,
  g.rotation_y,
  g.created_at
from public.gifts g
join public.trees t on t.id = g.tree_id
where g.status = 'approved';

grant select on public.public_gifts to anon, authenticated;

-- ============================================================================
-- SUPABASE REALTIME: activar eventos en vivo sobre `public.gifts`
-- (Al estar revocado SELECT(message) en `public.gifts`, Realtime emite coordenadas 3D
-- y cambios de status `approved` al instante sin filtrar nunca el texto sellado)
-- ============================================================================

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'gifts'
  ) then
    alter publication supabase_realtime add table public.gifts;
  end if;
end $$;
