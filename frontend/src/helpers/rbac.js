// RBAC : ROLE BASED ACCESS CONTROL

import { getTokenPayload } from "./tokenService";

export function isAllowed(allowedRoles) {
    const role = getTokenPayload()?.role;
    if (allowedRoles.includes(role)) {
        return true
    }
    return false;
}

