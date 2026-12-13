import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

import Profile from "./Profile";
import api from "../api";
import { getTokenPayload } from "../helpers/tokenService";

vi.mock("../api", () => ({
  default: {
    patch: vi.fn(),
  },
}));

vi.mock("../helpers/tokenService", () => ({
  getTokenPayload: vi.fn(),
}));

function renderProfile() {
  return render(
    <MemoryRouter>
      <Profile />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();

  getTokenPayload.mockReturnValue({
    id: 7,
    name: "Test Teacher",
    email: "teacher@example.com",
    role: "user",
  });
});

describe("Profile", () => {
  it("displays the current user's details and role", () => {
    renderProfile();

    expect(
      screen.getByRole("heading", { name: "My Profile" }),
    ).toBeVisible();

    expect(screen.getByLabelText("Full name")).toHaveValue(
      "Test Teacher",
    );

    expect(screen.getByLabelText("Email address")).toHaveValue(
      "teacher@example.com",
    );

    expect(screen.getByLabelText("New password")).toHaveValue("");

    expect(screen.getByText("Teacher", { exact: true })).toBeVisible();
  });

  it("saves trimmed details without sending an empty password", async () => {
    const user = userEvent.setup();

    api.patch.mockResolvedValueOnce({
      data: {
        success: "Profile updated successfully.",
        user: {
          id: 7,
          name: "Updated Teacher",
          email: "updated@example.com",
          role: "user",
        },
      },
    });

    renderProfile();

    const nameInput = screen.getByLabelText("Full name");
    const emailInput = screen.getByLabelText("Email address");

    await user.clear(nameInput);
    await user.type(nameInput, "  Updated Teacher  ");

    await user.clear(emailInput);
    await user.type(emailInput, "updated@example.com");

    await user.click(
      screen.getByRole("button", { name: "Save changes" }),
    );

    await waitFor(() => {
  expect(nameInput).toHaveValue("Updated Teacher");

  expect(
    screen.getByRole("button", { name: "Save changes" }),
  ).toBeEnabled();
});

    expect(api.patch).toHaveBeenCalledTimes(1);

    // Exact comparison also checks that password was omitted.
    expect(api.patch).toHaveBeenCalledWith("/users/7", {
      name: "Updated Teacher",
      email: "updated@example.com",
    });

    expect(nameInput).toHaveValue("Updated Teacher");
    expect(emailInput).toHaveValue("updated@example.com");
  });

  it("includes a new password and clears it after success", async () => {
    const user = userEvent.setup();

    api.patch.mockResolvedValueOnce({
      data: {
        success: "Profile updated successfully.",
      },
    });

    renderProfile();

    const passwordInput = screen.getByLabelText("New password");

    await user.type(passwordInput, "new-example-password");

    await user.click(
      screen.getByRole("button", { name: "Show password" }),
    );

    await user.click(
      screen.getByRole("button", { name: "Save changes" }),
    );

    await waitFor(() => {
  expect(passwordInput).toHaveValue("");

  expect(
    screen.getByRole("button", { name: "Save changes" }),
  ).toBeEnabled();
});

    expect(api.patch).toHaveBeenCalledWith("/users/7", {
      name: "Test Teacher",
      email: "teacher@example.com",
      password: "new-example-password",
    });

    expect(passwordInput).toHaveValue("");
    expect(passwordInput).toHaveAttribute("type", "password");

    expect(
      screen.getByRole("button", { name: "Show password" }),
    ).toBeInTheDocument();
  });

  it("shows and hides the password without saving", async () => {
    const user = userEvent.setup();

    renderProfile();

    const passwordInput = screen.getByLabelText("New password");

    await user.type(passwordInput, "new-example-password");

    expect(passwordInput).toHaveAttribute("type", "password");

    await user.click(
      screen.getByRole("button", { name: "Show password" }),
    );

    expect(passwordInput).toHaveAttribute("type", "text");
    expect(passwordInput).toHaveValue("new-example-password");

    await user.click(
      screen.getByRole("button", { name: "Hide password" }),
    );

    expect(passwordInput).toHaveAttribute("type", "password");
    expect(api.patch).not.toHaveBeenCalled();
  });

  it("keeps entered details and displays an API error", async () => {
    const user = userEvent.setup();

    api.patch.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          error: "Email already in use",
        },
      },
    });

    renderProfile();

    const emailInput = screen.getByLabelText("Email address");

    await user.clear(emailInput);
    await user.type(emailInput, "taken@example.com");

    await user.click(
      screen.getByRole("button", { name: "Save changes" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Email already in use",
    );

    expect(emailInput).toHaveValue("taken@example.com");

    expect(
      screen.getByRole("button", { name: "Save changes" }),
    ).toBeEnabled();

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("does not submit when the name is empty", async () => {
    const user = userEvent.setup();

    renderProfile();

    const nameInput = screen.getByLabelText("Full name");

    await user.clear(nameInput);

    await user.click(
      screen.getByRole("button", { name: "Save changes" }),
    );

    expect(nameInput).toBeInvalid();
    expect(api.patch).not.toHaveBeenCalled();
  });

  it("allows retrying after a failed save", async () => {
    const user = userEvent.setup();

    api.patch
      .mockRejectedValueOnce({
        response: {
          status: 500,
          data: {
            error: "Temporary server error.",
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          success: "Profile updated successfully.",
        },
      });

    renderProfile();

    await user.click(
      screen.getByRole("button", { name: "Save changes" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Temporary server error.",
    );

    await user.click(
      screen.getByRole("button", { name: "Save changes" }),
    );

    await waitFor(() => {
  expect(api.patch).toHaveBeenCalledTimes(2);

  expect(
    screen.queryByRole("alert"),
  ).not.toBeInTheDocument();

  expect(
    screen.getByRole("button", { name: "Save changes" }),
  ).toBeEnabled();
});
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(api.patch).toHaveBeenCalledTimes(2);
  });
});