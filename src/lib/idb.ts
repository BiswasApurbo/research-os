/** Minimal IndexedDB key-value access for the two things too big for localStorage. */
const DB = "research-os";
const STORES = ["images", "backups"] as const;
type StoreName = (typeof STORES)[number];

let connection: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("This browser has no IndexedDB."));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Could not open browser storage."));
  }).catch((e) => {
    connection = null;
    throw e;
  });
  return connection;
}

async function run<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = fn(tx.objectStore(store));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error ?? new Error("Browser storage refused the write."));
  });
}

export const idb = {
  get: <T>(s: StoreName, key: string) => run<T | undefined>(s, "readonly", (o) => o.get(key)),
  put: (s: StoreName, key: string, value: unknown) => run(s, "readwrite", (o) => o.put(value, key)),
  delete: (s: StoreName, key: string) => run(s, "readwrite", (o) => o.delete(key)),
  keys: async (s: StoreName) => (await run(s, "readonly", (o) => o.getAllKeys())).map(String),
};
