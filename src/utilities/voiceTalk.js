import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

const PCM_SAMPLE_RATE = 24000;
const MIN_RECORDING_MS = 200;
const PRESS_DEBOUNCE_MS = 100;
const VOICE_STATES = {
  IDLE: "idle",
  CONNECTING: "connecting",
  READY: "ready",
  RECORDING: "recording",
  COMMITTING: "committing",
  RESPONDING: "responding",
  ERROR: "error",
};
let base64WarningEmitted = false;

const trimTrailingSlash = (value = "") => String(value).replace(/\/+$/, "");

const buildRealtimeWsUrl = ({ apiUrl = "", wsUrl = "", uid = "", token = "" }) => {
  const normalizedUid = String(uid || "").trim();
  if (!normalizedUid) {
    return "";
  }

  const normalizedToken = String(token || "").trim();
  const normalizedWsUrl = String(wsUrl || "").trim();

  if (normalizedWsUrl) {
    try {
      const parsed = new URL(normalizedWsUrl);
      const currentPath = parsed.pathname.replace(/\/+$/, "");
      const realtimePath = /\/tex\/ws(?:\/realtime)?$/.test(currentPath)
        ? currentPath.replace(/\/tex\/ws(?:\/realtime)?$/, "/tex/ws/realtime")
        : `${currentPath}/tex/ws/realtime`;
      parsed.pathname = realtimePath;

      const params = new URLSearchParams(parsed.search);
      params.set("uid", normalizedUid);
      if (normalizedToken) {
        params.set("token", normalizedToken);
      } else {
        params.delete("token");
      }
      parsed.search = params.toString();
      return parsed.toString();
    } catch {
      // Fall back to deriving from API URL when runtime wsUrl is malformed.
    }
  }

  const normalizedApiUrl = trimTrailingSlash(apiUrl);
  if (!normalizedApiUrl) {
    return "";
  }

  const apiWithSuite = normalizedApiUrl.includes("/su-agent-suite")
    ? normalizedApiUrl
    : `${normalizedApiUrl}/su-agent-suite`;
  const wsBase = apiWithSuite.startsWith("https://")
    ? apiWithSuite.replace(/^https:\/\//, "wss://")
    : apiWithSuite.replace(/^http:\/\//, "ws://");

  const params = new URLSearchParams();
  params.set("uid", normalizedUid);
  if (normalizedToken) {
    params.set("token", normalizedToken);
  }

  return `${wsBase}/tex/ws/realtime?${params.toString()}`;
};

const safeJsonParse = (s) => {
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
};

const int16ToBase64 = (int16Array) => {
  const u8 = new Uint8Array(int16Array.buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < u8.length; i += chunkSize) {
    binary += String.fromCharCode(...u8.subarray(i, i + chunkSize));
  }
  return btoa(binary);
};

const base64ToInt16 = (raw) => {
  if (!raw || typeof raw !== "string") return null;
  let base64 = raw.trim();
  const dataUriMatch = base64.match(/^data:[^;]+;base64,(.+)$/i);
  if (dataUriMatch && dataUriMatch[1]) {
    base64 = dataUriMatch[1];
  } else if (/^data:/i.test(base64)) {
    if (!base64WarningEmitted) {
      console.warn(
        "[voice] Ignoring malformed audio payload (invalid data URI)",
      );
      base64WarningEmitted = true;
    }
    return null;
  }
  if (!/^[A-Za-z0-9+/=]+$/.test(base64)) {
    if (!base64WarningEmitted) {
      console.warn("[voice] Ignoring malformed audio payload (invalid base64)");
      base64WarningEmitted = true;
    }
    return null;
  }

  try {
    const binary = atob(base64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Int16Array(bytes.buffer);
  } catch (err) {
    if (!base64WarningEmitted) {
      console.warn(
        "[voice] Failed to decode audio payload",
        err?.message || err,
      );
      base64WarningEmitted = true;
    }
    return null;
  }
};

const floatToInt16 = (float32) => {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return int16;
};

const downsampleBuffer = (buffer, inputSampleRate, targetSampleRate) => {
  if (!buffer || inputSampleRate === targetSampleRate) return buffer;
  if (inputSampleRate < targetSampleRate) return buffer;

  const ratio = inputSampleRate / targetSampleRate;
  const newLength = Math.round(buffer.length / ratio);
  const result = new Float32Array(newLength);

  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
      accum += buffer[i];
      count++;
    }
    result[offsetResult] = count ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
};

const GPTRealtimePanel = ({
  enabled = false,
  hideUI = false,
  pushToTalkActive = false,
  muted = false,
  onAssistantTranscript,
  onAssistantTranscriptDelta,
  onAssistantTranscriptDone,
  onUserTranscript,
  onStatusChange,
  onError,
  config,
}) => {
  const [status, setStatus] = useState(VOICE_STATES.IDLE);
  const [error, setError] = useState("");
  const [events, setEvents] = useState([]);
  const [assistantMessages, setAssistantMessages] = useState([]);
  const [liveTranscript, setLiveTranscript] = useState("");

  const wsRef = useRef(null);
  const micStreamRef = useRef(null);
  const inputAudioCtxRef = useRef(null);
  const inputSourceRef = useRef(null);
  const inputProcessorRef = useRef(null);
  const inputGainRef = useRef(null);
  const backendReadyRef = useRef(false);
  const outputAudioCtxRef = useRef(null);
  const outputNextPlayTimeRef = useRef(0);
  const transcriptContainerRef = useRef(null);
  const textBufferByResponseIdRef = useRef(new Map());
  const audioTranscriptByResponseIdRef = useRef(new Map());
  const userTranscriptByItemIdRef = useRef(new Map());
  const currentPlayingResponseIdRef = useRef(null);
  const currentPlayingItemIdRef = useRef(null);
  const audioStartTimeRef = useRef(0);
  const playingAudioSourcesRef = useRef([]);
  const responseInProgressRef = useRef(false);
  const sourcesByResponseIdRef = useRef(new Map());
  const pendingSourcesByToolCallIdRef = useRef(new Map());
  const transmitAudioRef = useRef(false);
  const previousPushToTalkStateRef = useRef(false);
  const manualDisconnectRef = useRef(false);
  const mutedRef = useRef(Boolean(muted));
  const statusRef = useRef(VOICE_STATES.IDLE);
  const recordingStartedAtRef = useRef(0);
  const bufferedSamplesRef = useRef(0);
  const lastPressTsRef = useRef(0);

  const authPayload = useMemo(
    () => ({
      uid: config?.endpoints?.uid,
      token: window.agenticToken || "",
    }),
    [config?.endpoints?.uid],
  );

  const logEvent = useCallback((type, payload) => {
    setEvents((prev) => {
      const next = prev.concat({ ts: new Date().toISOString(), type, payload });
      return next.slice(-200);
    });
  }, []);

  const addAssistantMessage = useCallback((text, sources = null) => {
    const messageText = String(text || "").trim();
    if (!messageText) {
      return;
    }
    setAssistantMessages((prev) =>
      prev.concat({ ts: new Date().toISOString(), text: messageText, sources }),
    );
  }, []);

  const emitError = useCallback(
    (message) => {
      const msg = String(message || "").trim();
      if (!msg) {
        return;
      }
      if (typeof onError === "function") {
        onError(msg);
      }
    },
    [onError],
  );

  const emitAssistantTranscript = useCallback(
    (text) => {
      const messageText = String(text || "").trim();
      if (!messageText) {
        return;
      }
      // When streaming callbacks are provided, the parent updates the in-progress
      // message itself. Avoid emitting a second "final" callback that would append
      // a duplicate message.
      if (
        typeof onAssistantTranscript === "function" &&
        typeof onAssistantTranscriptDelta !== "function" &&
        typeof onAssistantTranscriptDone !== "function"
      ) {
        onAssistantTranscript(messageText);
      }
    },
    [
      onAssistantTranscript,
      onAssistantTranscriptDelta,
      onAssistantTranscriptDone,
    ],
  );

  const emitAssistantTranscriptDelta = useCallback(
    (text, responseId, isFullText = true) => {
      const messageText = String(text || "");
      if (!messageText) {
        return;
      }
      if (typeof onAssistantTranscriptDelta === "function") {
        onAssistantTranscriptDelta({
          text: messageText,
          responseId: responseId || "unknown",
          isFullText,
        });
      }
    },
    [onAssistantTranscriptDelta],
  );

  const emitAssistantTranscriptDone = useCallback(
    (text, responseId, sources) => {
      const messageText = String(text || "").trim();
      if (!messageText) {
        return;
      }
      if (typeof onAssistantTranscriptDone === "function") {
        onAssistantTranscriptDone({
          text: messageText,
          responseId: responseId || "unknown",
          sources: Array.isArray(sources) ? sources : undefined,
        });
      }
    },
    [onAssistantTranscriptDone],
  );

  const sendEvent = useCallback((event) => {
    try {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== WebSocket.OPEN) {
        return;
      }
      ws.send(JSON.stringify({ type: "oai_event", event }));
    } catch {}
  }, []);

  const stopAllPlayback = useCallback(() => {
    try {
      for (const src of playingAudioSourcesRef.current) {
        src?.stop?.();
      }
    } catch {}
    playingAudioSourcesRef.current = [];
    outputNextPlayTimeRef.current = 0;
    currentPlayingResponseIdRef.current = null;
    currentPlayingItemIdRef.current = null;
    audioStartTimeRef.current = 0;
  }, []);

  const cancelAssistantResponse = useCallback(() => {
    sendEvent({ type: "response.cancel" });
    stopAllPlayback();
  }, [sendEvent, stopAllPlayback]);

  const transitionTo = useCallback((nextState) => {
    statusRef.current = nextState;
    setStatus(nextState);
  }, []);

  const startRecording = useCallback(() => {
    if (statusRef.current !== VOICE_STATES.READY) {
      return;
    }
    if (!backendReadyRef.current) {
      return;
    }
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      return;
    }

    bufferedSamplesRef.current = 0;
    recordingStartedAtRef.current = performance.now();
    userTranscriptByItemIdRef.current.clear();
    sendEvent({ type: "input_audio_buffer.clear" });
    transmitAudioRef.current = true;
    transitionTo(VOICE_STATES.RECORDING);
    logEvent("ptt", { stage: "recording_started" });
  }, [logEvent, sendEvent, transitionTo]);

  const stopRecordingAndCommit = useCallback(() => {
    if (statusRef.current !== VOICE_STATES.RECORDING) {
      return;
    }

    transmitAudioRef.current = false;
    const durationMs = Math.max(
      0,
      performance.now() - recordingStartedAtRef.current,
    );
    const hasBufferedAudio = bufferedSamplesRef.current > 0;

    logEvent("ptt", {
      stage: "release",
      durationMs,
      bufferedSamples: bufferedSamplesRef.current,
    });

    if (!hasBufferedAudio || durationMs < MIN_RECORDING_MS) {
      sendEvent({ type: "input_audio_buffer.clear" });
      bufferedSamplesRef.current = 0;
      recordingStartedAtRef.current = 0;
      transitionTo(VOICE_STATES.READY);
      logEvent("ptt", { stage: "discarded_short_or_empty" });
      return;
    }

    transitionTo(VOICE_STATES.COMMITTING);
    sendEvent({ type: "input_audio_buffer.commit" });
    sendEvent({ type: "response.create" });
    bufferedSamplesRef.current = 0;
    recordingStartedAtRef.current = 0;
    logEvent("ptt", { stage: "committed" });
  }, [logEvent, sendEvent, transitionTo]);

  const teardownInputPipeline = useCallback(() => {
    try {
      if (inputProcessorRef.current) {
        inputProcessorRef.current.onaudioprocess = null;
      }
      inputProcessorRef.current?.disconnect?.();
      inputSourceRef.current?.disconnect?.();
      inputGainRef.current?.disconnect?.();
    } catch {}
    try {
      micStreamRef.current?.getTracks?.().forEach((track) => track.stop());
    } catch {}
    try {
      inputAudioCtxRef.current?.close?.();
    } catch {}

    micStreamRef.current = null;
    inputAudioCtxRef.current = null;
    inputSourceRef.current = null;
    inputProcessorRef.current = null;
    inputGainRef.current = null;
    backendReadyRef.current = false;
    transmitAudioRef.current = false;
    previousPushToTalkStateRef.current = false;
    recordingStartedAtRef.current = 0;
    bufferedSamplesRef.current = 0;
  }, []);

  const ensureOutputAudioContext = useCallback(async () => {
    if (!outputAudioCtxRef.current) {
      outputAudioCtxRef.current = new (
        window.AudioContext || window.webkitAudioContext
      )({
        sampleRate: PCM_SAMPLE_RATE,
      });
      outputNextPlayTimeRef.current = 0;
    }

    if (outputAudioCtxRef.current.state === "suspended") {
      try {
        await outputAudioCtxRef.current.resume();
      } catch {}
    }

    return outputAudioCtxRef.current;
  }, []);

  const playOutputPcm16Base64 = useCallback(
    async (b64) => {
      if (!b64) return;
      if (mutedRef.current) return;
      const ctx = await ensureOutputAudioContext();
      const samples16 = base64ToInt16(b64);
      if (!samples16 || samples16.length === 0) return;

      const float32 = new Float32Array(samples16.length);
      for (let i = 0; i < samples16.length; i++) {
        float32[i] = samples16[i] / 0x8000;
      }

      const buffer = ctx.createBuffer(1, float32.length, PCM_SAMPLE_RATE);
      buffer.copyToChannel(float32, 0);

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);

      const now = ctx.currentTime;
      const startAt = Math.max(now, outputNextPlayTimeRef.current || 0);

      // Track when this audio chunk starts playing
      if (audioStartTimeRef.current === 0) {
        audioStartTimeRef.current = now;
      }

      // Track this source so we can stop it if interrupted
      playingAudioSourcesRef.current.push(src);

      // Remove from tracking when it ends
      src.onended = () => {
        const idx = playingAudioSourcesRef.current.indexOf(src);
        if (idx > -1) playingAudioSourcesRef.current.splice(idx, 1);
      };

      src.start(startAt);
      outputNextPlayTimeRef.current = startAt + buffer.duration;
    },
    [ensureOutputAudioContext],
  );

  const handleServerEvent = useCallback(
    async (evt) => {
      if (!evt?.type) return;

      logEvent("server_event_all", { type: evt.type });

      if (evt.type === "error") {
        const errorCode = evt?.error?.code || "";
        if (errorCode === "input_audio_buffer_commit_empty") {
          // Common quick-tap case: commit requested before any frames were appended.
          // Treat as no-op and recover to READY without showing user-facing errors.
          transitionTo(VOICE_STATES.READY);
          logEvent("ptt", { stage: "empty_commit_ignored" });
          return;
        }
        const msg = evt?.error?.message || evt?.message || "Realtime error";
        emitError(msg);
        transitionTo(VOICE_STATES.ERROR);
        return;
      }

      // Track response creation
      if (evt.type === "response.created" && evt.response?.id) {
        currentPlayingResponseIdRef.current = evt.response.id;
        responseInProgressRef.current = true;
        transitionTo(VOICE_STATES.RESPONDING);

        const toolCallId = evt.response?.metadata?.tool_call_id;
        if (
          toolCallId &&
          pendingSourcesByToolCallIdRef.current.has(toolCallId)
        ) {
          const sources = pendingSourcesByToolCallIdRef.current.get(toolCallId);
          sourcesByResponseIdRef.current.set(evt.response.id, sources);
          pendingSourcesByToolCallIdRef.current.delete(toolCallId);
          logEvent("sources_attached", {
            responseId: evt.response.id,
            toolCallId,
            count: Array.isArray(sources) ? sources.length : 0,
          });
        } else if (
          !toolCallId &&
          pendingSourcesByToolCallIdRef.current.size === 1
        ) {
          // Fallback: some server event variants may not echo response.metadata on response.created.
          // If we only have one pending sources batch, attach it to this response.
          const [onlyToolCallId, onlySources] =
            pendingSourcesByToolCallIdRef.current.entries().next().value;
          sourcesByResponseIdRef.current.set(evt.response.id, onlySources);
          pendingSourcesByToolCallIdRef.current.delete(onlyToolCallId);
          logEvent("sources_attached_fallback", {
            responseId: evt.response.id,
            toolCallId: onlyToolCallId,
            count: Array.isArray(onlySources) ? onlySources.length : 0,
          });
        }
      }

      // Track output item creation (to get item_id for truncation)
      if (evt.type === "response.output_item.added" && evt.item?.id) {
        currentPlayingItemIdRef.current = evt.item.id;
        audioStartTimeRef.current = 0; // Reset audio start time for new item
      }

      // Clear tracking when response is done
      if (evt.type === "response.done" || evt.type === "response.cancelled") {
        currentPlayingResponseIdRef.current = null;
        currentPlayingItemIdRef.current = null;
        audioStartTimeRef.current = 0;
        responseInProgressRef.current = false;
        if (enabled) {
          transitionTo(VOICE_STATES.READY);
        }
      }

      // Play PCM audio chunks emitted by Realtime.
      if (
        (evt.type === "response.output_audio.delta" ||
          evt.type === "response.audio.delta") &&
        typeof evt?.delta === "string"
      ) {
        playOutputPcm16Base64(evt.delta);
        return;
      }

      // User speech transcription
      if (
        evt.type === "conversation.item.input_audio_transcription.delta" &&
        typeof evt?.delta === "string"
      ) {
        const itemId = evt.item_id || "unknown";
        const prev = userTranscriptByItemIdRef.current.get(itemId) || "";
        const next = prev + evt.delta;
        userTranscriptByItemIdRef.current.set(itemId, next);
        return;
      }

      if (
        evt.type === "conversation.item.input_audio_transcription.completed" &&
        typeof evt?.transcript === "string"
      ) {
        const itemId = evt.item_id || "unknown";
        userTranscriptByItemIdRef.current.set(itemId, evt.transcript);

        if (typeof onUserTranscript === "function") {
          const userText = evt.transcript.trim();
          if (userText) {
            onUserTranscript(userText, true);
          }
        }

        // VAD with create_response: true handles response triggering automatically on backend.

        return;
      }

      // Assistant transcript streaming
      const responseId = evt.response_id || evt?.response?.id || "unknown";

      const isAudioTranscriptDelta =
        evt.type === "response.output_audio_transcript.delta" ||
        evt.type === "response.audio_transcript.delta" ||
        evt.type === "response.audio_transcript.partial";

      const isAudioTranscriptDone =
        evt.type === "response.output_audio_transcript.done" ||
        evt.type === "response.audio_transcript.done";

      const isTextDelta =
        evt.type === "response.output_text.delta" ||
        evt.type === "response.text.delta";
      const isTextDone =
        evt.type === "response.output_text.done" ||
        evt.type === "response.text.done";

      if (isAudioTranscriptDelta) {
        const delta = evt.delta || evt.text || "";
        const prev =
          audioTranscriptByResponseIdRef.current.get(responseId) || "";
        const next = prev + delta;
        audioTranscriptByResponseIdRef.current.set(responseId, next);
        if (!hideUI) setLiveTranscript(next);
        emitAssistantTranscriptDelta(delta, responseId, false);
        return;
      }

      if (isAudioTranscriptDone) {
        const transcript = String(
          audioTranscriptByResponseIdRef.current.get(responseId) || "",
        ).trim();
        audioTranscriptByResponseIdRef.current.delete(responseId);
        if (!hideUI) setLiveTranscript("");
        if (transcript) {
          const sources =
            sourcesByResponseIdRef.current.get(responseId) || null;
          addAssistantMessage(transcript, sources);
          emitAssistantTranscript(transcript);
          emitAssistantTranscriptDone(transcript, responseId, sources);
        }
        return;
      }

      if (isTextDelta) {
        const delta = evt.delta || evt.text || "";
        const prev = textBufferByResponseIdRef.current.get(responseId) || "";
        const next = prev + delta;
        textBufferByResponseIdRef.current.set(responseId, next);
        emitAssistantTranscriptDelta(delta, responseId, false);
        return;
      }

      if (isTextDone) {
        const text = String(
          textBufferByResponseIdRef.current.get(responseId) || "",
        ).trim();
        textBufferByResponseIdRef.current.delete(responseId);
        if (text) {
          const sources =
            sourcesByResponseIdRef.current.get(responseId) || null;
          addAssistantMessage(text, sources);
          emitAssistantTranscript(text);
          emitAssistantTranscriptDone(text, responseId, sources);
        }
        return;
      }

      logEvent("server_event", evt);
    },
    [
      addAssistantMessage,
      emitAssistantTranscript,
      emitAssistantTranscriptDelta,
      emitAssistantTranscriptDone,
      emitError,
      hideUI,
      logEvent,
      onUserTranscript,
      playOutputPcm16Base64,
      transitionTo,
      enabled,
    ],
  );

  const connect = useCallback(async () => {
    setError("");
    transitionTo(VOICE_STATES.CONNECTING);
    manualDisconnectRef.current = false;

    try {
      const wsUrl = buildRealtimeWsUrl({
        apiUrl: config?.endpoints?.apiUrl,
        wsUrl: config?.endpoints?.wsUrl,
        uid: authPayload.uid,
        token: authPayload.token,
      });
      if (!wsUrl) {
        throw new Error("Realtime websocket URL is missing");
      }
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;
      backendReadyRef.current = false;

      const startMicStreaming = async () => {
        if (backendReadyRef.current !== true) {
          return;
        }
        if (inputAudioCtxRef.current || inputProcessorRef.current) {
          return;
        }
        let mic;
        try {
          mic = await navigator.mediaDevices.getUserMedia({
            audio: {
              channelCount: 1,
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          });
        } catch (micError) {
          const errorName = micError?.name || "";
          const message =
            errorName === "NotAllowedError" || errorName === "SecurityError"
              ? "Microphone permission is required."
              : errorName === "NotFoundError"
                ? "No microphone found."
                : "Unable to access microphone.";
          setError(message);
          transitionTo(VOICE_STATES.ERROR);
          emitError(message);
          return;
        }
        micStreamRef.current = mic;

        const audioCtx = new (
          window.AudioContext || window.webkitAudioContext
        )();
        inputAudioCtxRef.current = audioCtx;

        if (audioCtx.state === "suspended") {
          try {
            await audioCtx.resume();
          } catch {}
        }

        const source = audioCtx.createMediaStreamSource(mic);
        inputSourceRef.current = source;

        const gain = audioCtx.createGain();
        gain.gain.value = 0;
        inputGainRef.current = gain;

        const processor = audioCtx.createScriptProcessor(4096, 1, 1);
        inputProcessorRef.current = processor;

        processor.onaudioprocess = (e) => {
          if (!transmitAudioRef.current) return;
          if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN)
            return;
          const ch0 = e.inputBuffer.getChannelData(0);
          const downsampled = downsampleBuffer(
            ch0,
            audioCtx.sampleRate,
            PCM_SAMPLE_RATE,
          );
          const pcm16 = floatToInt16(downsampled);
          bufferedSamplesRef.current += pcm16.length;
          const b64 = int16ToBase64(pcm16);
          wsRef.current.send(
            JSON.stringify({
              type: "oai_event",
              event: { type: "input_audio_buffer.append", audio: b64 },
            }),
          );
        };

        source.connect(processor);
        processor.connect(gain);
        gain.connect(audioCtx.destination);

        logEvent("client", {
          type: "mic_streaming_started",
          inputSampleRate: audioCtx.sampleRate,
        });
      };

      ws.addEventListener("open", async () => {
        logEvent("client", { type: "backend_ws_open" });
        logEvent("client", { type: "ws_open_waiting_backend_ready" });
      });

      ws.addEventListener("message", (e) => {
        const msg = safeJsonParse(e.data);
        if (!msg) return;

        if (msg.type === "backend.ready") {
          backendReadyRef.current = true;
          logEvent("client", { type: "backend_ready", payload: msg.data });
          startMicStreaming();
          transitionTo(VOICE_STATES.READY);
          return;
        }

        if (msg.type === "sources" && Array.isArray(msg.data)) {
          const toolCallId = msg.messageId || "unknown";
          pendingSourcesByToolCallIdRef.current.set(toolCallId, msg.data);
          logEvent("sources_received", { count: msg.data.length, toolCallId });
          return;
        }

        if (msg.type === "oai_event" && msg.event) {
          handleServerEvent(msg.event);
          return;
        }

        if (msg.type === "error") {
          const m = msg?.error?.message || "Backend WS error";
          logEvent("server_error", msg);
          emitError(m);
          return;
        }

        if (msg.type === "backend.error") {
          const m = msg?.error?.message || "Backend error";
          logEvent("server_error", msg);
          emitError(m);
        }
      });

      ws.addEventListener("close", () => {
        logEvent("client", { type: "backend_ws_closed" });
        teardownInputPipeline();
        if (!manualDisconnectRef.current) {
          setError("");
          transitionTo(VOICE_STATES.IDLE);
        }
      });

      ws.addEventListener("error", () => {
        logEvent("client", { type: "backend_ws_error" });
      });
    } catch (e) {
      transitionTo(VOICE_STATES.ERROR);
      const msg = e?.message || "Failed to connect";
      setError(msg);
      emitError(msg);
    }
  }, [
    authPayload,
    config?.endpoints?.apiUrl,
    config?.endpoints?.wsUrl,
    emitError,
    handleServerEvent,
    logEvent,
    teardownInputPipeline,
    transitionTo,
  ]);

  const disconnect = useCallback(() => {
    manualDisconnectRef.current = true;
    try {
      wsRef.current?.close();
    } catch {}
    teardownInputPipeline();
    try {
      outputAudioCtxRef.current?.close?.();
    } catch {}

    wsRef.current = null;
    outputAudioCtxRef.current = null;
    outputNextPlayTimeRef.current = 0;
    userTranscriptByItemIdRef.current.clear();
    stopAllPlayback();

    transitionTo(VOICE_STATES.IDLE);
    setLiveTranscript("");
    setError("");
    logEvent("client", { type: "disconnected" });
  }, [logEvent, teardownInputPipeline, transitionTo, stopAllPlayback]);

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  useEffect(() => {
    if (typeof onStatusChange === "function") {
      onStatusChange(status);
    }
  }, [onStatusChange, status]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    mutedRef.current = Boolean(muted);
    if (mutedRef.current) {
      stopAllPlayback();
    }
  }, [muted, stopAllPlayback]);

  useEffect(() => {
    if (enabled) {
      if (status === VOICE_STATES.IDLE) {
        connect();
      }
      return;
    }

    if (!enabled && status !== VOICE_STATES.IDLE) {
      disconnect();
    }
  }, [connect, disconnect, enabled, status]);

  useEffect(() => {
    if (!enabled) {
      transmitAudioRef.current = false;
      previousPushToTalkStateRef.current = false;
      return;
    }

    const isActive = Boolean(pushToTalkActive);
    if (isActive === previousPushToTalkStateRef.current) {
      return;
    }
    previousPushToTalkStateRef.current = isActive;

    if (isActive) {
      const now = performance.now();
      if (now - lastPressTsRef.current < PRESS_DEBOUNCE_MS) {
        logEvent("ptt", { stage: "debounced_press_ignored" });
        return;
      }
      lastPressTsRef.current = now;

      if (statusRef.current === VOICE_STATES.RESPONDING) {
        cancelAssistantResponse();
        transitionTo(VOICE_STATES.READY);
      }

      logEvent("ptt", { stage: "press" });
      startRecording();
      return;
    }

    stopRecordingAndCommit();
  }, [
    cancelAssistantResponse,
    enabled,
    logEvent,
    pushToTalkActive,
    startRecording,
    stopRecordingAndCommit,
    transitionTo,
  ]);

  useEffect(() => {
    const el = transcriptContainerRef.current;
    if (!el) {
      return;
    }
    el.scrollTop = el.scrollHeight;
  }, [assistantMessages, liveTranscript, status]);

  if (hideUI) {
    return null;
  }

  return (
    <div
      className="agentic__d-flex agentic__flex-column agentic__w-100 agentic__p-20"
      style={{ gap: 12 }}
    >
      <div
        className="agentic__d-flex agentic__align-item agentic__justify-content-space-between agentic__mb-15"
        style={{ marginBottom: 0 }}
      >
        <div>
          <h2 style={{ margin: 0 }}>GPT Realtime</h2>
          <div style={{ fontSize: 12, opacity: 0.8 }}>Status: {status}</div>
        </div>
        {status !== VOICE_STATES.IDLE && status !== VOICE_STATES.CONNECTING ? (
          <button className="agentic__btn" onClick={disconnect}>
            Disconnect
          </button>
        ) : (
          <button
            className="agentic__btn"
            onClick={connect}
            disabled={status === VOICE_STATES.CONNECTING}
          >
            {status === VOICE_STATES.CONNECTING ? "Connecting…" : "Connect"}
          </button>
        )}
      </div>

      {error ? (
        <div
          className="agentic__mb-10"
          style={{ color: "inherit", marginBottom: 0 }}
        >
          {error}
        </div>
      ) : null}

      <div
        ref={transcriptContainerRef}
        className="agentic__flex-1 agentic__conversational-ai-sources-list"
        style={{
          overflow: "auto",
          padding: 12,
        }}
      >
        {assistantMessages.length === 0 && !liveTranscript ? (
          <div style={{ opacity: 0.8, fontSize: 14 }}>
            {status === VOICE_STATES.READY
              ? "Start speaking — I’ll show only the agent text here."
              : "Click Connect to start."}
          </div>
        ) : null}

        {assistantMessages.map((m, idx) => (
          <div key={`${m.ts}-${idx}`} style={{ marginBottom: 10 }}>
            <div
              style={{
                fontSize: 14,
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
              }}
            >
              {m.text}
            </div>
          </div>
        ))}

        {liveTranscript ? (
          <div style={{ marginTop: 8, opacity: 0.9 }}>
            <div
              style={{
                fontSize: 14,
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
              }}
            >
              {liveTranscript}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

export default GPTRealtimePanel;
