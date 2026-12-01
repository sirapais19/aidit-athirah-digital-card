const STORAGE_KEY = "wedding-action-cooldown-v1";

type Bucket = Record<string, number>;

const read = (): Bucket => {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Bucket;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

const write = (bucket: Bucket) => {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bucket));
  } catch {
    // Storage blocked; cooldown is skipped for this session.
  }
};

export const getCooldownRemaining = (action: string): number => {
  const until = Number(read()[action]) || 0;
  return until > Date.now() ? until - Date.now() : 0;
};

export const markCooldown = (action: string, ms: number) => {
  const bucket = read();
  bucket[action] = Date.now() + ms;
  write(bucket);
};

export const clearCooldown = (action: string) => {
  const bucket = read();
  delete bucket[action];
  write(bucket);
};

export const cooldownMessage = (remainingMs: number) =>
  `Sila tunggu ${Math.max(1, Math.ceil(remainingMs / 1000))} saat sebelum menghantar lagi.`;
