-- Amplía las piezas si el esquema base ya estaba aplicado.
alter table public.gifts drop constraint if exists gifts_archetype_check;
alter table public.gifts drop constraint if exists gifts_seal_check;

alter table public.gifts
  add column if not exists pattern text not null default 'liso',
  add column if not exists ribbon_style text not null default 'cruz',
  add column if not exists bow_style text not null default 'lazo',
  add column if not exists charm text not null default 'ninguno';

alter table public.gifts
  add constraint gifts_archetype_check
    check (archetype in ('atelier', 'hatbox', 'orb', 'cofre', 'bombonera', 'prisma')),
  add constraint gifts_seal_check
    check (seal in ('deseo', 'carino', 'gratitud', 'nostalgia', 'alegria', 'paz', 'promesa', 'hogar')),
  add constraint gifts_pattern_check
    check (pattern in ('liso', 'raya', 'motas', 'damasco', 'constelacion')),
  add constraint gifts_ribbon_style_check
    check (ribbon_style in ('cruz', 'banda', 'diagonal')),
  add constraint gifts_bow_style_check
    check (bow_style in ('lazo', 'roseton', 'nudo', 'sin')),
  add constraint gifts_charm_check
    check (charm in ('ninguno', 'estrella', 'campana', 'ramita'));

grant select (
  pattern, ribbon_style, bow_style, charm
) on public.gifts to anon, authenticated;

create or replace view public.public_gifts
with (security_invoker = false)
as
select
  g.id,
  g.tree_id,
  g.sender_user_id,
  g.sender_name,
  g.sender_avatar,
  g.sender_email_masked,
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
