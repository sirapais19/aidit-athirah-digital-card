# NOTA — Sync Tentatif Majlis (belum sentuh kod)

Tarikh nota: 8 Dis 2026
Status: SUDAH DIPINDAHKAN ke app (default buka Sesi 2 · Resepsi)
Preview HTML: `public/tentatif-preview.html`

---

## 1. Apa yang saya faham

- Ada **2 poster baru**: **Sesi 1 — Akad Nikah** (9.00 – 10.30 pagi, 12 langkah) dan **Sesi 2 — Majlis Resepsi** (11.30 pagi – 4.30 petang, 12 langkah).
- Kedua-duanya guna bahasa visual **boarding pass** (kapal terbang, tag `BOARDINGPASS | SESI 1/2`, tint coklat/cream, timeline bulat-bulat).
- Anda nak tentatif dalam website **diselaraskan dengan poster baru ni**, dan nak tahu **tempat paling sesuai** untuk letak.
- Fasa ni: **nota dulu**, belum ubah fail lagi.

---

## 2. Di mana tentatif sekarang

| Perkara | Lokasi |
|---|---|
| **Data** | `src/data/weddingTimeline.ts` — 7 event, satu senarai, `period: "PG" \| "PTG"`, ada `gate` + `seat` |
| **Render** | `src/pages/Index.tsx` → `const Timeline` (sekitar baris 1327), dipanggil di baris 762 |
| **Kedudukan dalam page** | Kad kedua (`<section>` baris 759), selepas `CountdownStrip` + `MalayInvitationCard`, sebelum butang `Contact Family` + `GuestWishes` |
| **Tema visual sekarang** | boarding pass — ikon plane, barcode, kod `AA241226`, card senget sikit |
| **Rujukan design lama** | `public/timeline-designs.html` (design explore sahaja, bukan komponen app) |

---

## 3. Cadangan tempat — kekal di section yang sama, JANGAN buat page/popup baru

**Syor: update `weddingTimeline.ts` + komponen `Timeline` dalam `Index.tsx`.**

Sebab:

1. Section tu memang dah jadi "Jadual Majlis" dengan tema boarding pass yang sama betul dengan poster baru.
2. Quick card grid (9 card) sekarang semua buka popup. Kalau tentatif dibuat popup ke-10, senarai 24 item akan tersorok dalam modal dan susah dibaca atas phone.
3. Tak perlu route baru — guest nampak tentatif masa scroll, sama macam flow sekarang.
4. Satu sumber data (`weddingTimeline.ts`) = senang nak update lain kali, takde data bertindih.

**Struktur UI yang saya cadang:**

- Header `Jadual Majlis` kekal.
- Dalam tu ada **2 blok sesi** dengan tag kecil `BOARDINGPASS | SESI 1` dan `BOARDINGPASS | SESI 2`.
- **Toggle/tab sesi** (Sesi 1 / Sesi 2) supaya tak jadi scroll 3 meter — 24 item kalau semua sekali panjang sangat.
- Setiap row ikut poster: bulatan ikon → pill masa (gelap) → tajuk + detail/bullet.
- Card `Pintu` / `Tempat` dalam design lama takde dalam poster baru — cadangan ganti dengan detail bullet poster.

---

## 4. Beza data lama vs poster baru

| Data lama (7 item) | Poster baru | Nota |
|---|---|---|
| 9:00–10:00 `Majlis Akad Nikah` | **Sesi 1** 9.00–10.30, 12 langkah | Akad dipecahkan penuh (ketibaan keluarga → jurunikah → perarakan → lafaz → batal air sembahyang → salam restu → sarung cincin → mas kahwin → bergambar → selesai) |
| 12:00 `Ketibaan Pengantin` | **Sesi 2** `Perarakan Masuk Pengantin` 12.30 | Ditambah `Perarakan Masuk Dulang Hantaran` 12.15 |
| 12:30 `Ketibaan Tetamu` | **Sesi 2** `Ketibaan Tetamu Jemputan` 11.30 | Tetamu masuk lebih awal, bukan lepas pengantin |
| 12:45 `Sesi Bergambar Keluarga` | **Sesi 2** 1.00 petang | Ada senarai panjang (pihak lelaki / perempuan) |
| 1:15 `Jamuan Makan` | **Sesi 2** `Makan Beradab` 1.30 | |
| 1:45 `Sesi Bebas` | **Sesi 2** `Sesi Bebas dan Santai` 2.00 | Sesi bergambar tetamu 2.15 |
| 4:30 `Majlis Tamat` | **Sesi 2** `Penutup Majlis dan Bersurai` 4.30 | |
| — | 12.00 Persediaan perarakan, 12.30–3.30 Photobooth, 12.40 Bacaan Doa, 12.50 Memotong Kek | Item baru |

**Perubahan struktur data yang perlu (bila approve):**

- Tambah `session: "akad" | "resepsi"`.
- `period` sekarang `PG/PTG` sahaja → poster guna **PAGI / TGH HARI / PETANG**.
- Tambah `bullets?: string[]` (contoh: senarai keluarga sesi bergambar, bullet perarakan pengantin).
- Tambah `icon` per row (users, ring, book, heart, gift, camera… guna lucide yang dah ada dalam project).
- `timeEnd` rekod ada — poster ada satu kes `12.30 – 3.30` (Photobooth), so field ni masih berguna.
- `gate` / `seat` jadi optional (tak dipakai dalam poster baru).

---

## 5. Masa lain dalam app yang mungkin perlu diselaraskan

Poster baru cakap resepsi mula **11.30** dan habis **4.30**, tapi app sekarang banyak tempat guna **12.30 – 4.00**:

| Lokasi | Nilai sekarang |
|---|---|
| `Index.tsx` baris 73 `calendarDetails` | `20261224T043000Z/20261224T080000Z` (= 12.30–4.00 MYT) |
| `Index.tsx` baris 79 `weddingDateMs` (countdown) | `12:30` |
| `Index.tsx` baris 651 card Kalendar | `12:30 tengah hari – 4:00 petang` |
| `Index.tsx` baris 1129 `MalayInvitationCard` | `12.30 tengah hari` |
| `Index.tsx` baris 2374 `CheckInGate` | `12.30 tengah hari` |
| `Index.tsx` baris 2950 popup Kalendar | `12:30 tengah hari – 4:00 petang` |
| `GuestPhotos.tsx` baris 191 | `12:30` |
| `EventDetails.tsx` | data lama 2025 (fail tak di-import) |

Saya **tak akan** ubah semua ni tanpa arahan — sebab 12.30 mungkin sengaja dipilih sebagai "kemuncak resepsi" untuk countdown/check-in, bukan waktu mula.

---

## 6. Fail yang TIDAK akan diusik

- `src/components/wedding/EventDetails.tsx` dan `BoardingPass.tsx` — **tak di-import** di mana-mana (dead code), dan `EventDetails` masih guna data 2025. Biar dulu.
- `MilestoneDesigns.tsx`, `MemoryJourney`, section lain — tiada kaitan.

---

## 7. Perkara kecil dalam poster yang saya nak confirm

1. Typo/spacing poster: `Ketibaan Jurunikah,Wali dan Saksi`, `Pembawa dulang mas kahwin .` — saya akan kemas spacing. OK?
2. `Batal Air Sembahyang` — kekal ejaan macam poster?
3. Detail `Bacaan Doa` dan `Acara Memotong Kek` dalam poster sama ayat (copy-paste). Nak saya tulis detail berbeza?
4. Bullet panjang (senarai keluarga sesi bergambar) — masuk penuh atau ringkaskan jadi satu baris?

---

## 8. Soalan sebelum start

1. **Layout:** tab/toggle Sesi 1 & Sesi 2, atau render dua-dua sekali scroll?
2. Kalau toggle — default buka **Sesi 2 (Resepsi)** atau **Sesi 1 (Akad)**?
3. Masa utama undangan (Kalendar card, countdown, RSVP check-in) — kekal **12.30** atau tukar **11.30**?
4. Nak kekalkan `Pintu`/`Tempat` dalam card, atau buang ikut poster baru?

Bila anda jawab / approve, saya terus update data + UI dan buat build check.
