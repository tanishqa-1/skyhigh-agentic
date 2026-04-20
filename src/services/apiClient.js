const normalizeBase = (base) =>
  typeof base === "string" ? base.replace(/\/+$/, "") : "";

const buildUrl = ({ url, baseUrl, endpoint, params }) => {
  if (url) return url;
  const normalizedBase = normalizeBase(baseUrl || "");
  const normalizedEndpoint =
    typeof endpoint === "string"
      ? endpoint.startsWith("/")
        ? endpoint
        : `/${endpoint}`
      : "";
  const built = `${normalizedBase}${normalizedEndpoint}`;
  if (!params || typeof params !== "object") {
    return built;
  }
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    search.append(key, String(value));
  });
  const query = search.toString();
  return query ? `${built}?${query}` : built;
};

export const apiRequest = async ({
  url,
  baseUrl,
  endpoint,
  method = "GET",
  data,
  params,
  headers = {},
  timeoutMs = 0,
  credentials = "omit",
  mode = "cors",
}) => {
  const targetUrl = buildUrl({ url, baseUrl, endpoint, params });

  const controller = timeoutMs ? new AbortController() : null;
  const signal = controller?.signal;
  if (controller && timeoutMs > 0) {
    setTimeout(() => controller.abort("timeout"), timeoutMs);
  }

  const isFormData =
    typeof FormData !== "undefined" && data instanceof FormData;
  const normalizedHeaders = isFormData
    ? headers
    : {
        "content-type": "application/json",
        ...headers,
      };

  const options = {
    method,
    headers: normalizedHeaders,
    credentials,
    mode,
    signal,
  };

  if (data !== undefined && data !== null) {
    options.body = isFormData ? data : JSON.stringify(data);
  }

  const response = await fetch(targetUrl, options);
  const contentType = response.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");

  const payload = isJson
    ? await response.json().catch(() => null)
    : await response.text();

  if (!response.ok) {
    const error = new Error(`Request failed with status ${response.status}`);
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return payload;
};

export default apiRequest;
