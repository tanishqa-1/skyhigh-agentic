const getCookieValue = (name) => {
  return (
    document.cookie
      .split("; ")
      .find((item) => item.trim().startsWith(`${name}=`))
      ?.split("=")[1]
      ?.trim() || null
  );
};

const getSessionIdFromCookies = () => {
  // Prefer the legacy sid used by the agentic widget, fall back to taid
  return getCookieValue("_gz_sid") || getCookieValue("_gz_taid") || null;
};

const generateSessionString = (stringLength) => {
  const now = new Date();

  // Generate a random string of specified length
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  let randomString = "";
  for (let i = 0; i < stringLength; i++) {
    randomString += letters.charAt(Math.floor(Math.random() * letters.length));
  }

  // Format the current date and time to match the format in Python
  const stripIsoSeparators = (value) =>
    value
      .replace(/-/g, "")
      .replace(/:/g, "")
      .replace(/\./g, "")
      .replace(/T/g, "")
      .replace(/Z/g, "");

  const dateTimeString = stripIsoSeparators(now.toISOString()).slice(0, 14); // e.g., "20231024090000"
  const milliseconds = String(now.getMilliseconds()).padStart(3, "0").slice(-2); // Last two digits of milliseconds
  return `${randomString}-${dateTimeString}${milliseconds}`;
};

function crypto(length = 16) {
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let token = "";

  for (let i = 0; i < length; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }

  return token;
}

const getAnalyticsSid = () => {
  if (typeof window !== "undefined") {
    const analyticsSid =
      window.Gz_SUVA_Analytics?.getsid?.() || getSessionIdFromCookies();
    if (analyticsSid) return analyticsSid;
  }
  return null;
};

export {
  getSessionIdFromCookies,
  generateSessionString,
  crypto,
  getAnalyticsSid,
};
