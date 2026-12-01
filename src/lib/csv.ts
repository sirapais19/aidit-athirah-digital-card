export const toCsv = (rows: Array<Record<string, unknown>>): string => {
  if (rows.length === 0) return "";

  const headers = Array.from(new Set(rows.flatMap((row) => Object.keys(row))));

  const escape = (value: unknown) => {
    if (value === null || value === undefined) return "";
    const text = String(value).replace(/"/g, '""');
    return /[",\n\r]/.test(text) ? `"${text}"` : text;
  };

  return [
    headers.join(","),
    ...rows.map((row) => headers.map((header) => escape(row[header])).join(",")),
  ].join("\r\n");
};

export const downloadCsv = (filename: string, rows: Array<Record<string, unknown>>) => {
  const csv = toCsv(rows);
  if (!csv) return;

  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};
