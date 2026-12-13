import { getTokenPayload } from "./tokenService";

export function isAllowed(allowedRoles = []) {
  // Permissions must be supplied as an array.
  if (!Array.isArray(allowedRoles)) return false;

  const role = getTokenPayload()?.role;

  if (typeof role !== "string" || !role) return false;

  return allowedRoles.includes(role);
}