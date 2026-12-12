import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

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