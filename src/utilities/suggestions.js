import { getSessionValue } from "./storage";
import { apiRequest } from "../services/apiClient";

export const fetchSuggestions = async ({ config, history }) => {
  if (!config?.endpoints?.apiUrl || !config?.endpoints?.uid) {
    return [];
  }

  const apiBase = config.endpoints.apiUrl.replace(/\/+$/, "");
  const url = `${apiBase}/su-agent-suite/tex/api/suggestions?uid=${config.endpoints.uid}`;
  const payload = {
    chat_history: history.map((data) => ({
      content: data.content,
      messageId: data.messageId,
      role: data.role,
      createdAt: data.createdAt,
    })),
    chat_model: config.endpoints?.chatModel || "GPT-4 omni mini",
    chat_model_provider: config.endpoints?.chatModelProvider || "openai",
  };

  const data = await apiRequest({
    url,
    method: "POST",
    params: { uid: config.endpoints.uid },
    headers: {
      accept: "*/*",
      ...(config.endpoints?.headers || {}),
      authorization:
        getSessionValue("authToken") ||
        config.endpoints?.headers?.authorization ||
        "",
    },
    data: payload,
  });

  return data?.suggestions || [];
};
