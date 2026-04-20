import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createWebSocketClient } from "../utilities/websocketClient";

export const useWebSocket = (
  uid,
  wsUrl,
  headers,
  reconnect,
  onIncoming,
  resetSignal = 0,
) => {
  const clientRef = useRef(null);
  const mountedRef = useRef(false);
  const onIncomingRef = useRef(onIncoming);
  const [connected, setConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState("disconnected");
  const [typing, setTyping] = useState(false);
  const [isMock, setIsMock] = useState(!wsUrl);
  const [localResetKey, setLocalResetKey] = useState(0);

  const headersKey = useMemo(() => JSON.stringify(headers || {}), [headers]);
  const reconnectKey = useMemo(
    () => JSON.stringify(reconnect || {}),
    [reconnect],
  );

  useEffect(() => {
    onIncomingRef.current = onIncoming;
  }, [onIncoming]);

  const send = useCallback((payload) => {
    if (!clientRef.current) return false;
    try {
      return clientRef.current.send(payload);
    } catch (error) {
      console.warn("Send failed:", error);
      return false;
    }
  }, []);

  const resetConnection = useCallback(() => {
    if (clientRef.current) {
      clientRef.current.close();
    }
    setLocalResetKey((prev) => prev + 1);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    if (!wsUrl) {
      setIsMock(true);
      setConnected(false);
      setConnectionStatus("disconnected");
      return () => {
        mountedRef.current = false;
      };
    }

    setIsMock(false);
    setConnectionStatus("connecting");

    let urlString = wsUrl;
    const parsedHeaders = headersKey ? JSON.parse(headersKey) : undefined;
    const parsedReconnect = reconnectKey ? JSON.parse(reconnectKey) : undefined;
    try {
      const url = new URL(wsUrl);
      if (parsedHeaders) {
        Object.entries(parsedHeaders).forEach(([key, value]) => {
          if (value) url.searchParams.set(key, value);
        });
      }
      if (uid) url.searchParams.set("uid", uid);
      urlString = url.toString();
    } catch (error) {
      console.warn("Invalid WebSocket URL provided:", wsUrl, error);
    }

    const client = createWebSocketClient({
      url: urlString,
      options: parsedReconnect,
      onStatusChange: (status, payload) => {
        if (!mountedRef.current) return;
        if (status === "connected") {
          setConnected(true);
          setConnectionStatus("connected");
        } else if (status === "disconnected") {
          setConnected(false);
          const shouldRetry = payload && payload.code && payload.code !== 1000;
          setConnectionStatus(shouldRetry ? "retrying" : "disconnected");
          setTyping(false);
        } else if (status === "error") {
          setConnectionStatus("error");
        }
      },
      onMessage: (evt) => {
        if (!mountedRef.current) return;
        if (evt.type === "message") {
          setTyping(true);
        }
        if (evt.type === "messageEnd") {
          setTyping(false);
        }
        onIncomingRef.current?.(evt);
      },
    });

    clientRef.current = client;

    return () => {
      mountedRef.current = false;
      client?.close();
      clientRef.current = null;
    };
  }, [wsUrl, uid, headersKey, reconnectKey, resetSignal, localResetKey]);

  return {
    connected,
    connectionStatus,
    typing,
    send,
    isMock,
    resetConnection,
    setTyping,
  };
};
