import ReconnectingWebSocket from "reconnecting-websocket";

const HEARTBEAT_INTERVAL_MS = 15000;
const DEFAULT_CONFIG = {
  maxRetries: 5,
  initialDelayMs: 500,
  maxDelayMs: 5000,
  backoffMultiplier: 1.5,
};

const normalizeOptions = (options = {}) => ({
  ...DEFAULT_CONFIG,
  ...options,
});

export const createWebSocketClient = ({
  url,
  onMessage,
  onStatusChange,
  options,
}) => {
  if (!url) {
    return {
      send: () => false,
      close: () => {},
    };
  }

  const normalized = normalizeOptions(options);
  let heartbeatTimer = null;
  const ws = new ReconnectingWebSocket(url, [], {
    connectionTimeout: normalized.connectionTimeout || 8000,
    maxRetries: normalized.maxRetries,
    maxReconnectionDelay: normalized.maxDelayMs,
    minReconnectionDelay: normalized.initialDelayMs,
    reconnectionDelayGrowFactor: normalized.backoffMultiplier,
    startClosed: false,
  });

  const startHeartbeat = () => {
    stopHeartbeat();
    heartbeatTimer = () => {
      if (ws?.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "heartbeat", ts: Date.now() }));
      }
    };
  };

  const stopHeartbeat = () => {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  };

  ws.addEventListener("open", () => {
    onStatusChange?.("connected");
  });

  ws.addEventListener("close", (event) => {
    onStatusChange?.("disconnected", event);
  });

  ws.addEventListener("error", (error) => {
    onStatusChange?.("error", error);
  });

  ws.addEventListener("message", (event) => {
    try {
      const payload = JSON.parse(event.data);
      onMessage?.(payload);
    } catch {
      onMessage?.({ type: "error", data: event.data });
    }
  });

  const send = (payload) => {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  };

  const close = () => {
    ws?.close(1000, "client_closed");
  };

  return { send, close };
};
