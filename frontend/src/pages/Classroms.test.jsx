import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import Classroms from "./Classroms";
import api from "../api";
import { getTokenPayload } from "../helpers/tokenService";

vi.mock("../api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock("../helpers/tokenService", () => ({
  getTokenPayload: vi.fn(),
}));

async function renderClassrooms(role = "admin") {
  getTokenPayload.mockReturnValue(
    role ? { id: 1, name: "Test Account", role } : null,
  );

  render(<Classroms />);

  await screen.findByRole("heading", {
    name: "No classrooms found",
  });
}

beforeEach(() => {
  vi.resetAllMocks();

  api.get.mockResolvedValue({
    data: { labs: [] },
  });
});

describe("Classroom permissions", () => {
  it("shows Add Lab to an admin", async () => {
    await renderClassrooms("admin");

    expect(
      screen.getByRole("button", { name: "Add Lab" }),
    ).toBeVisible();
  });

  it("hides Add Lab from a teacher", async () => {
    await renderClassrooms("user");

    expect(
      screen.queryByRole("button", { name: "Add Lab" }),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole("dialog"),
    ).not.toBeInTheDocument();
  });

  it("hides Add Lab when no account is available", async () => {
    await renderClassrooms(null);

    expect(
      screen.queryByRole("button", { name: "Add Lab" }),
    ).not.toBeInTheDocument();
  });
});

describe("Add Lab interactions", () => {
  it("opens the form when Add Lab is clicked", async () => {
    const user = userEvent.setup();
    await renderClassrooms();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Add Lab" }),
    );

    expect(
      screen.getByRole("dialog", { name: "Add a classroom" }),
    ).toBeVisible();

    expect(screen.getByLabelText("Room prefix")).toHaveFocus();
  });

  it("closes the form without submitting when Cancel is clicked", async () => {
    const user = userEvent.setup();
    await renderClassrooms();

    const addButton = screen.getByRole("button", { name: "Add Lab" });

    await user.click(addButton);
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
    expect(addButton).toHaveFocus();
  });

  it("creates a classroom, closes the popup and refreshes the list", async () => {
    const user = userEvent.setup();
    await renderClassrooms();

    api.post.mockResolvedValueOnce({
      status: 201,
      data: { success: "Classroom created successfully." },
    });

    api.get.mockResolvedValueOnce({
      data: {
        labs: [
          {
            id: 12,
            name: "#f12",
            is_available: true,
          },
        ],
      },
    });

    await user.click(
      screen.getByRole("button", { name: "Add Lab" }),
    );

    await user.type(screen.getByLabelText("Room prefix"), "F");
    await user.type(screen.getByLabelText("Room number"), "12");

    await user.click(
      screen.getByRole("button", { name: "Create classroom" }),
    );

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        "/classrooms",
        {
          prefix: "F",
          number: 12,
        },
        { skipErrorToast: true },
      );
    });

    expect(
      await screen.findByRole("heading", { name: "#f12" }),
    ).toBeVisible();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it("keeps the form open and displays an API error", async () => {
    const user = userEvent.setup();
    await renderClassrooms();

    api.post.mockRejectedValueOnce({
      response: {
        status: 409,
        data: { error: "This classroom already exists." },
      },
    });

    await user.click(
      screen.getByRole("button", { name: "Add Lab" }),
    );

    await user.type(screen.getByLabelText("Room prefix"), "F");
    await user.type(screen.getByLabelText("Room number"), "12");

    await user.click(
      screen.getByRole("button", { name: "Create classroom" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This classroom already exists.",
    );

    expect(
      screen.getByRole("dialog", { name: "Add a classroom" }),
    ).toBeVisible();

    expect(screen.getByLabelText("Room prefix")).toHaveValue("F");
    expect(screen.getByLabelText("Room number")).toHaveValue(12);

    expect(api.get).toHaveBeenCalledTimes(1);
  });
});

describe("Admin classroom actions", () => {
  it("renames a classroom and refreshes the list", async () => {
    const user = userEvent.setup();
    getTokenPayload.mockReturnValue({
      id: 1,
      name: "Admin Account",
      role: "admin",
    });

    api.get
      .mockResolvedValueOnce({
        data: {
          labs: [{ id: 12, name: "salle 12", is_available: true }],
        },
      })
      .mockResolvedValueOnce({
        data: {
          labs: [{ id: 12, name: "salle 14", is_available: true }],
        },
      });

    api.patch.mockResolvedValueOnce({
      status: 200,
      data: {
        success: "Classroom renamed",
        classroom: { id: 12, name: "salle 14" },
      },
    });

    render(<Classroms />);
    await screen.findByRole("heading", { name: "salle 12" });

    await user.click(screen.getByRole("button", { name: "Rename" }));
    const numberInput = screen.getByLabelText("Room number");
    await user.clear(numberInput);
    await user.type(numberInput, "14");
    await user.click(screen.getByRole("button", { name: "Save name" }));

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith(
        "/classrooms/12",
        { prefix: "salle", number: "14" },
        { skipErrorToast: true },
      );
    });

    expect(
      await screen.findByRole("heading", { name: "salle 14" }),
    ).toBeVisible();
  });

  it("removes a classroom when confirmed", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(true);

    getTokenPayload.mockReturnValue({
      id: 1,
      name: "Admin Account",
      role: "admin",
    });

    api.get
      .mockResolvedValueOnce({
        data: {
          labs: [{ id: 12, name: "salle 12", is_available: true }],
        },
      })
      .mockResolvedValueOnce({
        data: { labs: [] },
      });

    api.delete.mockResolvedValueOnce({
      status: 200,
      data: { success: "Classroom removed" },
    });

    render(<Classroms />);
    await screen.findByRole("heading", { name: "salle 12" });

    await user.click(screen.getByRole("button", { name: "Remove" }));

    await waitFor(() => {
      expect(api.delete).toHaveBeenCalledWith("/classrooms/12", {
        skipErrorToast: true,
      });
    });

    expect(
      await screen.findByRole("heading", { name: "No classrooms found" }),
    ).toBeVisible();
  });
});

describe("Classroom reservations", () => {
  async function renderAvailableClassroom() {
    getTokenPayload.mockReturnValue({
      id: 7,
      name: "Test Teacher",
      role: "user",
    });

    api.get.mockResolvedValue({
      data: {
        labs: [
          {
            id: 12,
            name: "#f12",
            is_available: true,
          },
        ],
      },
    });

    render(<Classroms />);

    await screen.findByRole("heading", {
      name: "#f12",
    });
  }

  async function openReservation(user) {
    await user.click(
      screen.getByRole("button", {
        name: "Reserve classroom",
      }),
    );
  }

  it("opens confirmation without sending a reservation request", async () => {
    const user = userEvent.setup();
    await renderAvailableClassroom();

    await openReservation(user);

    expect(
      screen.getByRole("heading", { name: "Reserve #f12" }),
    ).toBeVisible();

    expect(
      screen.getByRole("button", { name: "Confirm reservation" }),
    ).toBeEnabled();

    expect(api.post).not.toHaveBeenCalled();
  });

  it("cancels confirmation without making a reservation", async () => {
    const user = userEvent.setup();
    await renderAvailableClassroom();

    await openReservation(user);

    await user.click(
      screen.getByRole("button", { name: "Cancel" }),
    );

    expect(
      screen.queryByRole("heading", { name: "Reserve #f12" }),
    ).not.toBeInTheDocument();

    expect(api.post).not.toHaveBeenCalled();

    expect(
      screen.getByRole("button", { name: "Reserve classroom" }),
    ).toBeEnabled();
  });

  it("submits the selected time window and highlights own reservation", async () => {
    const user = userEvent.setup();
    await renderAvailableClassroom();

    const [, availabilityConfig] = api.get.mock.calls[0];

    api.post.mockResolvedValueOnce({
      status: 201,
      data: {
        success: "Lab reserved successfully",
      },
    });

    api.get.mockResolvedValueOnce({
      data: {
        labs: [
          {
            id: 12,
            name: "#f12",
            is_available: false,
            reserved_by: "Test Teacher",
            reserved_until: availabilityConfig.params.end_time,
          },
        ],
      },
    });

    await openReservation(user);

    await user.click(
      screen.getByRole("button", { name: "Confirm reservation" }),
    );

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        "/reservations",
        {
          lab_id: 12,
          starts_at: availabilityConfig.params.start_time,
          ends_at: availabilityConfig.params.end_time,
        },
        { skipErrorToast: true },
      );
    });

    expect(api.post).toHaveBeenCalledTimes(1);

    expect(
      await screen.findByRole("button", {
        name: "Reserved by me",
      }),
    ).toBeDisabled();

    expect(
      screen.queryByRole("heading", { name: "Reserve #f12" }),
    ).not.toBeInTheDocument();

    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it("shows a conflict and keeps confirmation open when booking fails", async () => {
    const user = userEvent.setup();
    await renderAvailableClassroom();

    api.post.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          error: "Lab is already reserved during this time window",
        },
      },
    });

    await openReservation(user);

    await user.click(
      screen.getByRole("button", { name: "Confirm reservation" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Lab is already reserved during this time window",
    );

    expect(
      screen.getByRole("heading", { name: "Reserve #f12" }),
    ).toBeVisible();

    expect(
      screen.getByRole("button", { name: "Confirm reservation" }),
    ).toBeEnabled();

    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it("prevents booking a classroom that is already unavailable", async () => {
    const user = userEvent.setup();

    getTokenPayload.mockReturnValue({
      id: 7,
      name: "Test Teacher",
      role: "user",
    });

    api.get.mockResolvedValue({
      data: {
        labs: [
          {
            id: 12,
            name: "#f12",
            is_available: false,
            reserved_by: "Another Teacher",
          },
        ],
      },
    });

    render(<Classroms />);

    const unavailableButton = await screen.findByRole("button", {
      name: "Currently unavailable",
    });

    expect(unavailableButton).toBeDisabled();

    await user.click(unavailableButton);

    expect(api.post).not.toHaveBeenCalled();

    expect(
      screen.queryByRole("heading", { name: "Reserve #f12" }),
    ).not.toBeInTheDocument();
  });

  it("clears the old confirmation when the booking mode changes", async () => {
    const user = userEvent.setup();
    await renderAvailableClassroom();

    await openReservation(user);

    await user.click(
      screen.getByRole("button", { name: "Reserve ahead" }),
    );

    expect(
      screen.queryByRole("heading", { name: "Reserve #f12" }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByLabelText("Start date and time"),
    ).toBeVisible();

    expect(
      screen.getByLabelText("Session duration"),
    ).toBeVisible();

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledTimes(2);

      expect(
        screen.getByRole("heading", { name: "#f12" }),
      ).toBeVisible();
    });

    expect(api.post).not.toHaveBeenCalled();
  });
});