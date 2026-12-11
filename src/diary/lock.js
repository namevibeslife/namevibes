// Optional PIN lock for the diary screens. This is a privacy screen on this device/browser session:
// it does not encrypt the stored entries, and it is not biometric.
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function hashPin(pin, salt) {
  const data = enc.encode(`${salt}:${pin}`);
  return hex(await crypto.subtle.digest('SHA-256', data));
}
export function newSalt() { return hex(crypto.getRandomValues(new Uint8Array(16))); }
export const validPin = (pin) => /^\d{4,8}$/.test(pin);
export async function makeLock(pin) { const salt = newSalt(); return { salt, hash: await hashPin(pin, salt) }; }
export async function checkPin(lock, pin) { return !!lock && (await hashPin(pin, lock.salt)) === lock.hash; }

const key = (uid) => `ds_unlocked_${uid}`;
export const isUnlocked = (uid) => { try { return sessionStorage.getItem(key(uid)) === '1'; } catch { return false; } };
export const setUnlocked = (uid, on) => { try { on ? sessionStorage.setItem(key(uid), '1') : sessionStorage.removeItem(key(uid)); } catch { /* private mode */ } };
