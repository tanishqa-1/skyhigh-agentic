import { setSessionValue } from "./storage";

export const fetchToken = async (url) => {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const html = await response.text();

    // ✅ Use browser-native DOMParser instead of jsdom
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");

    const scripts = doc.getElementsByTagName("script") || [];

    for (const s of scripts) {
      const src = s.getAttribute("src");
      if (!src) continue;

      if (src.includes("index.js")) {
        try {
          const urlObj = new URL(src, url);
          const q = urlObj.searchParams.get("q");
          if (q) {
            const token = decodeURIComponent(q);
            setSessionValue("authToken", token);
            return token;
          }
        } catch (e) {
          const m = src.match(/[?&]q=([^&]+)/);
          if (m && m[1]) {
            const token = decodeURIComponent(m[1]);
            setSessionValue("authToken", token);
            return token;
          }
        }
      }
    }

    return null;
  } catch (error) {
    console.error("Error fetching token:", error);
    return null;
  }
};
