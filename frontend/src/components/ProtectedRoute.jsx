import { useNavigate } from "react-router-dom";
import { useEffect } from "react";
import Foridden from "./Forbidden"
import { getToken , getTokenPayload } from "../helpers/tokenService.js";
const ProtectedRoute = ({ allowedRoles, children }) => {
  const navigate = useNavigate();
  const token = getToken();
  // 1. Check if token exists at all. If not, stop here.
  if (!token) {
    // We use useEffect for navigation to avoid "side-effects during render"

    useEffect(() => {
      navigate("/login");
    }, [navigate]);
    return null; // Don't run any more code!
  }
  // 3. Role Check
  console.log(getTokenPayload().role)
  if (!allowedRoles.includes(getTokenPayload()?.role)) {
    return <Foridden />;
  }

  return (
    <div className="relative">
      {children}
    </div>
  );
};

export default ProtectedRoute;