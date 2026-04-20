import { useCallback, useEffect, useState, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { loadConfig, DEFAULT_CONFIG } from "./utilities/config";
import {
  setConversationId,
  selectChatState,
  setOpen,
  setIsSearchMode,
  setSelectedFilters,
} from "./store/chatSlice";
import { getSessionValue, setSessionValue } from "./utilities/storage";
import { v4 as uuidv4 } from "uuid";
import "./globals.css";
import { SearchUnifyChatbot } from "./components/SearchUnifyChatbot";

function App() {
  const dispatch = useDispatch();
  const { conversationId } = useSelector(selectChatState);
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const chatbotRef = useRef();

  const ensureConversationId = useCallback(() => {
    if (conversationId) return conversationId;
    const stored = getSessionValue("conversationId");
    if (stored) {
      dispatch(setConversationId(stored));
      return stored;
    }
    const generated = uuidv4();
    setSessionValue("conversationId", generated);
    dispatch(setConversationId(generated));
    return generated;
  }, [conversationId, dispatch]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const commandHandlers = {
      openTheChatWindow: (payload = {}) => {
        dispatch(setOpen(true));
        if (payload.label) {
          setConfig((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              brand: {
                ...(prev.brand || {}),
                name: payload.label,
              },
            };
          });
        }
      },
      closeTheChatWindow: () => dispatch(setOpen(false)),
      sendMessage: (payload = {}) => {
        dispatch(setOpen(true));
        dispatch(setIsSearchMode(false));
        const selected = config?.accessibility?.filters?.[payload.filter] || [];
        dispatch(setSelectedFilters(selected));
        if (chatbotRef.current?.sendMessage) {
          chatbotRef.current.sendMessage(payload.data || "", selected);
        }
      },
      switchToSearch: () => dispatch(setIsSearchMode(true)),
      switchToBot: () => dispatch(setIsSearchMode(false)),
    };

    const dispatchCommand = (command) => {
      if (!command?.type) return;
      const handler = commandHandlers[command.type];
      if (handler) {
        handler(command);
      }
    };

    const su = window.searchunify || {};
    su.commands = { ...(su.commands || {}), ...commandHandlers };
    su.dispatchCommand = dispatchCommand;
    window.searchunify = su;

    if (su.type) {
      dispatchCommand(su);
    }

    return () => {
      if (!window.searchunify) return;
      delete window.searchunify.dispatchCommand;
    };
  }, [config?.accessibility?.filters, dispatch]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (chatbotRef.current?.sendMessage) {
      window.sendMessage = chatbotRef.current.sendMessage;
      const su = window.searchunify || {};
      su.sendMessage = chatbotRef.current.sendMessage;
      window.searchunify = su;
    }
  }, [config]);

  useEffect(() => {
    ensureConversationId();
  }, [ensureConversationId]);

  useEffect(() => {
    const initializeConfig = async () => {
      try {
        const loadedConfig = await loadConfig();
        if (!loadedConfig) {
          throw new Error("Loaded config is null or undefined");
        }
        console.log("Loaded config:", loadedConfig);
        setConfig(loadedConfig);
      } catch (error) {
        setErrorMessage("Failed to initialize config");
        console.error("Failed to initialize config:", error);
        const loadedConfig = await loadConfig();
        setConfig(loadedConfig);
      } finally {
        setLoading(false);
      }
    };

    initializeConfig();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading chatbot...</p>
        </div>
      </div>
    );
  }

  if (!config) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-destructive mb-2">
            {errorMessage || "Failed to load chatbot configuration"}
          </p>
          <p className="text-muted-foreground text-sm">
            Please check your connection and try again
          </p>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-none">
      <SearchUnifyChatbot
        ref={chatbotRef}
        config={config}
        conversationId={conversationId}
      />
    </main>
  );
}

export default App;
