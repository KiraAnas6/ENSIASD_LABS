function getToken() {
  return localStorage.getItem("token");
}

function getTokenPayload() {
  const token = getToken();
  if (!token) return null;
  const payload = token.split(".")[1];
  return JSON.parse(atob(payload));
}
function clearToken() {
  localStorage.removeItem("token");
}

function setToken(token) {
  localStorage.setItem("token", token);
}

export { getToken, clearToken, setToken , getTokenPayload };
