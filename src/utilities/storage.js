const THIRTY_MINUTES_MS = 30 * 60 * 1000;

const buildPayload = (value, ttl = THIRTY_MINUTES_MS) => ({
  value,
  expiresAt: Date.now() + ttl,
});

const getStorage = () => {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

export const setSessionValue = (key, value, ttl = THIRTY_MINUTES_MS) => {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(buildPayload(value, ttl)));
  } catch (error) {
    console.warn("Failed to persist session value", error);
  }
};

export const getSessionValue = (key) => {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.expiresAt || parsed.expiresAt < Date.now()) {
      storage.removeItem(key);
      return null;
    }
    return parsed.value;
  } catch {
    return null;
  }
};

export const clearSessionValue = (key) => {
  const storage = getStorage();
  if (!storage) return;
  storage.removeItem(key);
};

export const clearExpiredSessionValues = () => {
  const storage = getStorage();
  if (!storage) return;
  const now = Date.now();
  for (let i = storage.length - 1; i >= 0; i -= 1) {
    const key = storage.key(i);
    try {
      const raw = storage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      if (parsed?.expiresAt && parsed.expiresAt < now) {
        storage.removeItem(key);
      }
    } catch {
      storage.removeItem(key);
    }
  }
};

export const SESSION_TTL_MS = THIRTY_MINUTES_MS;
