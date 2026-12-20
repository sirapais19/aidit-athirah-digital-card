// ============================================================
//  UBAH DETAILS WEDDING TIMELINE DI SINI
// ------------------------------------------------------------
//  session: "akad" (Sesi 1) atau "resepsi" (Sesi 2)
//  time   : masa mula event, contoh "9.00"
//  timeEnd: (optional) masa tamat, contoh "3.30" — kalau ada,
//           masa akan disusun bertindih (mula di atas, tamat di bawah)
//  period : "PAGI", "TGH HARI" atau "PETANG"
//  title  : tajuk event
//  detail : ayat kecil di bawah tajuk
//  bullets: (optional) senarai kecil di bawah detail
//  groups : (optional) senarai kecil yang ada label, contoh
//           pecahan keluarga pengantin perempuan / lelaki
//
//  Nak tambah event baru? Copy satu block { ... } di bawah
//  dan letak dalam array weddingTimelineEvents.
// ============================================================

export type TimelineSessionId = "akad" | "resepsi";

export type TimelineBulletGroup = {
  label?: string;
  items: string[];
};

export type WeddingTimelineEvent = {
  session: TimelineSessionId;
  time: string;
  timeEnd?: string;
  period: "PAGI" | "TGH HARI" | "PETANG";
  title: string;
  detail?: string;
  bullets?: string[];
  groups?: TimelineBulletGroup[];
};

export type WeddingSession = {
  id: TimelineSessionId;
  tabLabel: string;
  label: string;
  tag: string;
  note?: string;
};

export const timelineFlightCode = "AA241226";

export const weddingSessions: WeddingSession[] = [
  {
    id: "akad",
    tabLabel: "Akad Nikah",
    label: "Majlis Akad Nikah",
    tag: "Sesi 1",
    note: "Majlis tertutup khas untuk ahli keluarga terdekat sahaja.",
  },
  {
    id: "resepsi",
    tabLabel: "Resepsi",
    label: "Majlis Resepsi",
    tag: "Sesi 2",
  },
];

export const weddingTimelineEvents: WeddingTimelineEvent[] = [
  // ---------------- SESI 1 · AKAD NIKAH ----------------
  {
    session: "akad",
    time: "9.00",
    period: "PAGI",
    title: "Ketibaan Ahli Keluarga dan Tetamu Undangan",
    detail: "Ketibaan keluarga kedua-dua belah pihak dan tetamu.",
  },
  {
    session: "akad",
    time: "9.10",
    period: "PAGI",
    title: "Ketibaan Jurunikah, Wali dan Saksi",
    detail: "Persediaan tempat akad nikah dan semakan dokumen.",
  },
  {
    session: "akad",
    time: "9.15",
    period: "PAGI",
    title: "Perarakan Masuk Pengantin",
    bullets: [
      "Pengantin lelaki diiringi ibu menuju ke kerusi akad nikah.",
      "Pembawa dulang mas kahwin.",
      "Pengantin perempuan diiringi ibu menuju ke pelamin akad nikah.",
    ],
  },
  {
    session: "akad",
    time: "9.25",
    period: "PAGI",
    title: "Majlis Akad Nikah Bermula",
    bullets: [
      "Majlis diserahkan kepada Tok Kadi (Jurunikah).",
      "Khutbah nikah oleh Jurunikah.",
      "Lafaz Ijab dan Qabul.",
      "Lafaz Taklik.",
    ],
  },
  {
    session: "akad",
    time: "9.35",
    period: "PAGI",
    title: "Lafaz Akad Nikah dan Pengesahan",
    detail: "Pengantin lelaki melafazkan ijab dan qabul sebelum disahkan oleh jurunikah serta saksi.",
  },
  {
    session: "akad",
    time: "9.45",
    period: "PAGI",
    title: "Lafaz Taklik dan Menandatangani Dokumen",
    detail: "Penyempurnaan lafaz taklik serta urusan dokumentasi pernikahan.",
  },
  {
    session: "akad",
    time: "9.55",
    period: "PAGI",
    title: "Sesi Batal Air Sembahyang",
    bullets: [
      "Pengantin Lelaki bersalaman dan mengiringi ibu pengantin perempuan.",
      "Bacaan doa di ubun-ubun Pengantin Perempuan.",
      "Penyerahan mas kahwin.",
      "Sarung cincin kedua-dua pengantin.",
      
    ],
  },
  {
    session: "akad",
    time: "10.10",
    period: "PAGI",
    title: "Salam Restu Ibu Bapa",
    detail: "Pengantin memohon restu dan doa daripada kedua-dua ibu bapa.",
  },
  {
    session: "akad",
    time: "10.20",
    period: "PAGI",
    title: "Sesi Bergambar",
    detail: "Bersama keluarga terdekat kedua-dua belah pihak.",
  },
  {
    session: "akad",
    time: "10.30",
    period: "PAGI",
    title: "Majlis Akad Nikah Selesai",
    detail: "Pengantin berangkat untuk persiapan majlis resepsi.",
  },

  // ---------------- SESI 2 · MAJLIS RESEPSI ----------------
  {
    session: "resepsi",
    time: "11.30",
    period: "PAGI",
    title: "Ketibaan Tetamu Jemputan",
    detail: "Tetamu dijemput hadir dan mengambil tempat di dalam dewan.",
  },
  {
    session: "resepsi",
    time: "12.00",
    period: "TGH HARI",
    title: "Ketibaan Tetamu dan Persediaan Perarakan",
    detail:
      "Jamuan makan mula dibuka. Tetamu dijemput menikmati hidangan sepanjang majlis berlangsung sehingga 4.30 petang.",
  },
  {
    session: "resepsi",
    time: "12.15",
    period: "TGH HARI",
    title: "Perarakan Masuk Dulang Hantaran",
    detail:
      "Diiringi oleh sahabat pengantin lelaki dan perempuan yang membawa dulang hantaran sebagai tanda penyeri majlis.",
  },
  {
    session: "resepsi",
    time: "12.30",
    period: "TGH HARI",
    title: "Perarakan Masuk Pengantin",
    detail: "Meraikan langkah pertama pasangan mempelai sebagai raja sehari.",
  },
  {
    session: "resepsi",
    time: "12.30",
    timeEnd: "3.30",
    period: "PETANG",
    title: "Photobooth Dibuka",
    detail: "Tetamu dijemput merakam kenangan sepanjang majlis.",
  },
  {
    session: "resepsi",
    time: "12.40",
    period: "TGH HARI",
    title: "Bacaan Doa",
    detail: "Memohon keberkatan dan rahmat Allah agar majlis berjalan lancar.",
  },
  {
    session: "resepsi",
    time: "12.50",
    period: "TGH HARI",
    title: "Acara Memotong Kek",
    detail: "Detik simbolik memulakan kehidupan bersama pasangan mempelai.",
  },
  {
    session: "resepsi",
    time: "1.00",
    period: "PETANG",
    title: "Sesi Bergambar Keluarga",
    groups: [
      {
        label: "Pihak Pengantin Perempuan",
        items: [
          
        ],
      },
      {
        label: "Pihak Pengantin Lelaki",
        items: [
          
        ],
      },
    ],
  },
  {
    session: "resepsi",
    time: "1.30",
    period: "PETANG",
    title: "Sesi Makan Beradab",
    bullets: [
      "Pasangan pengantin menikmati hidangan.",
      "Tetamu dijemput menikmati hidangan.",
    ],
  },
  {
    session: "resepsi",
    time: "2.00",
    period: "PETANG",
    title: "Sesi Bebas dan Santai",
    bullets: [
      "Bergambar bebas bersama pengantin di photobooth (2.00 hingga 3.30 petang).",
    ],
  },
  {
    session: "resepsi",
    time: "2.15",
    period: "PETANG",
    title: "Pengantin Menyantuni Tetamu",
    groups: [
      {
        label: "Sesi bergambar bersama tetamu jemputan",
        items: [
          "Pengantin mengambil kesempatan menyantuni dan beramah mesra bersama tetamu.",
        ],
      },
    ],
  },
  {
    session: "resepsi",
    time: "4.30",
    period: "PETANG",
    title: "Penutup Majlis dan Bersurai",
    detail: "Terima kasih atas kehadiran dan doa restu. Selamat pulang.",
  },
];
