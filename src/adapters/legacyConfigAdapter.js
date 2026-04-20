const getCookie = (name) => {
  if (typeof document === "undefined") return null;
  return (
    document.cookie
      .split("; ")
      .find((row) => row.startsWith(`${name}=`))
      ?.split("=")[1] || null
  );
};

const trimUrl = (url = "") => url.replace(/\/+$/, "");

const buildWsUrl = ({ baseUrl, uid, token, zendesk = {} }) => {
  if (!baseUrl || !uid) return "";
  const base = trimUrl(baseUrl).replace(/^https?:\/\//i, "");
  const params = new URLSearchParams({
    uid,
  });
  if (token) params.set("token", token);
  if (zendesk.zemail) params.set("zemail", zendesk.zemail);
  if (zendesk.zid) params.set("zid", zendesk.zid);
  return `wss://${base}/tex/ws/?${params.toString()}`;
};

const safeJsonParse = (value, fallback = {}) => {
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
};

export const hasLegacyConfig = () =>
  typeof window !== "undefined" &&
  (window.agenticConfiguration || window.agenticToken);

export const adaptLegacyConfig = (baseConfig = {}) => {
  if (!hasLegacyConfig()) return null;

  const agenticConfig = window.agenticConfiguration || {};
  const token =
    window.agenticToken ||
    agenticConfig.agentToken ||
    agenticConfig.token ||
    "";

  const uid = agenticConfig.agentUid || agenticConfig.uid || "";
  const apiUrl = trimUrl(agenticConfig.search || agenticConfig.apiUrl || "");

  const zendesk = safeJsonParse(agenticConfig.zendesk || "{}", {});

  const wsUrl =
    agenticConfig.wsUrl ||
    buildWsUrl({
      baseUrl: apiUrl,
      uid,
      token,
      zendesk,
    });

  const analyticsUrl =
    agenticConfig.analyticsUrl ||
    (apiUrl ? `${apiUrl}/tex/api/analytics/save-analytics` : "");

  const feedbackUrl =
    agenticConfig.feedbackUrl ||
    (apiUrl ? `${apiUrl}/tex/api/analytics/save-analytics` : "");

  const mergedBrand = {
    ...(baseConfig.brand || {}),
    ...(agenticConfig.brand || {}),
    name:
      agenticConfig.brand?.name ||
      agenticConfig.appTitle ||
      baseConfig.brand?.name,
    logoUrl: agenticConfig.brand?.logoUrl || baseConfig.brand?.logoUrl,
  };

  return {
    ...baseConfig,
    brand: mergedBrand,
    endpoints: {
      ...baseConfig.endpoints,
      apiUrl,
      uid,
      wsUrl,
      feedbackUrl,
      headers: {
        ...(baseConfig.endpoints?.headers || {}),
        ...(token ? { authorization: token } : {}),
      },
    },
    analytics: {
      ...(baseConfig.analytics || {}),
      enabled: true,
      uid,
      url: analyticsUrl,
    },
    behavior: {
      ...(baseConfig.behavior || {}),
      storageKey: agenticConfig.storageKey || baseConfig.behavior?.storageKey,
    },
    isOffline: false,
    local: false,
    legacy: {
      token,
      zendesk,
      sid: getCookie("_gz_sid") || getCookie("_gz_taid") || "",
    },
  };
};

export default adaptLegacyConfig;
