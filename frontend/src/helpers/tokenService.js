function getToken() {
  return localStorage.getItem("token");
}

function getTokenPayload() {
  const token = getToken();

  if (!token) return null;

  try {
    const parts = token.split(".");

    if (parts.length !== 3 || !parts[1]) return null;

    // JWT uses Base64URL rather than standard Base64.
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
  if (
    !payload ||
    typeof payload.exp !== "number" ||
    !Number.isFinite(payload.exp)
  ) {
    return true;
  }

  return payload.exp * 1000 <= Date.now();
}

function clearToken() {
  localStorage.removeItem("token");
}

function setToken(token) {
  localStorage.setItem("token", token);
}

export {
  getToken,
  getTokenPayload,
  isTokenExpired,
  clearToken,
  setToken,
};