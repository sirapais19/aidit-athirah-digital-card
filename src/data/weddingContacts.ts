export type WeddingContact = {
  side:
    | "Pengantin Perempuan"
    | "Pengantin Lelaki"
    | "Mak Pengantin Perempuan"
    | "Abang Pengantin Perempuan"
    | "Kakak Pengantin Perempuan";
  name: string;
  phone: string;
  displayPhone: string;
};

export const weddingContacts: WeddingContact[] = [
  {
    side: "Pengantin Perempuan",
    name: "Athirah",
    phone: "+60189067988",
    displayPhone: "018-906 7988",
  },
  {
    side: "Pengantin Lelaki",
    name: "Aidit",
    phone: "+60133694584",
    displayPhone: "013-369 4584",
  },
  {
    side: "Mak Pengantin Perempuan",
    name: "Faridah",
    phone: "+60189086044",
    displayPhone: "018-908 6044",
  },
  {
    side: "Abang Pengantin Perempuan",
    name: "Fathi",
    phone: "+60189006200",
    displayPhone: "018-900 6200",
  },
  {
    side: "Kakak Pengantin Perempuan",
    name: "Syahirah",
    phone: "+60162131150",
    displayPhone: "016-213 1150",
  },
];
