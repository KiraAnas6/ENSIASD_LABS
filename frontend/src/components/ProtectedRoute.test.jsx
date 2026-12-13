import { describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { clearToken } from "../helpers/tokenService";

import ProtectedRoute from "./ProtectedRoute";

// Test-only token: suitable for frontend decoding.
// This is not a signed token and cannot authenticate with Flask.
function storeTestToken(role, expired = false) {
  const now = Math.floor(Date.now() / 1000);

  const payload = {
    id: 1,
    name: "Test Account",
    role,
    exp: expired ? now - 60 : now + 3600,
  };

  const encode = (value) =>
    btoa(JSON.stringify(value))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

  const header = encode({ alg: "HS256", typ: "JWT" });

  localStorage.setItem(
    "token",
    `${header}.${encode(payload)}.test-signature`,
  );
}

function renderProtectedPage(allowedRoles = ["admin"]) {
  return render(
    <MemoryRouter initialEntries={["/restricted"]}>
      <Routes>
        <Route
          path="/login"
          element={<h1>Login page</h1>}
        />

        <Route
          path="/restricted"
          element={
            <ProtectedRoute allowedRoles={allowedRoles}>
              <h1>Protected content</h1>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ProtectedRoute", () => {
  it("redirects a logged-out visitor to Login", async () => {
    renderProtectedPage();

    expect(
      await screen.findByRole("heading", { name: "Login page" }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("heading", { name: "Protected content" }),
    ).not.toBeInTheDocument();
  });

  it("allows an admin to access an admin-only page", () => {
    storeTestToken("admin");

    renderProtectedPage(["admin"]);

    expect(
      screen.getByRole("heading", { name: "Protected content" }),
    ).toBeInTheDocument();
  });

  it("blocks a teacher from an admin-only page", () => {
    storeTestToken("user");

    renderProtectedPage(["admin"]);

    expect(
      screen.getByRole("heading", { name: "This page is restricted" }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("heading", { name: "Protected content" }),
    ).not.toBeInTheDocument();
  });

  it("allows a teacher to access a shared page", () => {
    storeTestToken("user");

    renderProtectedPage(["admin", "user"]);

    expect(
      screen.getByRole("heading", { name: "Protected content" }),
    ).toBeInTheDocument();
  });

  it("redirects an expired session to Login", async () => {
    storeTestToken("admin", true);

    renderProtectedPage();

    expect(
      await screen.findByRole("heading", { name: "Login page" }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("heading", { name: "Protected content" }),
    ).not.toBeInTheDocument();
  });

  it("handles a malformed token without crashing", async () => {
    localStorage.setItem("token", "not-a-valid-token");

    renderProtectedPage();

    expect(
      await screen.findByRole("heading", { name: "Login page" }),
    ).toBeInTheDocument();
  });

  it("rejects a role that only partially matches admin", () => {
    storeTestToken("ad");

    renderProtectedPage(["admin"]);

    expect(
      screen.getByRole("heading", { name: "This page is restricted" }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("heading", { name: "Protected content" }),
    ).not.toBeInTheDocument();
  });
});
describe("Session expiry while a page is open", () => {
  it("redirects when the token expires without another user action", () => {
    vi.useFakeTimers();

    let view;

    try {
      // Existing helper creates a token valid for one hour.
      storeTestToken("admin");
      view = renderProtectedPage(["admin"]);

      expect(
        screen.getByRole("heading", { name: "Protected content" }),
      ).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(60 * 60 * 1000 + 1);
      });

      expect(localStorage.getItem("token")).toBeNull();

      expect(
        screen.getByRole("heading", { name: "Login page" }),
      ).toBeInTheDocument();

      expect(
        screen.queryByRole("heading", { name: "Protected content" }),
      ).not.toBeInTheDocument();
    } finally {
      view?.unmount();
      vi.useRealTimers();
    }
  });

  it("redirects immediately when clearToken is called", async () => {
    storeTestToken("admin");
    renderProtectedPage(["admin"]);

    expect(
      screen.getByRole("heading", { name: "Protected content" }),
    ).toBeInTheDocument();

    act(() => {
      // This is also what the API interceptor does after a 401.
      clearToken();
    });

    expect(
      await screen.findByRole("heading", { name: "Login page" }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("heading", { name: "Protected content" }),
    ).not.toBeInTheDocument();
  });

  it("reacts to a logout notification from another tab", async () => {
    storeTestToken("admin");
    renderProtectedPage(["admin"]);

    const previousToken = localStorage.getItem("token");

    act(() => {
      // Simulate the storage change made by another tab.
      localStorage.removeItem("token");

      window.dispatchEvent(
        new StorageEvent("storage", {
          key: "token",
          oldValue: previousToken,
          newValue: null,
          storageArea: localStorage,
        }),
      );
    });

    expect(
      await screen.findByRole("heading", { name: "Login page" }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("heading", { name: "Protected content" }),
    ).not.toBeInTheDocument();
  });
});