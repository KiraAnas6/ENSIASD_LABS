import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import Login from "./Login";
import api from "../api";

// Mock the network only.
// Login and the token-storage helper remain real.
vi.mock("../api", () => ({
  default: {
    post: vi.fn(),
  },
}));

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={["/login"]}>
      <Routes>
        <Route path="/login" element={<Login />} />

        <Route
          path="/classrooms"
          element={<h1>Classrooms destination</h1>}
        />

        <Route
          path="/"
          element={<h1>Home destination</h1>}
        />
      </Routes>
    </MemoryRouter>,
  );
}

async function fillLogin(user) {
  await user.type(
    screen.getByLabelText("Email address"),
    "teacher@example.com",
  );

  await user.type(
    screen.getByLabelText("Password", { exact: true }),
    "example-password",
  );
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe("Login", () => {
  it("stores the token and opens Classrooms after successful login", async () => {
    const user = userEvent.setup();

    api.post.mockResolvedValueOnce({
      status: 200,
      data: { token: "test-access-token" },
    });

    renderLogin();
    await fillLogin(user);

    await user.click(
      screen.getByRole("button", { name: "Sign in", exact: true }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "Classrooms destination",
      }),
    ).toBeInTheDocument();

   expect(api.post).toHaveBeenCalledWith(
  "/auth/login",
  {
    email: "teacher@example.com",
    password: "example-password",
  },
  { skipErrorToast: true },
);
    expect(localStorage.getItem("token")).toBe("test-access-token");
  });

  it("shows the server error when credentials are rejected", async () => {
    const user = userEvent.setup();

    api.post.mockRejectedValueOnce({
      response: {
        status: 401,
        data: {
          error: "Invalid credentials or inactive account",
        },
      },
    });

    renderLogin();
    await fillLogin(user);

    await user.click(
      screen.getByRole("button", { name: "Sign in", exact: true }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid credentials or inactive account",
    );

    expect(localStorage.getItem("token")).toBeNull();

    expect(
      screen.queryByRole("heading", {
        name: "Classrooms destination",
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Sign in", exact: true }),
    ).toBeEnabled();
  });

  it("shows a connection error when the server cannot be reached", async () => {
    const user = userEvent.setup();

    api.post.mockRejectedValueOnce(new Error("Network Error"));

    renderLogin();
    await fillLogin(user);

    await user.click(
      screen.getByRole("button", { name: "Sign in", exact: true }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to reach the server",
    );

    expect(localStorage.getItem("token")).toBeNull();
  });

  it("stays on Login if a successful response contains no token", async () => {
    const user = userEvent.setup();

    api.post.mockResolvedValueOnce({
      status: 200,
      data: {},
    });

    renderLogin();
    await fillLogin(user);

    await user.click(
      screen.getByRole("button", { name: "Sign in", exact: true }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Login could not be completed",
    );

    expect(localStorage.getItem("token")).toBeNull();

    expect(
      screen.queryByRole("heading", {
        name: "Classrooms destination",
      }),
    ).not.toBeInTheDocument();
  });

  it("shows and hides the password without submitting the form", async () => {
    const user = userEvent.setup();

    renderLogin();

    const passwordInput = screen.getByLabelText("Password", {
      exact: true,
    });

    await user.type(passwordInput, "example-password");

    expect(passwordInput).toHaveAttribute("type", "password");

    await user.click(
      screen.getByRole("button", { name: "Show password" }),
    );

    expect(passwordInput).toHaveAttribute("type", "text");
    expect(passwordInput).toHaveValue("example-password");

    await user.click(
      screen.getByRole("button", { name: "Hide password" }),
    );

    expect(passwordInput).toHaveAttribute("type", "password");
    expect(api.post).not.toHaveBeenCalled();
  });

  it("does not submit when required fields are empty", async () => {
    const user = userEvent.setup();

    renderLogin();

    await user.click(
      screen.getByRole("button", { name: "Sign in", exact: true }),
    );

    expect(screen.getByLabelText("Email address")).toBeInvalid();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("prevents another submission while login is pending", async () => {
    const user = userEvent.setup();

    let resolveRequest;

    api.post.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        }),
    );

    renderLogin();
    await fillLogin(user);

    await user.click(
      screen.getByRole("button", { name: "Sign in", exact: true }),
    );

    const pendingButton = screen.getByRole("button", {
      name: "Signing in...",
    });

    expect(pendingButton).toBeDisabled();
    expect(screen.getByLabelText("Email address")).toBeDisabled();

    await user.click(pendingButton);

    expect(api.post).toHaveBeenCalledTimes(1);

    // Finish the pending request so the test leaves no unfinished work.
    await act(async () => {
      resolveRequest({
        status: 200,
        data: { token: "test-access-token" },
      });
    });

    await waitFor(() => {
      expect(
        screen.getByRole("heading", {
          name: "Classrooms destination",
        }),
      ).toBeInTheDocument();
    });
  });
});