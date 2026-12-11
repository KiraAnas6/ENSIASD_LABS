import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import Reservations from "./Reservations";
import api from "../api";

vi.mock("../api", () => ({
  default: {
    get: vi.fn(),
  },
}));

const exampleReservation = {
  id: 25,
  lab_id: 12,
  lab_name: "#f12",
  starts_at: "2030-06-15T09:00:00Z",
  ends_at: "2030-06-15T11:00:00Z",
  status: "confirmed",
};

function renderReservations() {
  return render(
    <MemoryRouter initialEntries={["/reservations"]}>
      <Routes>
        <Route
          path="/reservations"
          element={<Reservations />}
        />

        <Route
          path="/classrooms"
          element={<h1>Classrooms destination</h1>}
        />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();

  api.get.mockResolvedValue({
    data: { reservations: [] },
  });
});

describe("My Reservations", () => {
  it("shows a loading state while the request is pending", async () => {
    let resolveRequest;

    api.get.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveRequest = resolve;
        }),
    );

    renderReservations();

    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading your reservations...",
    );

    expect(
      screen.getByRole("button", { name: "Refreshing..." }),
    ).toBeDisabled();

    await act(async () => {
      resolveRequest({
        data: { reservations: [] },
      });
    });

    expect(
      screen.getByRole("heading", {
        name: "No upcoming reservations",
      }),
    ).toBeVisible();

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("displays the classroom, date, status and duration", async () => {
    api.get.mockResolvedValueOnce({
      data: {
        reservations: [exampleReservation],
      },
    });

    renderReservations();

    expect(
      await screen.findByRole("heading", { name: "#f12" }),
    ).toBeVisible();

    expect(screen.getByText("confirmed")).toBeVisible();
    expect(screen.getByText("2 hr")).toBeVisible();
    expect(screen.getByText("Booking #25")).toBeVisible();
    expect(screen.getByText("1 reservation")).toBeVisible();

    // Calculate the expected date using the test machine's locale.
    const expectedDate = new Date(
      exampleReservation.starts_at,
    ).toLocaleDateString([], {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    expect(screen.getByText(expectedDate)).toBeVisible();

    expect(api.get).toHaveBeenCalledWith(
      "/reservations/me",
      expect.objectContaining({
        signal: expect.any(AbortSignal),
      }),
    );
  });

  it("shows an empty state and lets the user browse classrooms", async () => {
    const user = userEvent.setup();

    renderReservations();

    expect(
      await screen.findByRole("heading", {
        name: "No upcoming reservations",
      }),
    ).toBeVisible();

    expect(screen.getByText("0 reservations")).toBeVisible();

    // There is one link in the header and another in the empty state.
    const browseLinks = screen.getAllByRole("link", {
      name: "Browse Classrooms",
    });

    expect(browseLinks).toHaveLength(2);

    await user.click(browseLinks[1]);

    expect(
      await screen.findByRole("heading", {
        name: "Classrooms destination",
      }),
    ).toBeVisible();
  });

  it("shows an API error instead of claiming there are no bookings", async () => {
    api.get.mockRejectedValueOnce({
      response: {
        status: 500,
        data: {
          error: "Reservations could not be loaded.",
        },
      },
    });

    renderReservations();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Reservations could not be loaded.",
    );

    expect(
      screen.queryByRole("heading", {
        name: "No upcoming reservations",
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Try again" }),
    ).toBeEnabled();
  });

  it("retries a failed request and displays the returned bookings", async () => {
    const user = userEvent.setup();

    api.get
      .mockRejectedValueOnce({
        response: {
          status: 500,
          data: { error: "Temporary server error." },
        },
      })
      .mockResolvedValueOnce({
        data: {
          reservations: [exampleReservation],
        },
      });

    renderReservations();

    await screen.findByRole("alert");

    await user.click(
      screen.getByRole("button", { name: "Try again" }),
    );

    expect(
      await screen.findByRole("heading", { name: "#f12" }),
    ).toBeVisible();

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it("refreshes the list and removes bookings no longer returned", async () => {
    const user = userEvent.setup();

    api.get
      .mockResolvedValueOnce({
        data: {
          reservations: [exampleReservation],
        },
      })
      .mockResolvedValueOnce({
        data: {
          reservations: [],
        },
      });

    renderReservations();

    await screen.findByRole("heading", { name: "#f12" });

    await user.click(
      screen.getByRole("button", { name: "Refresh", exact: true }),
    );

    expect(
      await screen.findByRole("heading", {
        name: "No upcoming reservations",
      }),
    ).toBeVisible();

    expect(
      screen.queryByRole("heading", { name: "#f12" }),
    ).not.toBeInTheDocument();

    expect(api.get).toHaveBeenCalledTimes(2);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Refresh", exact: true }),
      ).toBeEnabled();
    });
  });

  it("also accepts a response containing a direct array", async () => {
    api.get.mockResolvedValueOnce({
      data: [exampleReservation],
    });

    renderReservations();

    expect(
      await screen.findByRole("heading", { name: "#f12" }),
    ).toBeVisible();

    expect(screen.getByText("1 reservation")).toBeVisible();
  });
});