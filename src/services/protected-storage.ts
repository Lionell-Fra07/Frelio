import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';

const prefix = 'frelio.aes.v1.';
const native = Platform.OS === 'ios' || Platform.OS === 'android';
const pending = new Map<string, Promise<AESEncryptionKey>>();

// Large sessions and workspace snapshots stay outside the OS key store.
// Serialize first use, without keeping unwrapped keys alive between operations.
async function keyFor(scope: string, create: boolean) {
  const name = prefix + scope;
  const current = pending.get(name);
  if (current) return current;
  const request = (async () => {
    const saved = await SecureStore.getItemAsync(name);
    if (saved) return AESEncryptionKey.import(saved, 'hex');
    if (!create) throw Error('Device key unavailable');
    const key = await AESEncryptionKey.generate();
    await SecureStore.setItemAsync(name, await key.encoded('hex'), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    return key;
  })();
  pending.set(name, request);
  try {
    return await request;
  } finally {
    pending.delete(name);
  }
}

export async function forgetWorkspaceKey(scope: string) {
  if (native) await SecureStore.deleteItemAsync(prefix + scope);
}

export async function seal(scope: string, value: string, slot = scope) {
  if (!native) return value;
  const key = await keyFor(scope, true);
  const sealed = await aesEncryptAsync(new TextEncoder().encode(JSON.stringify([slot, value])), key);
  return prefix + (await sealed.combined('base64'));
}

export async function unseal(scope: string, raw: string, slot = scope) {
  if (!native || !raw.startsWith(prefix)) return raw;
  const key = await keyFor(scope, false);
  const bytes = await aesDecryptAsync(AESSealedData.fromCombined(raw.slice(prefix.length)), key);
  const [origin, value] = JSON.parse(new TextDecoder().decode(bytes));
  if (origin !== slot || typeof value !== 'string') throw Error('Unexpected storage partition');
  return value;
}

// Never write browser sessions or business records to persistent storage.
export function browserWorkspace() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => Promise.resolve(values.get(key) ?? null),
    setItem(key: string, value: string) {
      values.set(key, value);
      return Promise.resolve();
    },
    multiRemove(keys: string[]) {
      keys.forEach(key => values.delete(key));
      return Promise.resolve();
    },
  };
}

export function sessionStorageAdapter(storage: Storage) {
  if (!native) {
    // A verification email may open another tab. Only the short-lived PKCE
    // verifier crosses tabs. Reloading a page requires a fresh sign-in.
    const memory = new Map<string, string>();
    return {
      getItem(slot: string) {
        if (!slot.endsWith('-code-verifier')) return memory.get(slot) ?? null;
        const raw = storage.getItem(slot);
        if (!raw) return null;
        try {
          const { value, expires } = JSON.parse(raw);
          if (typeof value === 'string' && Number.isFinite(expires) && expires > Date.now()) return value;
        } catch { /* discard a damaged verifier */ }
        storage.removeItem(slot);
        return null;
      },
      setItem(slot: string, value: string) {
        if (slot.endsWith('-code-verifier')) {
          storage.setItem(slot, JSON.stringify({ value, expires: Date.now() + 3600000 }));
        } else memory.set(slot, value);
      },
      removeItem(slot: string) {
        memory.delete(slot);
        storage.removeItem(slot);
      },
    };
  }
  return {
    async getItem(slot: string) {
      const raw = storage.getItem(slot);
      if (raw === null) return null;
      const value = await unseal('auth', raw, slot);
      if (!raw.startsWith(prefix)) {
        const encrypted = await seal('auth', value, slot);
        if (storage.getItem(slot) !== raw) return null;
        storage.setItem(slot, encrypted);
      }
      return value;
    },
    async setItem(slot: string, value: string) {
      storage.setItem(slot, await seal('auth', value, slot));
    },
    removeItem(slot: string) {
      storage.removeItem(slot);
    },
  };
}
