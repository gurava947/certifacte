import { CertificateRecord } from '../types';
import { createInitialRecord, stripLegacySampleValues } from '../utils/defaultData';

const DB_NAME = 'CertificateManagerDB';
const DB_VERSION = 2;
const STORE_NAME = 'certificates';
const IMAGE_STORE_NAME = 'images';
const LAST_OUTPUT_KEY = 'lastCertificateId';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
        store.createIndex('createdAt', 'createdAt', { unique: false });
        store.createIndex('userId', 'userId', { unique: false });
      } else {
        const store = (event.target as IDBOpenDBRequest).transaction?.objectStore(STORE_NAME);
        if (store && !store.indexNames.contains('userId')) {
          store.createIndex('userId', 'userId', { unique: false });
        }
      }

      if (!db.objectStoreNames.contains(IMAGE_STORE_NAME)) {
        db.createObjectStore(IMAGE_STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = (event: Event) => {
      resolve((event.target as IDBOpenDBRequest).result);
    };

    request.onerror = (event: Event) => {
      reject((event.target as IDBOpenDBRequest).error || new Error('Failed to open IndexedDB'));
    };
  });
}

export const DRAFT_KEY_PREFIX = 'certificate_draft_';

export async function getAllCertificates(userId?: string): Promise<CertificateRecord[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.getAll();

    request.onsuccess = () => {
      let records = (request.result as CertificateRecord[]) || [];
      // Exclude temporary internal auto-save draft keys from public records list
      records = records.filter(r => !r.id.startsWith(DRAFT_KEY_PREFIX));
      // Filter by userId if specified
      if (userId) {
        records = records.filter(r => !r.userId || r.userId === userId);
      }
      // Sort newest first by updatedAt, fallback to createdAt
      records.sort((a, b) => {
        const timeA = new Date(a.updatedAt || a.createdAt || 0).getTime();
        const timeB = new Date(b.updatedAt || b.createdAt || 0).getTime();
        return timeB - timeA;
      });
      // Scrub any old "SAMPLE-0001"/"DEMO-0001" style sample values persisted before
      // the form inputs were fixed to start blank.
      records = records.map(stripLegacySampleValues);
      resolve(records);
    };

    request.onerror = () => {
      reject(request.error || new Error('Failed to retrieve certificates'));
    };
  });
}

export async function getCertificateById(id: string): Promise<CertificateRecord | null> {
  if (!id) return null;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(id);

    request.onsuccess = () => {
      const result = request.result as CertificateRecord | undefined;
      resolve(result ? stripLegacySampleValues(result) : null);
    };

    request.onerror = () => {
      reject(request.error || new Error(`Failed to get certificate with ID ${id}`));
    };
  });
}

/**
 * Saves a draft of the current certificate form state into IndexedDB
 */
export async function saveDraft(record: CertificateRecord, userId?: string): Promise<CertificateRecord> {
  const db = await openDB();
  const now = new Date().toISOString();
  const activeUserId = userId || record.userId || 'default';
  const draftId = `${DRAFT_KEY_PREFIX}${activeUserId}`;
  // Remember the real record id being edited (if any) so restoring this draft later
  // can update that same record instead of being mistaken for a brand-new one.
  const isAlreadyDraftId = Boolean(record.id && record.id.startsWith(DRAFT_KEY_PREFIX));
  const draftOriginalId = isAlreadyDraftId ? record.draftOriginalId : record.id;

  const draftToSave: CertificateRecord = {
    ...record,
    id: draftId,
    draftOriginalId,
    userId: activeUserId,
    createdAt: record.createdAt || now,
    updatedAt: now,
    status: 'Draft'
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.put(draftToSave);

    request.onsuccess = () => {
      resolve(draftToSave);
    };

    request.onerror = () => {
      reject(request.error || new Error('Failed to save draft to IndexedDB'));
    };
  });
}

/**
 * Retrieves the latest auto-saved draft for the user
 */
export async function getDraft(userId?: string): Promise<CertificateRecord | null> {
  const db = await openDB();
  const activeUserId = userId || 'default';
  const draftId = `${DRAFT_KEY_PREFIX}${activeUserId}`;

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(draftId);

    request.onsuccess = () => {
      resolve((request.result as CertificateRecord) || null);
    };

    request.onerror = () => {
      reject(request.error || new Error('Failed to retrieve draft from IndexedDB'));
    };
  });
}

/**
 * Deletes the auto-saved draft for the user (e.g. after successful save or discard)
 */
export async function deleteDraft(userId?: string): Promise<void> {
  const db = await openDB();
  const activeUserId = userId || 'default';
  const draftId = `${DRAFT_KEY_PREFIX}${activeUserId}`;

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.delete(draftId);

    request.onsuccess = () => {
      resolve();
    };

    request.onerror = () => {
      reject(request.error || new Error('Failed to delete draft from IndexedDB'));
    };
  });
}

export async function saveCertificate(record: CertificateRecord): Promise<CertificateRecord> {
  const db = await openDB();
  const now = new Date().toISOString();

  // If record has draft ID or no ID, assign a new real record ID
  const isDraftId = record.id && record.id.startsWith(DRAFT_KEY_PREFIX);
  const realId = (!record.id || isDraftId)
    ? (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `rec-${Date.now()}`)
    : record.id;

  const recordToSave: CertificateRecord = {
    ...record,
    id: realId,
    draftOriginalId: undefined,
    createdAt: record.createdAt || now,
    updatedAt: now,
    status: 'Saved'
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.put(recordToSave);

    request.onsuccess = async () => {
      setLastCertificateId(recordToSave.id, recordToSave.userId);
      // Clean up the draft in the background once officially saved
      try {
        if (recordToSave.userId) {
          await deleteDraft(recordToSave.userId);
        }
      } catch (err) {
        console.warn('Could not clear draft after saving:', err);
      }
      resolve(recordToSave);
    };

    request.onerror = () => {
      reject(request.error || new Error('Failed to save certificate to IndexedDB'));
    };
  });
}

export async function deleteCertificate(id: string, userId?: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.delete(id);

    request.onsuccess = () => {
      if (getLastCertificateId(userId) === id) {
        localStorage.removeItem(`${LAST_OUTPUT_KEY}_${userId || 'default'}`);
      }
      resolve();
    };

    request.onerror = () => {
      reject(request.error || new Error(`Failed to delete certificate ${id}`));
    };
  });
}

export function getLastCertificateId(userId?: string): string | null {
  try {
    return localStorage.getItem(`${LAST_OUTPUT_KEY}_${userId || 'default'}`) || localStorage.getItem(LAST_OUTPUT_KEY);
  } catch {
    return null;
  }
}

export function setLastCertificateId(id: string, userId?: string): void {
  try {
    localStorage.setItem(`${LAST_OUTPUT_KEY}_${userId || 'default'}`, id);
    localStorage.setItem(LAST_OUTPUT_KEY, id);
  } catch (err) {
    console.error('Failed to set last certificate ID in localStorage', err);
  }
}

/**
 * Initializes database and seeds with the default initial record for the user if empty
 */
export async function initializeDatabase(userId?: string): Promise<{ initialRecord: CertificateRecord; records: CertificateRecord[] }> {
  try {
    const records = await getAllCertificates(userId);
    if (records.length === 0) {
      const defaultRecord = createInitialRecord(userId);
      await saveCertificate(defaultRecord);
      setLastCertificateId(defaultRecord.id, userId);
      return {
        initialRecord: defaultRecord,
        records: [defaultRecord]
      };
    }

    const lastId = getLastCertificateId(userId);
    let currentRecord = records[0];
    if (lastId) {
      const found = records.find(r => r.id === lastId);
      if (found) currentRecord = found;
    }

    return {
      initialRecord: currentRecord,
      records
    };
  } catch (err) {
    console.error('Database initialization error:', err);
    const fallbackRecord = createInitialRecord(userId);
    return {
      initialRecord: fallbackRecord,
      records: [fallbackRecord]
    };
  }
}
