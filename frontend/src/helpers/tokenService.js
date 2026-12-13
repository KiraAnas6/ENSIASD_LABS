const TOKEN_KEY = "token";
const TOKEN_CHANGED_EVENT = "ensiasd:token-changed";

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function getTokenPayload() {
  const token = getToken();

  if (!token) return null;

  try {
    const parts = token.split(".");

    if (parts.length !== 3 || !parts[1]) return null;

    const base64 = parts[1]
      .replace(/-/g, "+")
      .replace(/_/g, "/");

    const padded = base64.padEnd(
      Math.ceil(base64.length / 4) * 4,
      "=",
    );

    const bytes = Uint8Array.from(
      atob(padded),
      (character) => character.charCodeAt(0),
    );

    const payload = JSON.parse(new TextDecoder().decode(bytes));

    if (
      !payload ||
      typeof payload !== "object" ||
      Array.isArray(payload)
    ) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

function isTokenExpired(payload = getTokenPayload()) {
  const expiresAt = payload?.exp * 1000;

  if (
    typeof payload?.exp !== "number" ||
    !Number.isFinite(expiresAt)
  ) {
    return true;
  }

  return expiresAt <= Date.now();
}

function notifyTokenChanged() {
  window.dispatchEvent(new Event(TOKEN_CHANGED_EVENT));
}

function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  notifyTokenChanged();
}

function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
  notifyTokenChanged();
}

// Listen for changes in this tab and other browser tabs.
function subscribeToTokenChanges(callback) {
  const handleStorage = (event) => {
    if (
      event.storageArea === localStorage &&
      (event.key === TOKEN_KEY || event.key === null)
    ) {
      callback();
    }
  };

  window.addEventListener(TOKEN_CHANGED_EVENT, callback);
  window.addEventListener("storage", handleStorage);

  return () => {
    window.removeEventListener(TOKEN_CHANGED_EVENT, callback);
    window.removeEventListener("storage", handleStorage);
  };
}

export {
  getToken,
  getTokenPayload,
  isTokenExpired,
  clearToken,
  setToken,
  subscribeToTokenChanges,
};