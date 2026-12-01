-- ============================================================================
-- Sahkan tempahan hadiah (selepas bukti bayaran / resit diterima)
-- Run in Supabase Dashboard > SQL Editor. Selamat dijalankan berulang kali.
--
-- Aliran:
--   1. Tetamu hantar tempahan          -> status 'pending'  (UI: "Dalam proses")
--   2. Awak semak bukti di WhatsApp
--   3. Run arahan di bawah             -> status 'confirmed' (UI: "Fully funded")
--   4. (Optional) Tanda hadiah selesai -> gift_items.is_claimed = true
--                                         (UI: "Sudah ditempah")
--
-- Nota: Hanya row 'confirmed' dikira dalam collected_amount.
--       'pending' cuma mengunci hadiah supaya tetamu lain tak tempah serentak.
-- ============================================================================

-- 0) Senarai tempahan yang masih menunggu pengesahan
select
  r.id,
  g.title            as gift,
  r.guest_name,
  r.amount,
  r.gift_method,     -- 'cash' = sumbangan, 'self' = beli sendiri
  r.payment_method,
  r.created_at
from public.gift_reservations as r
join public.gift_items as g on g.id = r.gift_item_id
where r.status = 'pending'
order by r.created_at asc;

-- 1) TERIMA satu tempahan (ganti <reservation-id> dengan id dari senarai (0))
update public.gift_reservations
set status = 'confirmed'
where id = '<reservation-id>';

-- 2) TOLAK / batalkan tempahan (contoh: tiada bukti, atau tetamu tarik diri)
update public.gift_reservations
set status = 'cancelled'
where id = '<reservation-id>';

-- 3) Tanda hadiah dah selesai sepenuhnya (papar "Sudah ditempah")
--    Guna bila hadiah fizikal dah sampai / duit dah masuk penuh.
update public.gift_items
set is_claimed = true
where id = '<gift-item-id>';

-- 4) Semak ringkasan selepas update
select
  g.title,
  count(*) filter (where r.status = 'confirmed') as confirmed,
  count(*) filter (where r.status = 'pending')   as pending,
  count(*) filter (where r.status = 'cancelled') as cancelled,
  coalesce(sum(r.amount) filter (where r.status = 'confirmed'), 0) as collected
from public.gift_items as g
left join public.gift_reservations as r on r.gift_item_id = g.id
group by g.id, g.title
order by g.title;

notify pgrst, 'reload schema';
