import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import Classroms from "./Classroms";
import api from "../api";
import { getTokenPayload } from "../helpers/tokenService";

// Replace network requests with controllable test functions.
vi.mock("../api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

// Control the current account's role.
// The actual isAllowed helper still runs.
vi.mock("../helpers/tokenService", () => ({
  getTokenPayload: vi.fn(),
}));

async function renderClassrooms(role = "admin") {
  getTokenPayload.mockReturnValue(
    role ? { id: 1, name: "Test Account", role } : null,
  );

  render(<Classroms />);

  // Wait for the initial availability request to finish.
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

    // The next availability request includes the new classroom.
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
      expect(api.post).toHaveBeenCalledWith("/classrooms", {
        prefix: "F",
        number: 12,
      });
    });

    expect(
      await screen.findByRole("heading", { name: "#f12" }),
    ).toBeVisible();

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.get).toHaveBeenCalledTimes(2);

    expect(
      screen.getByText("Classroom created successfully."),
    ).toBeVisible();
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

    // A failed creation should not refresh the classroom list.
    expect(api.get).toHaveBeenCalledTimes(1);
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

  it("submits the selected time window and refreshes availability", async () => {
    const user = userEvent.setup();
    await renderAvailableClassroom();

    // Capture the time window used to display availability.
    const [, availabilityConfig] = api.get.mock.calls[0];

    api.post.mockResolvedValueOnce({
      status: 201,
      data: {
        success: "Lab reserved successfully",
      },
    });

    // After booking, the room is no longer available.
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
      expect(api.post).toHaveBeenCalledWith("/reservations", {
        lab_id: 12,
        starts_at: availabilityConfig.params.start_time,
        ends_at: availabilityConfig.params.end_time,
      });
    });

    expect(api.post).toHaveBeenCalledTimes(1);

    expect(
      await screen.findByRole("button", {
        name: "Currently unavailable",
      }),
    ).toBeDisabled();

    expect(
      screen.queryByRole("heading", { name: "Reserve #f12" }),
    ).not.toBeInTheDocument();

    expect(screen.getByRole("status")).toHaveTextContent(
      "#f12 reserved from",
    );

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

    // No successful-booking refresh should occur.
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it("prevents booking a classroom that is already unavailable", async () => {
    const user = userEvent.setup();

    getTokenPayload.mockReturnValue({
      id: 7,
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

    // Wait for availability to reload for the new time window.
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledTimes(2);

      expect(
        screen.getByRole("heading", { name: "#f12" }),
      ).toBeVisible();
    });

    expect(api.post).not.toHaveBeenCalled();
  });
});