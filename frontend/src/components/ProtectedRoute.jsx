import { Navigate, useLocation } from "react-router-dom";

import Forbidden from "./Forbidden";
import {
  getToken,
  getTokenPayload,
  isTokenExpired,
} from "../helpers/tokenService";

const ProtectedRoute = ({ allowedRoles = [], children }) => {
  const location = useLocation();

  const token = getToken();
  const payload = getTokenPayload();

  const validSession =
    Boolean(token) &&
    Boolean(payload) &&
    !isTokenExpired(payload);

  // Missing, malformed or expired token.
  if (!validSession) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  // Authenticated, but not permitted to access this page.
  const allowed =
    Array.isArray(allowedRoles) &&
    allowedRoles.includes(payload.role);

  if (!allowed) {
    return <Forbidden />;
  }

  return children;
};

export default ProtectedRoute;