import { useEffect, useSyncExternalStore } from "react";
import { Navigate, useLocation } from "react-router-dom";

import Forbidden from "./Forbidden";

import {
  getToken,
  getTokenPayload,
  isTokenExpired,
  clearToken,
  subscribeToTokenChanges,
} from "../helpers/tokenService";

// Maximum safe delay for a browser timeout.
const MAX_TIMEOUT = 2147483647;

const ProtectedRoute = ({ allowedRoles = [], children }) => {
  const location = useLocation();

  // Re-render when the stored token changes.
  const token = useSyncExternalStore(
    subscribeToTokenChanges,
    getToken,
    () => null,
  );

  const payload = getTokenPayload();
  const expiresAt = payload?.exp * 1000;

  const validSession =
    Boolean(token) &&
    Boolean(payload) &&
    !isTokenExpired(payload);

  useEffect(() => {
    if (!token) return;

    let timer;

    const checkExpiration = () => {
      clearTimeout(timer);

      // An old timer must never clear a newer login token.
      if (getToken() !== token) return;

      const remaining = expiresAt - Date.now();

      if (!Number.isFinite(expiresAt) || remaining <= 0) {
        clearToken();
        return;
      }

      timer = window.setTimeout(
        checkExpiration,
        Math.min(remaining, MAX_TIMEOUT),
      );
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        checkExpiration();
      }
    };

    checkExpiration();

    // Recheck after returning to a background tab or waking the device.
    window.addEventListener("focus", checkExpiration);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", checkExpiration);
      document.removeEventListener(
        "visibilitychange",
        handleVisibility,
      );
    };
  }, [token, expiresAt]);

  if (!validSession) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  const allowed =
    Array.isArray(allowedRoles) &&
    allowedRoles.includes(payload.role);

  if (!allowed) {
    return <Forbidden />;
  }

  return children;
};

export default ProtectedRoute;