import { createUuid } from "@/lib/tracking";

export type GiftTrackingRecord = {
  code: string;
  title: string;
  amount: number;
  at: string;
};

const STORAGE_KEY = "gift-tracking-v1";

export const readGiftTracking = (): GiftTrackingRecord | null => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GiftTrackingRecord>;
    if (!parsed?.code) return null;
    return {
      code: parsed.code,
      title: parsed.title ?? "Hadiah",
      amount: Number(parsed.amount) || 0,
      at: parsed.at ?? new Date().toISOString(),
    };
  } catch {
    return null;
  }
};

export const saveGiftTracking = (record: Omit<GiftTrackingRecord, "code"> & { code?: string }) => {
  const next: GiftTrackingRecord = {
    code: record.code ?? createUuid(),
    title: record.title,
    amount: record.amount,
    at: record.at,
  };

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage blocked; tracking is skipped for this session.
  }

  return next;
};

export const clearGiftTracking = () => {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore blocked storage.
  }
};
