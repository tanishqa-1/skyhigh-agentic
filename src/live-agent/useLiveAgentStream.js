import { useEffect, useRef } from "react";

/**
 * Streams live agent messages from Salesforce endpoint.
 * Mirrors the legacy Agentic Suite behavior to keep live agent handover intact.
 */
export const useLiveAgentStream = ({
  start,
  apiBase,
  token,
  orgDetails,
  onMessage,
  onTyping,
  onStreamEnd,
}) => {
  const abortControllerRef = useRef(null);
  const isStreamingRef = useRef(false);

  useEffect(() => {
    if (!start || isStreamingRef.current || !apiBase || !token)
      return undefined;

    isStreamingRef.current = true;
    const url = `${apiBase.replace(/\/+$/, "")}/tex/api/chat/SFliveAgentMessages`;
    const headers = new Headers({
      authorization: `Bearer ${token}`,
      "sf-org-details": JSON.stringify(orgDetails || {}),
    });

    abortControllerRef.current = new AbortController();

    const fetchStream = async () => {
      try {
        const response = await fetch(url, {
          method: "GET",
          headers,
          signal: abortControllerRef.current.signal,
        });

        if (!response.ok || !response.body) {
          console.error("Failed to connect to live agent stream");
          isStreamingRef.current = false;
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buffer = "";

        const processChunk = async ({ done, value }) => {
          if (done) {
            isStreamingRef.current = false;
            return;
          }

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (!line.trim() || !line.startsWith("data:")) continue;
            try {
              const payload = JSON.parse(line.slice(5).trim());

              if (payload?.streamStop) {
                onStreamEnd?.(payload);
                abortControllerRef.current?.abort();
                isStreamingRef.current = false;
                return;
              }

              if (payload?.typingStart) {
                onTyping?.(true, payload);
              } else if (payload?.typingStop) {
                onTyping?.(false, payload);
              } else if (onMessage) {
                onMessage(payload);
              }
            } catch (error) {
              console.warn("Live agent stream JSON parse error:", error);
            }
          }

          const next = await reader.read();
          processChunk(next);
        };

        const first = await reader.read();
        processChunk(first);
      } catch (error) {
        if (error.name !== "AbortError") {
          console.error("Live agent stream error:", error);
        }
        isStreamingRef.current = false;
      }
    };

    fetchStream();

    return () => {
      abortControllerRef.current?.abort();
      isStreamingRef.current = false;
    };
  }, [apiBase, onMessage, onStreamEnd, onTyping, start, token, orgDetails]);
};

export default useLiveAgentStream;
