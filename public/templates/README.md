# Custom Photo Templates

Letakkan fail **PNG lutsinar (transparent PNG)** template anda di dalam folder ini (saiz disyorkan: `1080 x 1350 px`, nisbah `4:5`).

Kemudian buka fail `src/data/photoTemplates.ts` dan tambah senarai di dalam `CUSTOM_PHOTO_TEMPLATES`:

```ts
export const CUSTOM_PHOTO_TEMPLATES: PhotoTemplate[] = [
  {
    id: "custom-1",
    name: "Template Khas 1",
    subtitle: "Rekaan sendiri",
    accent: "#c9a86a",
    kind: "custom",
    frameUrl: "/templates/custom-1.png",
    photoBox: { x: 0, y: 0, w: 1, h: 1 },
  },
];
```

- `photoBox` menentukan ruang gambar tetamu (nilai `0` hingga `1`). Gunakan `{ x: 0, y: 0, w: 1, h: 1 }` jika keseluruhan PNG anda bertindak sebagai bingkai overlay penuh.
