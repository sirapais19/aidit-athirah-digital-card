// ============================================================
//  UBAH DETAILS WEDDING TIMELINE DI SINI
// ------------------------------------------------------------
//  time   : masa mula event, contoh "11:00"
//  timeEnd: (optional) masa tamat, contoh "10:00" — kalau ada,
//           masa akan disusun bertindih (mula di atas, tamat di bawah)
//  period : "PG" (pagi) atau "PTG" (petang)
//  title  : tajuk event
//  detail : ayat kecil di bawah tajuk
//  gate   : lokasi / pintu
//  seat   : untuk siapa / tempat
//
//  Nak tambah event baru? Copy satu block { ... } di bawah
//  dan letak dalam array weddingTimelineEvents.
// ============================================================

export type WeddingTimelineEvent = {
  time: string;
  timeEnd?: string;
  period: "PG" | "PTG";
  title: string;
  detail: string;
  gate: string;
  seat: string;
};

export const timelineFlightCode = "AA241226";

export const weddingTimelineEvents: WeddingTimelineEvent[] = [
  {
    time: "9:00",
    timeEnd: "10:00",
    period: "PG",
    title: "Majlis Akad Nikah",
    detail: "Majlis tertutup khas untuk keluarga terdekat sahaja.",
    gate: "Moara Hall",
    seat: "Keluarga Sahaja",
  },
  {
    time: "12:00",
    period: "PTG",
    title: "Ketibaan Pengantin",
    detail: "Pengantin tiba dengan perarakan tradisional (berarak), diikuti doa.",
    gate: "Pintu Utama",
    seat: "Semua Tetamu",
  },
  {
    time: "12:30",
    period: "PTG",
    title: "Ketibaan Tetamu",
    detail: "Tetamu dijemput hadir, mendaftar dan mengambil tempat sebelum majlis bermula.",
    gate: "Moara Hall",
    seat: "Semua Tetamu",
  },
  {
    time: "12:45",
    period: "PTG",
    title: "Sesi Bergambar Keluarga",
    detail: "Bergambar bersama ibu bapa, adik-beradik dan keluarga besar kedua-dua pihak.",
    gate: "Ruang Bergambar",
    seat: "Keluarga",
  },
  {
    time: "1:15",
    period: "PTG",
    title: "Jamuan Makan",
    detail: "Tetamu dijemput menikmati hidangan yang telah disediakan.",
    gate: "Dewan Makan",
    seat: "Semua Tetamu",
  },
  {
    time: "1:45",
    period: "PTG",
    title: "Sesi Bebas",
    detail: "Beramah mesra, bergambar dan luangkan masa bersama pengantin serta tetamu lain.",
    gate: "Dewan Utama",
    seat: "Semua Tetamu",
  },
  {
    time: "4:30",
    period: "PTG",
    title: "Majlis Tamat",
    detail: "Terima kasih atas kehadiran dan doa restu. Selamat pulang.",
    gate: "Moara Hall",
    seat: "Selamanya",
  },
];
