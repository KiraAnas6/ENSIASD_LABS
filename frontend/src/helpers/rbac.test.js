import { beforeEach, describe, expect, it, vi } from "vitest";

import { isAllowed } from "./rbac";
import { getTokenPayload } from "./tokenService";

vi.mock("./tokenService", () => ({
  getTokenPayload: vi.fn(),
}));

beforeEach(() => {
  vi.resetAllMocks();
});

describe("isAllowed", () => {
  it("allows an admin for an admin-only feature", () => {
    getTokenPayload.mockReturnValue({ role: "admin" });

    expect(isAllowed(["admin"])).toBe(true);
  });

  it("rejects a teacher for an admin-only feature", () => {
    getTokenPayload.mockReturnValue({ role: "user" });

    expect(isAllowed(["admin"])).toBe(false);
  });

  it("allows a teacher for a shared feature", () => {
    getTokenPayload.mockReturnValue({ role: "user" });

    expect(isAllowed(["admin", "user"])).toBe(true);
  });

  it("rejects a partial role match", () => {
    getTokenPayload.mockReturnValue({ role: "ad" });

    expect(isAllowed(["admin"])).toBe(false);
  });

  it("rejects an unknown role", () => {
    getTokenPayload.mockReturnValue({ role: "visitor" });

    expect(isAllowed(["admin", "user"])).toBe(false);
  });

  it("rejects access when there is no decoded user", () => {
    getTokenPayload.mockReturnValue(null);

    expect(isAllowed(["admin"])).toBe(false);
  });

  it("rejects access when the role is missing", () => {
    getTokenPayload.mockReturnValue({ id: 7 });

    expect(isAllowed(["admin"])).toBe(false);
  });

  it("rejects a string instead of a role array", () => {
    getTokenPayload.mockReturnValue({ role: "admin" });

    expect(isAllowed("admin")).toBe(false);
  });

  it("rejects access when no roles are allowed", () => {
    getTokenPayload.mockReturnValue({ role: "admin" });

    expect(isAllowed([])).toBe(false);
    expect(isAllowed()).toBe(false);
    expect(isAllowed(null)).toBe(false);
  });
});