-- ============================================================================
-- Paparkan semula SEMUA ucapan tetamu di web.
--
-- Kenapa ucapan "hilang" di web: app hanya ambil baris dengan
-- is_visible = true. Table Editor Supabase tunjuk SEMUA baris (termasuk
-- is_visible = false), sebab tu nampak 7 di database tapi 3 di web.
--
-- Jalankan fail ini dalam Supabase > SQL Editor untuk buka semula semua.
-- ============================================================================

-- 1. Lihat siapa yang tersembunyi (pilihan, untuk semak dulu).
select id, name, is_visible, is_approved, created_at
from public.wishes
where is_visible = false
order by created_at desc;

-- 2. Paparkan semula semua.
update public.wishes
set is_visible = true,
    is_approved = true
where is_visible = false;

-- 3. Pastikan tetamu baru boleh hantar ucapan yang terus kelihatan.
drop policy if exists "Guests can leave a wish" on public.wishes;
create policy "Guests can leave a wish"
  on public.wishes
  for insert
  to anon, authenticated
  with check (true);

notify pgrst, 'reload schema';
