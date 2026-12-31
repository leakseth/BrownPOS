const DB_NAME = "brownpos_offline_db";
const DB_VERSION = 1;
const CACHE_STORE = "cache";
const PENDING_SALES_STORE = "pending_sales";

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      reject(new Error("IndexedDB is not supported in this browser."));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(CACHE_STORE)) {
        db.createObjectStore(CACHE_STORE, { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains(PENDING_SALES_STORE)) {
        db.createObjectStore(PENDING_SALES_STORE, {
          keyPath: "localId",
          autoIncrement: true
        });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Failed to open IndexedDB."));
  });
}

async function runTx(storeName, mode, operation) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let result;

    try {
      const req = operation(store);
      if (req && typeof req === "object" && "onsuccess" in req) {
        req.onsuccess = () => {
          result = req.result;
        };
        req.onerror = () => reject(req.error);
      } else {
        result = req;
      }
    } catch (err) {
      reject(err);
      return;
    }

    tx.oncomplete = () => {
      db.close();
      resolve(result);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error || new Error("IndexedDB transaction aborted."));
    };
  });
}

export async function saveOfflineCache(key, data) {
  try {
    await runTx(CACHE_STORE, "readwrite", (store) =>
      store.put({
        key,
        data,
        updatedAt: Date.now()
      })
    );
  } catch {
    // Gracefully ignore storage errors in restricted browsing modes.
  }
}

export async function loadOfflineCache(key, fallback = null) {
  try {
    const record = await runTx(CACHE_STORE, "readonly", (store) => store.get(key));
    return record ? record.data : fallback;
  } catch {
    return fallback;
  }
}

export async function enqueueOfflineSale(entry) {
  const record = {
    ...entry,
    status: "PENDING",
    lastError: "",
    createdAt: entry?.createdAt || new Date().toISOString()
  };
  const localId = await runTx(PENDING_SALES_STORE, "readwrite", (store) => store.add(record));
  return { ...record, localId };
}

export async function getPendingOfflineSales() {
  try {
    const rows = await runTx(PENDING_SALES_STORE, "readonly", (store) => store.getAll());
    return Array.isArray(rows) ? rows.sort((a, b) => (a.localId || 0) - (b.localId || 0)) : [];
  } catch {
    return [];
  }
}

export async function updatePendingOfflineSale(localId, patch) {
  const existing = await runTx(PENDING_SALES_STORE, "readonly", (store) => store.get(localId));
  if (!existing) {
    return null;
  }
  const updated = { ...existing, ...patch, localId };
  await runTx(PENDING_SALES_STORE, "readwrite", (store) => store.put(updated));
  return updated;
}

export async function removePendingOfflineSale(localId) {
  await runTx(PENDING_SALES_STORE, "readwrite", (store) => store.delete(localId));
}
