# Aidit & Athirah Digital Card

Wedding invitation (Vite + React) with RSVP, wishes, gift, memory journey, and guest photo sharing.

## Guest photo sharing

The invitation website remains hosted on Vercel. RSVP, wishes, and gifts remain on Supabase. Guest photo uploads use Cloudflare Pages Functions with a private R2 bucket (`PHOTOS`) and D1 database (`DB`).

### Cloudflare setup

1. Create an R2 bucket named `guest-photos` and a D1 database named `wedding-photos`.
2. In the D1 console, create the `guest_photos` table using:

   ```sql
   CREATE TABLE IF NOT EXISTS guest_photos (
     id TEXT PRIMARY KEY,
     guest_name TEXT,
     message TEXT,
     image_key TEXT NOT NULL,
     created_at TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE INDEX IF NOT EXISTS guest_photos_created_at_idx
     ON guest_photos (created_at DESC);
   ```

3. The Cloudflare Pages project is connected to this GitHub repository. Add bindings in **Workers & Pages → aidit-athirah-digital-card → Settings → Bindings**:
   - R2 bucket binding: variable name `PHOTOS`, bucket `guest-photos`.
   - D1 database binding: variable name `DB`, database `wedding-photos`.
4. Redeploy the Pages project after adding bindings. Functions in `functions/api` provide the photo API. The bucket stays private; the Function streams gallery images from R2.
5. In the Vercel project settings, add `VITE_PHOTO_API_URL=https://aidit-athirah-digital-card.pages.dev` for Production (and Preview if needed), then redeploy Vercel.

The **Photos** QR opens `/photos` on the current site origin, so printed QR codes continue to point at Vercel. The photo page sends gallery and upload requests to the Cloudflare Pages Function API. Do not put Cloudflare API credentials in Vite environment variables.

The `/photos` page starts with a guest hub (**Ambil Foto, Templat, Dari Galeri, Photobooth, Photo Strip, Tulis Ucapan, Token Kasih**). The existing vintage camera, filters, 10 frame templates, upload flow, likes, lightbox and download are unchanged. Phase 2 adds:
- **Photobooth** — Strip 3, Card 4, and a 4-pose challenge with a 3-2-1 countdown.
- **Photo Strip** — pick 4–7 photos from the booth or phone, choose a layout (Strip 3, Strip 4, Card 4, Polaroid, Film, Grid), preview, then post or save/share one composed image.
- **Buku Ucapan** — read and write wishes from the same `wishes` table as the invitation.
- **Gallery limit** — `/api/photos` accepts `limit` (1–300, default 80). `/photos` requests 300; the invitation preview requests 12.

Photo records are immediately visible in the gallery. To remove a photo, delete its D1 row and the matching R2 object.

### Local photo API (wrangler)

Guest photos need the Pages Function API. You can run it locally with wrangler; D1 and R2 are emulated locally, so no Cloudflare account is needed:

1. `npm run photos:db:init` — creates the `guest_photos` table in the local D1 database.
2. `npm run photos:dev` — starts the API on `http://127.0.0.1:8788` with the local `PHOTOS` (R2) and `DB` (D1) bindings.
3. In `.env`, set `VITE_PHOTO_API_URL=http://127.0.0.1:8788`, then restart `npm run dev` (the app normally runs on port 8080; if 8080 is busy, Vite may pick another local port).
4. If `dist/` does not exist yet, run `npm run build` once before `npm run photos:dev`.

If upload shows **“Rangkaian bermasalah. Pastikan API foto sedang berjalan.”**, check:
- `npm run photos:dev` is still running on port 8788.
- `.env` points to `http://127.0.0.1:8788` and you restarted `npm run dev` after changing it.
- The API accepts any `localhost`/`127.0.0.1` port in local dev, and the Vercel/Pages origins in production.
- Use Wrangler **4.170.0+**. Older 4.166.0 can crash `workerd` after an upload on Windows, which leaves the local API hanging.

Local data lives in `.wrangler/state` (gitignored). Delete that folder and re-run step 1 to reset the gallery. The bindings are declared in `wrangler.toml`; production bindings are still managed in the Cloudflare dashboard.

## WhatsApp notifications (optional)

Cloudflare Pages Function [`functions/api/notify/whatsapp.ts`](functions/api/notify/whatsapp.ts) sends a WhatsApp message when a new RSVP, wish or photo arrives.

### Cloudflare environment variables

Set these in **Cloudflare Pages → Settings → Environment variables**:

- `WHATSAPP_PHONE` — couple's number with country code, e.g. `60123456789`
- `CALLMEBOT_API_KEY` — API key from [CallMeBot](https://www.callmebot.com/blog/free-api-whatsapp-messages/)
- `NOTIFY_SECRET` — long random string used by the Supabase webhook
- **or** `WHATSAPP_WEBHOOK_URL` — a generic JSON webhook (Zapier/Make/your own provider). It receives `{ text, event, name, message, attendance, pax }`.

If neither provider is configured, the endpoint returns `{ ok: true, skipped: true }` and the app continues normally.

### Supabase Database Webhooks

Create these in **Supabase → Database → Webhooks**:

1. Table `rsvp_entries`, event **INSERT**
   - URL: `https://<your-pages-domain>/api/notify/whatsapp?event=rsvp`
   - Header: `Authorization: Bearer <NOTIFY_SECRET>`
2. Table `wishes`, event **INSERT**
   - URL: `https://<your-pages-domain>/api/notify/whatsapp?event=wish`
   - Header: `Authorization: Bearer <NOTIFY_SECRET>`
3. Table `gift_reservations`, event **INSERT**
   - URL: `https://<your-pages-domain>/api/notify/whatsapp?event=gift`
   - Header: `Authorization: Bearer <NOTIFY_SECRET>`
4. Table `donation_confirmations`, event **INSERT**
   - URL: `https://<your-pages-domain>/api/notify/whatsapp?event=donation`
   - Header: `Authorization: Bearer <NOTIFY_SECRET>`

Photo uploads call the notifier directly from the Pages Function, so no webhook is needed for photos. Gift and Token Kasih messages include the amount, payment method (if any) and guest message.

Run [`supabase/rsvp_wish_link.sql`](supabase/rsvp_wish_link.sql) first. It adds `wishes.source`; RSVP wishes are stored as `source='rsvp'` and the wish webhook skips them, so the couple gets one combined RSVP message instead of a duplicate wish message.

CallMeBot is a free third-party service; check its current setup instructions and privacy policy. Use `WHATSAPP_WEBHOOK_URL` if you prefer another provider.

## Admin photo moderation

Set `PHOTO_ADMIN_TOKEN` in **Cloudflare Pages → Settings → Environment variables** (any long random string).

Then open `/admin` → **Foto** tab → enter the token. From there the couple can:

- hide/show a guest photo (`is_visible`)
- delete a photo from D1 and R2

The token is only stored in `sessionStorage`; it is never included in the Vite bundle.

## Gift registry

1. Run [`supabase/gift_registry.sql`](supabase/gift_registry.sql) in the Supabase SQL Editor.
   This is safe to run with the existing `gift_items` table, creates `gift_reservations`, exposes the `get_gift_registry()` RPC, and seeds 7 starter gifts.
2. Add or edit gifts in **Table Editor → `gift_items`**:
   - `title`, `description`, `category`
   - `icon` — `coffee`, `plate`, `blender`, `bed`, `luggage`, `camera`, `sparkles`, or `gift`
   - `target_amount`, `gift_mode` (`group`, `reserve`, or `cash`)
   - `image_url` — optional product photo (any public image URL)
   - `product_url` — optional link, e.g. the Shopee listing (shown as “Lihat produk”)
   - `quantity`, `sort_order`, `is_active`
3. Guests reserve gifts from the **Gift** card. They choose **Sumbangan Ikhlas** (money via TnG/QR) or **Kirim Hadiah Sendiri** (buy the item and ask for the address over WhatsApp). New reservations are saved as `pending` in `gift_reservations` with `gift_method` (`cash` or `self`).
   - Run [`supabase/gift_reservation_methods.sql`](supabase/gift_reservation_methods.sql) once on existing projects to add the `gift_method` column.
   - Run [`supabase/gift_confirmation_flow.sql`](supabase/gift_confirmation_flow.sql) so guests can only submit `pending` rows.
   - Run [`supabase/gift_pending_count.sql`](supabase/gift_pending_count.sql) so the registry exposes `pending_count`. While a gift has a pending reservation it is locked (**Dalam proses**) and other guests cannot book it.
4. After the bride/groom receive the WhatsApp proof, confirm the reservation in **Table Editor → `gift_reservations`** (set `status` to `confirmed`) or run:
   ```sql
   update public.gift_reservations set status = 'confirmed' where id = '<reservation-id>';
   ```
   Only confirmed rows count toward `collected`. Once a gift is fully funded it shows **Fully funded** and moves into the **Sudah ditempah** filter automatically. If a reservation is rejected, set `status` to `cancelled` (or delete the row) so the gift becomes available again.
5. Gifts the couple already owns (no need for guests to buy): run [`supabase/gift_items_setup.sql`](supabase/gift_items_setup.sql) once, then tick `is_claimed` for those rows in **Table Editor → `gift_items`**. They stay in the list with a “Sudah ditempah” badge and guests can no longer reserve them. No fake reservation row is needed.

> The registry uses category icons as product visuals when `image_url` is empty. Add an image URL to a gift to show the real product photo.

### Existing Supabase project reports `PGRST205` for `gift_reservations`

Run `supabase/gift_registry.sql` in the SQL Editor for the same Supabase project configured by `VITE_SUPABASE_URL`. The app's current gift form writes to `gift_reservations`; `donation_confirmations` is a separate legacy table and does not replace it. The script creates the missing table and asks PostgREST to reload its schema cache. If the API still reports the table missing after the SQL succeeds, wait briefly and retry the request or reload the schema cache from Supabase dashboard settings.

## Guest wishes

1. Run [`supabase/wishes.sql`](supabase/wishes.sql) in the Supabase SQL Editor.
2. Wishes are submitted through the RSVP form and appear in the **From Our Guests** postcard section.
3. To hide a wish without deleting it:

```sql
update public.wishes set is_visible = false where id = '<wish-id>';
```

## Invitation opens (statistik buka kad)

1. Run [`supabase/invitation_opens.sql`](supabase/invitation_opens.sql) in the Supabase SQL Editor.
2. Each time a guest presses **Open**, the app inserts one row into `invitation_opens` with:
   - `visitor_id` — random ID stored in the guest's `localStorage` (for unique visitors)
   - `guest_name` — from the `?to=Nama` link, if present
   - `source`, `referrer`, `user_agent`, `created_at`
3. Guests can only insert. The public anon key cannot read, update or delete these rows.
4. To see the numbers, run this in **SQL Editor**:

```sql
select * from public.invitation_stats;
```

You get `total_opens`, `unique_visitors`, `named_guests`, `opens_today`, `visitors_today`,
`opens_last_7_days`, `first_open` and `last_open`.

Daily breakdown:

```sql
select date_trunc('day', created_at)::date as day,
       count(*) as opens,
       count(distinct visitor_id) as unique_visitors
from public.invitation_opens
group by 1
order by 1 desc;
```

Opens per named guest:

```sql
select coalesce(guest_name, 'Tanpa nama') as guest,
       count(*) as opens,
       max(created_at) as last_open
from public.invitation_opens
group by 1
order by 2 desc;
```

> Only presses of **Open** are counted. WhatsApp/Facebook link previews do not run
> JavaScript, so they are not counted as opens. An open from the same browser is counted again
> in `total_opens` but not in `unique_visitors` (same `visitor_id`).

## RSVP check-in gate (design 08)

- On first open, guests must complete a boarding-pass style check-in before entering the invitation.
- The check-in form writes to `rsvp_entries`. A wish is **mandatory** for a new RSVP and is saved to `wishes` first; if the wish fails, the RSVP is not created and the guest can retry. The `rsvp_entries_wish_guard` trigger also blocks empty wishes at the database level.
- The guest's answer is saved in the browser under `forever-pass-checkin-v1`, so the gate does not appear again on the same device.
- If the Supabase insert fails, the gate stays open, shows an error and lets the guest retry. It never shows a fake success.
- The dashboard updates the RSVP card and boarding ticket to **Checked-in** after a successful check-in.
- **Kemaskini RSVP** updates the same `rsvp_entries` row using the row id kept in the browser. If that row was deleted from the dashboard, the update re-creates it with the same id so the guest's edit is not lost. Run [`supabase/rsvp_entries_access.sql`](supabase/rsvp_entries_access.sql) and [`supabase/update_rsvp_entry.sql`](supabase/update_rsvp_entry.sql) once in the SQL Editor to enable this.
- **Bukan anda? Isi untuk tetamu lain** clears the local check-in and lets the next guest on the same phone RSVP. The previous guest's row stays in Supabase.
- Reopening on the same phone/browser skips the gate, so there is no duplicate RSVP. A different browser, another phone, or clearing site data will show the gate again.
- RSVP closes at **17 Disember 2026, 23:59 MYT**. After that the gate becomes read-only (guests can still view the invitation), new RSVPs and edits are blocked, and the dashboard RSVP card shows **Tempoh RSVP telah tamat**.

To test the gate again on your own browser, open DevTools Console and run:

```js
localStorage.removeItem("forever-pass-checkin-v1");
location.reload();
```

## Thank-you popups

Every guest action that writes data now ends with a confirmation:

- RSVP + wish → boarding-pass success screen, then **Masuk ke jemputan**
- Gift reservation → gift success modal with payment / WhatsApp instructions
- Token of Love (Salam Kaut) → shared `ThankYouPopup`
- Guest photo upload → shared `ThankYouPopup`
- Journey like / comment → shared `ThankYouPopup`

The shared component lives in `src/components/wedding/ThankYouPopup.tsx`.

## Journey likes & comments

1. Run [`supabase/journey_interactions.sql`](supabase/journey_interactions.sql) in the SQL Editor.
2. Each journey moment gets a heart button (one like per browser) and a comment button.
3. Guests can read visible comments and add their own. New comments are published immediately.
4. The couple can hide a comment without deleting it:

```sql
update public.journey_comments set is_visible = false where id = '<comment-id>';
```

5. Likes are toggled through `toggle_journey_like()`, so the public key never reads the likes table directly.
6. Counts come from `public.journey_stats`.

> If the SQL has not been run, the journey still opens, but the like/comment buttons show
> “Like & komen belum diaktifkan” instead of failing silently.

## Spam guard

- The browser enforces a short cooldown: **RSVP 20 seconds**, **journey comment 15 seconds**
  (`src/lib/cooldown.ts`, stored in `localStorage` under `wedding-action-cooldown-v1`).
- Journey comments also have a server-side trigger: one comment per visitor every 15 seconds.
  Re-run [`supabase/journey_interactions.sql`](supabase/journey_interactions.sql) to install it
  on an existing project.
- Client-side cooldown stops accidental double submits. It is not a full anti-bot solution;
  a CAPTCHA or Cloudflare Turnstile can be added later if needed.

## Guest photo moderation

1. New databases: [`cloudflare/schema.sql`](cloudflare/schema.sql) already includes
   `is_visible INTEGER NOT NULL DEFAULT 1`.
2. Existing databases: run [`cloudflare/guest_photo_visibility.sql`](cloudflare/guest_photo_visibility.sql)
   once against the D1 database.
3. The photo API only lists visible photos, and the image endpoint returns 404 for hidden ones.
4. Hide a photo without deleting it:

```bash
npx wrangler d1 execute wedding-photos --remote --command "UPDATE guest_photos SET is_visible = 0 WHERE id = '<photo-id>';"
```

To show it again, set `is_visible = 1`.

## Reports & export

1. Run [`supabase/reports.sql`](supabase/reports.sql) in the SQL Editor.
2. Open **Table Editor** and pick one of these views, then use **Export CSV**:
   - `rsvp_report` — senarai penuh RSVP
   - `rsvp_summary` — jumlah hadir / mungkin / tidak hadir / jumlah tetamu
   - `wish_report` — semua ucapan
   - `gift_report` — tempahan hadiah
   - `donation_report` — sumbangan Token Kasih (nama + jumlah)
   - `donation_summary` — jumlah keseluruhan Token Kasih
   - `journey_comment_report` — komen journey
3. The views are revoked from the public anon key; only your Supabase login can read them.

Quick summary:

```sql
select * from public.rsvp_summary;
```

## Admin dashboard (`/admin`)

1. Run [`supabase/reports.sql`](supabase/reports.sql) and
   [`supabase/admin_access.sql`](supabase/admin_access.sql) (in that order).
2. Create the couple's login account:
   **Supabase → Authentication → Users → Add user** (email + password, tick auto-confirm).
3. **Disable public sign-ups:** Authentication → Providers → Email → turn off “Allow new users to sign up”.
4. Open `/admin` and log in. The page is lazy-loaded, marked `noindex`, and disallowed in
   `robots.txt`.
5. Tabs: Ringkasan, RSVP, Ucapan, Hadiah, Token Kasih, Komen Journey. Each tab has **Export CSV**.
6. The admin reads the report views with the signed-in account. The public anon key still
   cannot read them.

> There is no external WhatsApp/email push yet. The dashboard has a **Muat semula** button;
> true notifications need a provider (Resend/WhatsApp Cloud API) and server credentials.

## Adding photo templates

1. Save a **transparent PNG** at `1080 × 1350` (4:5) in `public/templates/`.
2. Open `src/data/photoTemplates.ts` and add it to `CUSTOM_PHOTO_TEMPLATES`:

```ts
{
  id: "custom-1",
  name: "Rekaan Khas 1",
  subtitle: "Template sendiri",
  accent: "#c9a86a",
  kind: "custom",
  frameUrl: "/templates/custom-1.png",
  photoBox: { x: 0.08, y: 0.1, w: 0.84, h: 0.74, radius: 12 },
}
```

- `photoBox` is the guest-photo window, using values from `0` to `1`.
- Full-frame overlay: use `{ x: 0, y: 0, w: 1, h: 1 }`.
- If the PNG has a transparent hole, match `photoBox` to that hole.
- Built-in canvas templates live in `BUILTIN_PHOTO_TEMPLATES` with a `drawOverlay` function (more advanced).

## Guest photo likes

- The Moments/Gallery section now shows **guest photos only** (the couple's wedding photos are removed
  from that gallery).
- Guests see every guest photo and can tap the heart to like it. Likes are stored in D1
  (`guest_photo_likes`), one like per browser per photo.
- Existing D1 database: run [`cloudflare/guest_photo_likes.sql`](cloudflare/guest_photo_likes.sql).
  New databases get the table from `cloudflare/schema.sql`.
- API:
  - `GET /api/photos?visitor_id=...` returns `likes` and `liked`.
  - `POST /api/photos/<photo-id>/like` toggles the like.
- Admin query:

```bash
npx wrangler d1 execute wedding-photos --remote --command "SELECT p.id, p.guest_name, COUNT(l.id) AS likes FROM guest_photos p LEFT JOIN guest_photo_likes l ON l.photo_id = p.id WHERE p.is_visible = 1 GROUP BY p.id ORDER BY likes DESC;"
```

## Saving guest photos

- Open any guest photo in the gallery (Photos card or `/photos`) and press **Simpan gambar**.
  The photo API adds `?download=1`, which sends `Content-Disposition: attachment`.
- **Bulk download (easiest):** Cloudflare dashboard → **R2 → `guest-photos` → `aidit-athirah/`** → select and download.
- List the photo keys from D1:

```bash
npx wrangler d1 execute wedding-photos --remote --command "SELECT id, guest_name, image_key, created_at FROM guest_photos WHERE is_visible = 1 ORDER BY created_at DESC;"
```

- To hide a photo, see **Guest photo moderation** above.
- `/admin` reads Supabase data; photos live in Cloudflare R2/D1, so use the gallery or R2 dashboard to save them.

## Token Kasih / Salam Kaut amounts

- The guest sees **Sumbangan anda** in the Token Kasih panel (their own submissions on this
  device, with a total).
- The couple sees every contribution in **Admin → Token Kasih**, including name, amount, date
  and a total card. Export CSV is available.
- This uses `public.donation_report` and `public.donation_summary` from `reports.sql`.

## Gift reservation tracking

1. Run [`supabase/gift_tracking.sql`](supabase/gift_tracking.sql).
2. When a guest reserves a gift, the app creates a random `tracking_code`, stores it in the
   browser under `gift-tracking-v1`, and saves it on the reservation row.
3. On the Gift panel the guest sees **Status tempahan anda** and can press **Semak** to refresh.
   Statuses: Menunggu pengesahan / Disahkan / Dibatalkan.
4. Tracking works on the same browser. A different phone needs the code/OTP flow (not built yet).
5. Older projects without `tracking_code`: the reservation still saves via a fallback, but
   tracking is skipped until the SQL is run.

> **Cross-device RSVP (“dah RSVP di phone lain”) is not auto-detected yet.** Matching by name
> alone is unreliable and could expose guest data. This needs a phone/OTP check in a later batch.

## Performance & tests

- `vite.config.ts` splits React, Framer Motion, Supabase and QR code into vendor chunks.
- `GuestPhotos`, `Admin` and `MilestoneDesigns` are lazy-loaded routes, so the invitation's
  initial JavaScript is smaller.
- Music uses `preload="none"` and is fetched only after **Buka**.
- `npm test` covers the cooldown store, CSV escaping and gift tracking storage.

## UX polish (Batch 1)

- **Music** — `preload="none"`, only starts after the guest presses **Buka**, has a mute/unmute
  button in the cover header, the dashboard header and the check-in gate, and stops/resets when
  the invitation is closed. The mute choice is stored in `forever-pass-muted-v1`.
- **Share preview** — `public/og-image.png` is a 1200×630 PNG used by `og:image` and
  `twitter:image`. If the deployed domain changes, update `og:url` and both image URLs in
  `index.html`.
- **Guide** — shortened from 11 steps to 5 (RSVP, venue, dress code, journey, guest photos).
- **Language** — functional labels, buttons, countdown, gift registry, photos and journey are
  now in Malay. Passport-themed labels (Wedding Pass, Boarding Ticket, Passenger, Gate, Flight)
  are kept as the design language.

## SQL checklist

Run these once in the Supabase SQL Editor:

- [`supabase/rsvp_entries_access.sql`](supabase/rsvp_entries_access.sql) — insert policy for check-in / **Kemaskini RSVP**
- [`supabase/rsvp_entries_wish_guard.sql`](supabase/rsvp_entries_wish_guard.sql) — database trigger: wish is mandatory for every RSVP
- [`supabase/update_rsvp_entry.sql`](supabase/update_rsvp_entry.sql) — legacy **Kemaskini RSVP** RPC (kept as fallback)
- [`supabase/rsvp_wish_link.sql`](supabase/rsvp_wish_link.sql) — link each RSVP to its wish + transactional create/update
- [`supabase/rate_limits.sql`](supabase/rate_limits.sql) — visitor ids + wish/RSVP rate-limit triggers
- [`supabase/rsvp_lookup.sql`](supabase/rsvp_lookup.sql) — cross-device RSVP lookup so guests can update instead of duplicating
- [`supabase/invitation_opens.sql`](supabase/invitation_opens.sql) — open counter
- [`supabase/journey_interactions.sql`](supabase/journey_interactions.sql) — journey likes, comments + rate-limit trigger (re-run to update)
- [`supabase/reports.sql`](supabase/reports.sql) — report views + CSV export (re-run for `gift_title` + Token Kasih views)
- [`supabase/admin_access.sql`](supabase/admin_access.sql) — `/admin` read access (run after reports)
- [`supabase/privacy_hardening.sql`](supabase/privacy_hardening.sql) — keep donations/gift reservations private + read-only guests
- [`supabase/gift_tracking.sql`](supabase/gift_tracking.sql) — guest gift status lookup
- [`supabase/wishes.sql`](supabase/wishes.sql) — if not run yet
- [`supabase/gift_registry.sql`](supabase/gift_registry.sql) — if not run yet

For guest photos on Cloudflare D1:

- New database: `npm run photos:db:init`
- Existing database (run all):
  - `npx wrangler d1 execute wedding-photos --remote --file=cloudflare/guest_photo_visibility.sql`
  - `npx wrangler d1 execute wedding-photos --remote --file=cloudflare/guest_photo_likes.sql`
  - `npx wrangler d1 execute wedding-photos --remote --file=cloudflare/guest_photo_rate_limit.sql`

Uploads are limited to 10 photos per visitor per hour. The limit uses a local visitor id, so it is a speed bump rather than a hard identity check.

