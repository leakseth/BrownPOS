const CHANNEL_NAME = "brownpos_customer_display";
const STORAGE_KEY = "brownpos_customer_display_state";

let sharedChannel = null;

function getChannel() {
  if (typeof window === "undefined" || typeof window.BroadcastChannel === "undefined") {
    return null;
  }
  if (!sharedChannel) {
    sharedChannel = new window.BroadcastChannel(CHANNEL_NAME);
  }
  return sharedChannel;
}

export function publishCustomerDisplayState(state) {
  if (typeof window === "undefined") {
    return;
  }
  const envelope = {
    ...state,
    updatedAt: Date.now()
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
  } catch {
    // Ignore storage quota errors.
  }
  try {
    const channel = getChannel();
    channel?.postMessage(envelope);
  } catch {
    // Ignore BroadcastChannel errors.
  }
}

export function readCustomerDisplayState() {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function subscribeCustomerDisplay(onUpdate) {
  if (typeof window === "undefined") {
    return () => {};
  }

  let channel = null;
  const handleChannelMessage = (event) => {
    if (event?.data) {
      onUpdate(event.data);
    }
  };

  if (typeof window.BroadcastChannel !== "undefined") {
    channel = new window.BroadcastChannel(CHANNEL_NAME);
    channel.addEventListener("message", handleChannelMessage);
  }

  const handleStorage = (event) => {
    if (event.key !== STORAGE_KEY || !event.newValue) {
      return;
    }
    try {
      onUpdate(JSON.parse(event.newValue));
    } catch {
      // Ignore malformed storage data.
    }
  };

  window.addEventListener("storage", handleStorage);

  return () => {
    if (channel) {
      channel.removeEventListener("message", handleChannelMessage);
      channel.close();
    }
    window.removeEventListener("storage", handleStorage);
  };
}
