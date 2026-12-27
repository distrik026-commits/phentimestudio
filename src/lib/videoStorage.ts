const DB_NAME = 'phentime_studio_videos_v1';
const DB_VERSION = 1;
const STORE_NAME = 'original_videos';

interface StoredVideoRecord {
  projectId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  savedAt: string;
  blob: Blob;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'projectId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka penyimpanan video lokal.'));
  });
}

export async function saveOriginalVideo(projectId: string, file: File | Blob, fileName: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const record: StoredVideoRecord = {
      projectId,
      fileName,
      mimeType: file.type || 'video/mp4',
      sizeBytes: file.size,
      savedAt: new Date().toISOString(),
      blob: file,
    };
    const req = store.put(record);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('Gagal menyimpan video asli ke perangkat.'));
  });
}

export async function loadOriginalVideo(projectId: string): Promise<StoredVideoRecord | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(projectId);
    req.onsuccess = () => resolve((req.result as StoredVideoRecord) || null);
    req.onerror = () => reject(req.error || new Error('Gagal membaca video asli.'));
  });
}

export async function deleteOriginalVideo(projectId: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(projectId);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('Gagal menghapus video lokal.'));
  });
}

export async function getVideoStorageStats(): Promise<{ count: number; totalBytes: number; items: Array<{ projectId: string; fileName: string; sizeBytes: number; savedAt: string }> }> {
  try {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const records = (req.result as StoredVideoRecord[]) || [];
        let totalBytes = 0;
        const items = records.map((r) => {
          totalBytes += r.sizeBytes || 0;
          return {
            projectId: r.projectId,
            fileName: r.fileName,
            sizeBytes: r.sizeBytes,
            savedAt: r.savedAt,
          };
        });
        resolve({ count: records.length, totalBytes, items });
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return { count: 0, totalBytes: 0, items: [] };
  }
}
