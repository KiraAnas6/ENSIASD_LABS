import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

import Teachers from "./Teachers";
import api from "../api";

vi.mock("../api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
}));

async function renderTeachers() {
  render(
    <MemoryRouter>
      <Teachers />
    </MemoryRouter>,
  );

  // Wait for the initial directory request to finish.
  await screen.findByRole("heading", {
    name: "No teachers found",
  });
}

async function openTeacherForm(user) {
  await user.click(
    screen.getByRole("button", { name: "Add Teacher" }),
  );

  return screen.getByRole("dialog", {
    name: "Add a teacher",
  });
}

async function fillTeacherForm(user, dialog) {
  const form = within(dialog);

  await user.type(
    form.getByLabelText("Full name"),
    "Test Teacher",
  );

  await user.type(
    form.getByLabelText("Email address"),
    "teacher@example.com",
  );

  await user.type(
    form.getByLabelText("Password", { exact: true }),
    "example-password",
  );
}

beforeEach(() => {
  vi.resetAllMocks();

  api.get.mockResolvedValue({
    data: {
      teachers: [],
      pagination: {
        page: 1,
        per_page: 10,
        total: 0,
        pages: 0,
      },
    },
  });
});

describe("Teacher creation", () => {
  it("opens the popup and focuses the name field", async () => {
    const user = userEvent.setup();
    await renderTeachers();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    const dialog = await openTeacherForm(user);

    expect(dialog).toBeVisible();

    expect(
      within(dialog).getByLabelText("Full name"),
    ).toHaveFocus();
  });

  it("closes the popup without submitting when Cancel is clicked", async () => {
    const user = userEvent.setup();
    await renderTeachers();

    const addButton = screen.getByRole("button", {
      name: "Add Teacher",
    });

    const dialog = await openTeacherForm(user);

    await user.click(
      within(dialog).getByRole("button", { name: "Cancel" }),
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
    expect(addButton).toHaveFocus();
  });

  it("shows and hides the password without submitting", async () => {
    const user = userEvent.setup();
    await renderTeachers();

    const dialog = await openTeacherForm(user);
    const form = within(dialog);

    const passwordInput = form.getByLabelText("Password", {
      exact: true,
    });

    await user.type(passwordInput, "example-password");

    expect(passwordInput).toHaveAttribute("type", "password");

    await user.click(
      form.getByRole("button", { name: "Show password" }),
    );

    expect(passwordInput).toHaveAttribute("type", "text");
    expect(passwordInput).toHaveValue("example-password");

    await user.click(
      form.getByRole("button", { name: "Hide password" }),
    );

    expect(passwordInput).toHaveAttribute("type", "password");
    expect(api.post).not.toHaveBeenCalled();
  });

  it("does not submit when required fields are empty", async () => {
    const user = userEvent.setup();
    await renderTeachers();

    const dialog = await openTeacherForm(user);
    const form = within(dialog);

    await user.click(
      form.getByRole("button", { name: "Create teacher" }),
    );

    expect(form.getByLabelText("Full name")).toBeInvalid();
    expect(api.post).not.toHaveBeenCalled();
    expect(dialog).toBeVisible();
  });

  it("creates the teacher, closes the popup and refreshes the directory", async () => {
    const user = userEvent.setup();
    await renderTeachers();

    api.post.mockResolvedValueOnce({
      status: 201,
      data: {
        success: "Teacher account created successfully.",
      },
    });

    // The refreshed directory now contains the created teacher.
    api.get.mockResolvedValueOnce({
      data: {
        teachers: [
          {
            id: 7,
            name: "Test Teacher",
            email: "teacher@example.com",
            role: "user",
            active: true,
          },
        ],
        pagination: {
          page: 1,
          per_page: 10,
          total: 1,
          pages: 1,
        },
      },
    });

    const dialog = await openTeacherForm(user);
    await fillTeacherForm(user, dialog);

    await user.click(
      within(dialog).getByRole("button", {
        name: "Create teacher",
      }),
    );

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith("/teachers", {
        name: "Test Teacher",
        email: "teacher@example.com",
        password: "example-password",
      });
    });

    expect(
      await screen.findByRole("cell", {
        name: "teacher@example.com",
      }),
    ).toBeVisible();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    expect(screen.getByRole("status")).toHaveTextContent(
      "Teacher account created successfully.",
    );

    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it("keeps the form and its values after an API error", async () => {
    const user = userEvent.setup();
    await renderTeachers();

    api.post.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          error: "This email is already registered.",
        },
      },
    });

    const dialog = await openTeacherForm(user);
    await fillTeacherForm(user, dialog);

    await user.click(
      within(dialog).getByRole("button", {
        name: "Create teacher",
      }),
    );

    expect(
      await within(dialog).findByRole("alert"),
    ).toHaveTextContent("This email is already registered.");

    expect(dialog).toBeVisible();

    expect(
      within(dialog).getByLabelText("Full name"),
    ).toHaveValue("Test Teacher");

    expect(
      within(dialog).getByLabelText("Email address"),
    ).toHaveValue("teacher@example.com");

    expect(
      within(dialog).getByLabelText("Password", { exact: true }),
    ).toHaveValue("example-password");

    // No directory refresh after a failed creation.
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it("closes the popup with Escape without creating an account", async () => {
    const user = userEvent.setup();
    await renderTeachers();

    const addButton = screen.getByRole("button", {
      name: "Add Teacher",
    });

    await openTeacherForm(user);
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
    expect(addButton).toHaveFocus();
  });
});
describe("Teacher account status", () => {
  async function renderTeacherWithStatus(active) {
    api.get.mockResolvedValue({
      data: {
        teachers: [
          {
            id: 7,
            name: "Test Teacher",
            email: "teacher@example.com",
            role: "user",
            active,
          },
        ],
        pagination: {
          page: 1,
          per_page: 10,
          total: 1,
          pages: 1,
        },
      },
    });

    render(
      <MemoryRouter>
        <Teachers />
      </MemoryRouter>,
    );

    const emailCell = await screen.findByRole("cell", {
      name: "teacher@example.com",
    });

    return within(emailCell.closest("tr"));
  }

  it("deactivates an active teacher and updates the row", async () => {
    const user = userEvent.setup();
    const row = await renderTeacherWithStatus(true);

    api.patch.mockResolvedValueOnce({
      data: {
        success: "User updated successfully.",
      },
    });

    expect(row.getByText("Active", { exact: true })).toBeVisible();

    await user.click(
      row.getByRole("button", {
        name: "Deactivate Test Teacher's account",
      }),
    );

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith("/users/7", {
        active: false,
      });

      expect(
        row.getByText("Inactive", { exact: true }),
      ).toBeVisible();
    });

    expect(
      row.getByRole("button", {
        name: "Activate Test Teacher's account",
      }),
    ).toBeEnabled();

    expect(screen.getByRole("status")).toHaveTextContent(
      "Test Teacher's account has been deactivated.",
    );
  });

  it("activates an inactive teacher and updates the row", async () => {
    const user = userEvent.setup();
    const row = await renderTeacherWithStatus(false);

    api.patch.mockResolvedValueOnce({
      data: {
        success: "User updated successfully.",
      },
    });

    expect(row.getByText("Inactive", { exact: true })).toBeVisible();

    await user.click(
      row.getByRole("button", {
        name: "Activate Test Teacher's account",
      }),
    );

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith("/users/7", {
        active: true,
      });

      expect(
        row.getByText("Active", { exact: true }),
      ).toBeVisible();
    });

    expect(
      row.getByRole("button", {
        name: "Deactivate Test Teacher's account",
      }),
    ).toBeEnabled();

    expect(screen.getByRole("status")).toHaveTextContent(
      "Test Teacher's account has been activated.",
    );
  });

  it("preserves the original status when the update fails", async () => {
    const user = userEvent.setup();
    const row = await renderTeacherWithStatus(true);

    api.patch.mockRejectedValueOnce({
      response: {
        status: 403,
        data: {
          error: "You cannot update this account.",
        },
      },
    });

    await user.click(
      row.getByRole("button", {
        name: "Deactivate Test Teacher's account",
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You cannot update this account.",
    );

    expect(row.getByText("Active", { exact: true })).toBeVisible();

    expect(
      row.queryByText("Inactive", { exact: true }),
    ).not.toBeInTheDocument();

    expect(
      row.getByRole("button", {
        name: "Deactivate Test Teacher's account",
      }),
    ).toBeEnabled();

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("allows retrying after a failed update", async () => {
    const user = userEvent.setup();
    const row = await renderTeacherWithStatus(true);

    api.patch
      .mockRejectedValueOnce({
        response: {
          status: 500,
          data: { error: "Temporary server error." },
        },
      })
      .mockResolvedValueOnce({
        data: { success: "User updated successfully." },
      });

    await user.click(
      row.getByRole("button", {
        name: "Deactivate Test Teacher's account",
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Temporary server error.",
    );

    await user.click(
      row.getByRole("button", {
        name: "Deactivate Test Teacher's account",
      }),
    );

    await waitFor(() => {
      expect(
        row.getByText("Inactive", { exact: true }),
      ).toBeVisible();
    });

    expect(api.patch).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    expect(screen.getByRole("status")).toHaveTextContent(
      "Test Teacher's account has been deactivated.",
    );
  });
});