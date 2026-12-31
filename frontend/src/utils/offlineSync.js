import { saleApi } from "../api/saleApi";
import { getErrorMessage } from "./error";
import {
  getPendingOfflineSales,
  removePendingOfflineSale,
  updatePendingOfflineSale
} from "./offlineStore";

let syncInFlight = null;

export async function syncPendingOfflineSales() {
  if (syncInFlight) {
    return syncInFlight;
  }

  syncInFlight = (async () => {
    const queue = await getPendingOfflineSales();
    if (!queue.length) {
      return { syncedCount: 0, failedCount: 0, remaining: [] };
    }

    let syncedCount = 0;
    let failedCount = 0;

    for (const item of queue) {
      try {
        await saleApi.checkout(item.payload);
        await removePendingOfflineSale(item.localId);
        syncedCount += 1;
      } catch (error) {
        // Still offline / backend unreachable — stop early so queue order is preserved.
        if (!error?.response) {
          failedCount += 1;
          break;
        }

        const msg = getErrorMessage(error, "Sync failed.");
        const isClosedSessionError =
          item?.payload?.cashSessionId != null &&
          msg.toLowerCase().includes("cash session");

        // If the original cash session was closed before reconnecting, retry without cashSessionId
        // so the backend attaches to the cashier's currently open session (if any).
        if (isClosedSessionError) {
          try {
            await saleApi.checkout({ ...item.payload, cashSessionId: null });
            await removePendingOfflineSale(item.localId);
            syncedCount += 1;
            continue;
          } catch (retryError) {
            const retryMsg = getErrorMessage(retryError, msg);
            await updatePendingOfflineSale(item.localId, {
              status: "FAILED",
              lastError: retryMsg
            });
            failedCount += 1;
            continue;
          }
        }

        await updatePendingOfflineSale(item.localId, {
          status: "FAILED",
          lastError: msg
        });
        failedCount += 1;
      }
    }

    const remaining = await getPendingOfflineSales();
    return { syncedCount, failedCount, remaining };
  })();

  try {
    return await syncInFlight;
  } finally {
    syncInFlight = null;
  }
}
