/**
 * Details from a scanned card that the certificate itself does not hold: date of
 * birth, gender, panchayati and PIN code. They stay on this device, encrypted with AES-GCM.
 * They are kept apart from the certificate record because a published record can
 * be read by anyone who has its link. The Aadhaar number is never stored.
 */
export interface OcrDetails {
  dateOfBirth: string;
  gender: string;
  pinCode: string;
  /** Missing on cards saved before this field existed. */
  panchayati?: string;
}

interface StoredDetails {
  id: string;
  userId: string;
  iv: Uint8Array<ArrayBuffer>;
  data: ArrayBuffer;
}

const DB_NAME = 'OcrDetailsDB';
const KEYS = 'keys';
const DETAILS = 'details';
const KEY_ID = 'device-key';

const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

async function withDb<T>(run: (db: IDBDatabase) => Promise<T>): Promise<T> {
  const open = indexedDB.open(DB_NAME, 1);
  open.onupgradeneeded = () => {
    open.result.createObjectStore(KEYS);
    open.result.createObjectStore(DETAILS, { keyPath: 'id' });
  };
  const db = await done(open);
  try {
    return await run(db);
  } finally {
    db.close();
  }
}

/** The key cannot be exported: only this browser, on this site, can decrypt with it. */
async function deviceKey(db: IDBDatabase): Promise<CryptoKey> {
  const saved = await done<CryptoKey | undefined>(db.transaction(KEYS).objectStore(KEYS).get(KEY_ID));
  if (saved) return saved;
  const fresh = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const store = db.transaction(KEYS, 'readwrite').objectStore(KEYS);
  // Another tab may have created the key in the meantime; the first one wins.
  const existing = await done<CryptoKey | undefined>(store.get(KEY_ID));
  if (existing) return existing;
  await done(store.put(fresh, KEY_ID));
  return fresh;
}

const boundTo = (id: string, userId: string) => new TextEncoder().encode(`${userId}|${id}`);

export function saveOcrDetails(id: string, userId: string, details: OcrDetails): Promise<void> {
  return withDb(async (db) => {
    const key = await deviceKey(db);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const plain = new TextEncoder().encode(JSON.stringify(details));
    const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: boundTo(id, userId) }, key, plain);
    const row: StoredDetails = { id, userId, iv, data };
    await done(db.transaction(DETAILS, 'readwrite').objectStore(DETAILS).put(row));
  });
}

/** Details of every card this user scanned on this device, by certificate id. */
export function getOcrDetails(userId: string): Promise<Record<string, OcrDetails>> {
  return withDb(async (db) => {
    const rows = await done<StoredDetails[]>(db.transaction(DETAILS).objectStore(DETAILS).getAll());
    const own = rows.filter((row) => row.userId === userId);
    const result: Record<string, OcrDetails> = {};
    if (!own.length) return result;
    const key = await deviceKey(db);
    for (const row of own) {
      try {
        const plain = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: row.iv, additionalData: boundTo(row.id, userId) }, key, row.data
        );
        result[row.id] = JSON.parse(new TextDecoder().decode(plain));
      } catch (err) {
        console.warn('Could not decrypt the details of a scanned card', err);
      }
    }
    return result;
  });
}

export function deleteOcrDetails(id: string): Promise<void> {
  return withDb(async (db) => {
    await done(db.transaction(DETAILS, 'readwrite').objectStore(DETAILS).delete(id));
  });
}
