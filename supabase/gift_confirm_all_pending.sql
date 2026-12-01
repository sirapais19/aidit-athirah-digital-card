-- ============================================================================
-- TERIMA SEMUA tempahan yang masih 'pending' sekali gus
-- Run in Supabase Dashboard > SQL Editor.
--
-- ⚠️  Guna HANYA bila semua bukti bayaran / resit dah disemak.
--     Arahan ni ubah SEMUA row pending -> confirmed, tiada undo automatik.
-- ============================================================================

-- 1) Semak dulu apa yang akan terlibat (jalankan dan baca hasilnya)
select
  r.id,
  g.title as gift,
  r.guest_name,
  r.amount,
  r.created_at
from public.gift_reservations as r
join public.gift_items as g on g.id = r.gift_item_id
where r.status = 'pending'
order by r.created_at asc;

-- 2) Terima semua (dalam transaction, jadi boleh rollback kalau tersilap)
begin;

update public.gift_reservations
set status = 'confirmed'
where status = 'pending';

-- Semak jumlah row yang terlibat. Kalau tak seperti yang dijangka:
--   rollback;
-- Kalau betul:
commit;

-- 3) Ringkasan akhir
select
  g.title,
  count(*) filter (where r.status = 'confirmed') as confirmed,
  count(*) filter (where r.status = 'pending')   as pending,
  coalesce(sum(r.amount) filter (where r.status = 'confirmed'), 0) as collected
from public.gift_items as g
left join public.gift_reservations as r on r.gift_item_id = g.id
group by g.id, g.title
order by g.title;

notify pgrst, 'reload schema';
