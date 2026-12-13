import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import History from "./History";
import api from "../api";

vi.mock("../api", () => ({
  default: {
    get: vi.fn(),
  },
}));

function historyResponse(
  records,
  page = 1,
  pages = 1,
  total = records.length,
) {
  return {
    data: {
      history: records,
      pagination: {
        page,
        per_page: 10,
        pages,
        total,
      },
    },
  };
}

const firstRecord = {
  id: 12,
  lab_id: 3,
  name: "salle 12",
  teacher_id: 5,
  teacher_name: "Salma Bennani",
  teacher_email: "salma@ensiasd.ma",
  starts_at: "2026-12-12T10:00:00Z",
  ends_at: "2026-12-12T12:00:00Z",
  status: "confirmed",
  created_at: "2026-12-12T08:30:00",
};

beforeEach(() => {
  vi.resetAllMocks();

  api.get.mockResolvedValue(
    historyResponse([firstRecord]),
  );
});

describe("History", () => {
  it("loads classroom reservation records from the correct endpoint", async () => {
    render(<History />);

    expect(
      await screen.findByRole("rowheader", { name: "salle 12" }),
    ).toBeVisible();

    expect(screen.getByText("Salma Bennani")).toBeVisible();
    expect(screen.getByText("salma@ensiasd.ma")).toBeVisible();
    expect(screen.getByText("confirmed")).toBeVisible();

    expect(api.get).toHaveBeenCalledWith(
      "/labs/history",
      expect.objectContaining({
        params: {
          page: 1,
          per_page: 10,
        },
        skipErrorToast: true,
        signal: expect.any(AbortSignal),
      }),
    );

    expect(
      screen.getByRole("button", { name: "Previous page" }),
    ).toBeDisabled();

    expect(
      screen.getByRole("button", { name: "Next page" }),
    ).toBeDisabled();
  });

  it("displays an empty state when there are no reservations", async () => {
    api.get.mockResolvedValueOnce(
      historyResponse([], 1, 0, 0),
    );

    render(<History />);

    expect(
      await screen.findByRole("heading", { name: "No reservations yet" }),
    ).toBeVisible();

    expect(screen.getByText("Showing 0–0 of 0")).toBeVisible();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("requests the next page and replaces the displayed records", async () => {
    const user = userEvent.setup();

    const firstPage = Array.from({ length: 10 }, (_, index) => ({
      id: 20 - index,
      lab_id: 20 - index,
      name: `salle ${20 - index}`,
      teacher_id: 5,
      teacher_name: "Salma Bennani",
      teacher_email: "salma@ensiasd.ma",
      starts_at: "2026-12-12T10:00:00Z",
      ends_at: "2026-12-12T12:00:00Z",
      status: "confirmed",
      created_at: "2026-12-12T08:00:00Z",
    }));

    api.get
      .mockResolvedValueOnce(
        historyResponse(firstPage, 1, 2, 11),
      )
      .mockResolvedValueOnce(
        historyResponse(
          [
            {
              id: 10,
              lab_id: 10,
              name: "salle 10",
              teacher_id: 8,
              teacher_name: "Youssef El Idrissi",
              teacher_email: "youssef@ensiasd.ma",
              starts_at: "2026-12-11T14:00:00Z",
              ends_at: "2026-12-11T16:00:00Z",
              status: "cancelled",
              created_at: "2026-12-11T09:00:00Z",
            },
          ],
          2,
          2,
          11,
        ),
      );

    render(<History />);

    await screen.findByRole("rowheader", { name: "salle 20" });

    await user.click(
      screen.getByRole("button", { name: "Next page" }),
    );

    expect(
      await screen.findByRole("rowheader", { name: "salle 10" }),
    ).toBeVisible();

    expect(
      screen.queryByRole("rowheader", { name: "salle 20" }),
    ).not.toBeInTheDocument();

    expect(screen.getByText("Youssef El Idrissi")).toBeVisible();
    expect(screen.getByText("cancelled")).toBeVisible();

    expect(api.get).toHaveBeenLastCalledWith(
      "/labs/history",
      expect.objectContaining({
        params: {
          page: 2,
          per_page: 10,
        },
      }),
    );

    expect(screen.getByText("Showing 11–11 of 11")).toBeVisible();

    expect(
      screen.getByRole("button", { name: "Previous page" }),
    ).toBeEnabled();

    expect(
      screen.getByRole("button", { name: "Next page" }),
    ).toBeDisabled();
  });

  it("shows an error and successfully retries", async () => {
    const user = userEvent.setup();

    api.get
      .mockRejectedValueOnce({
        response: {
          status: 500,
          data: { error: "Unable to retrieve history." },
        },
      })
      .mockResolvedValueOnce(
        historyResponse([firstRecord]),
      );

    render(<History />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unable to retrieve history.",
    );

    expect(
      screen.queryByRole("heading", { name: "No reservations yet" }),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Try again" }),
    );

    expect(
      await screen.findByRole("rowheader", { name: "salle 12" }),
    ).toBeVisible();

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});