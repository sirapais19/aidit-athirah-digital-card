# Part A — Deploy & migration

Checklist untuk siapkan sistem sebelum majlis.

> Status mesin ini: `wrangler` dan `vercel` **belum login**, dan `.env` masih
> `VITE_PHOTO_API_URL=http://127.0.0.1:8788` (local dev). Produksi mesti guna URL
> Cloudflare photo API.

## 1. Cloudflare photo API

### Jika projek Pages sudah ada
1. Buka Cloudflare Dashboard → **Workers & Pages** → pilih projek.
2. Catat URL: `https://<project>.pages.dev`.
3. Pastikan **Settings → Bindings**:
   - D1 `DB` → `wedding-photos`
   - R2 `PHOTOS` → `guest-photos`
4. Deploy semula functions selepas update code:
   ```bash
   npx wrangler login
   npm run build
   npx wrangler pages deploy dist --project-name <project-name>
   ```

### Jika belum ada
```bash
npx wrangler login
npx wrangler d1 create wedding-photos
npx wrangler r2 bucket create guest-photos
```
- Copy `database_id` dari output D1 dan masukkan ke `wrangler.toml` (ganti placeholder).
- Run schema remote:
```bash
npx wrangler d1 execute wedding-photos --remote --file=cloudflare/schema.sql
```
- Deploy:
```bash
npm run build
npx wrangler pages deploy dist --project-name aidit-athirah-digital-card
```
- Di Pages → **Settings → Bindings**, tambah:
  - D1 `DB` → `wedding-photos`
  - R2 `PHOTOS` → `guest-photos`
- Di Pages → **Settings → Environment variables**, tambah:
  - `PHOTO_ADMIN_TOKEN` — token untuk tab **Foto** di `/admin`
  - `WHATSAPP_PHONE` + `CALLMEBOT_API_KEY` **atau** `WHATSAPP_WEBHOOK_URL` — notifikasi
  - `NOTIFY_SECRET` — header untuk Supabase webhook

### Jika database D1 sudah ada (jangan run schema penuh)
```bash
npx wrangler d1 execute wedding-photos --remote --file=cloudflare/guest_photo_visibility.sql
npx wrangler d1 execute wedding-photos --remote --file=cloudflare/guest_photo_likes.sql
npx wrangler d1 execute wedding-photos --remote --file=cloudflare/guest_photo_rate_limit.sql
```
- `guest_photo_visibility.sql` hanya perlu sekali. Kalau kolum dah ada, ia akan error — skip.
- Test API:
```
https://<project>.pages.dev/api/photos
```
Patut pulang JSON `{"photos":[...]}` dan ada header CORS.

## 2. Vercel (frontend)

Vercel → Project → **Settings → Environment Variables** (Production):

```
VITE_SUPABASE_URL       = https://xxx.supabase.co
VITE_SUPABASE_ANON_KEY  = sb_publishable_xxx
VITE_PHOTO_API_URL      = https://<project>.pages.dev
```

- Jangan letak `/api` atau `/` di hujung URL photo API.
- `VITE_*` dibaca masa build. Lepas tukar env, **redeploy**.
- Jangan guna `http://127.0.0.1:8788` untuk production.

## 3. Supabase SQL (ikut urutan)

Buka Supabase → SQL Editor. Run satu-satu:

1. `supabase/wishes.sql` — kalau belum
2. `supabase/gift_registry.sql` — kalau belum
3. `supabase/rsvp_entries_access.sql` — policy insert untuk check-in / Kemaskini RSVP
4. `supabase/rsvp_entries_wish_guard.sql` — trigger: ucapan wajib untuk RSVP
5. `supabase/update_rsvp_entry.sql`
6. `supabase/rsvp_wish_link.sql` — link wish + transaksi create/update RSVP
7. `supabase/rate_limits.sql` — rate limit wish/RSVP
8. `supabase/rsvp_lookup.sql` — cari RSVP sedia ada merentas peranti
9. `supabase/invitation_opens.sql`
10. `supabase/journey_interactions.sql` — re-run untuk trigger rate limit
11. `supabase/reports.sql` — re-run (tambah donation views + gift_title)
12. `supabase/admin_access.sql` — selepas reports
13. `supabase/gift_tracking.sql`
14. `supabase/privacy_hardening.sql` — asingkan data tetamu (donation/gift) daripada akses awam

Semak:

```sql
select table_name from information_schema.views
where table_schema = 'public'
  and table_name in ('rsvp_report','rsvp_summary','wish_report','gift_report',
                     'donation_report','donation_summary','journey_comment_report');
```

Patut dapat 7 baris.

```sql
select proname from pg_proc
where proname in ('update_rsvp_entry','toggle_journey_like',
                  'journey_comment_rate_limit','get_gift_status')
order by 1;
```

Patut dapat 4 baris.

```sql
select column_name from information_schema.columns
where table_schema='public' and table_name='gift_reservations'
  and column_name='tracking_code';
```

Patut dapat 1 baris.

## 4. Admin account

1. Supabase → **Authentication → Users → Add user**
   - email + password
   - tick **Auto Confirm User**
2. Supabase → **Authentication → Providers → Email**
   - **Disable public sign-ups**
3. Buka `https://<frontend>/admin` dan login.

## 5. QR atas meja

- Buka **domain production**, bukan localhost.
- Pergi ke card **Foto** → QR.
- Tekan **Simpan QR** dan cetak.
- QR encode `https://<frontend>/photos`.
- Scan dari phone sebenar untuk test.

## 6. Test akhir

- [ ] `https://<photo-api>/api/photos` keluar JSON
- [ ] `/photos` tunjuk **Galeri kenangan**
- [ ] Upload gambar berjaya
- [ ] Gambar muncul dalam galeri
- [ ] Tekan ❤ like, jumlah naik
- [ ] Refresh, like kekal
- [ ] `/admin` login, tab RSVP/Hadiah/Token Kasih keluar
- [ ] QR dari domain production boleh scan
- [ ] Test iPhone + Android + browser WhatsApp

## 7. Local testing (pilihan)

```bash
# terminal 1
npm run photos:dev

# terminal 2
npm run dev
```

`.env` local kekal:
```
VITE_PHOTO_API_URL=http://127.0.0.1:8788
```

## Common errors

| Error | Punca | Fix |
|---|---|---|
| `Galeri belum tersedia` | `VITE_PHOTO_API_URL` localhost / API down | Set URL Pages, deploy API |
| CORS error | API lama belum deploy CORS | Deploy semula `functions/api/photos` |
| `no such table: guest_photo_likes` | Migration belum run | Run `cloudflare/guest_photo_likes.sql` |
| `no such column: is_visible` | Migration belum run | Run `cloudflare/guest_photo_visibility.sql` |
| Admin “laporan belum tersedia” | `reports.sql` / `admin_access.sql` belum run | Run kedua-duanya, reports dulu |
| `get_gift_status` tiada | `gift_tracking.sql` belum run | Run |
| `journey_comment_rate_limit` tiada | `journey_interactions.sql` lama | Re-run |
| QR encode localhost | QR dicetak dari localhost | Cetak semula dari domain production |
| `database_id` placeholder | `wrangler.toml` belum update | Masukkan ID D1 sebenar |
