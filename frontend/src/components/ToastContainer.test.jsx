import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";


import ToastContainer from "./ToastContainer";
import useToast from "../hooks/useToast";

// Small test interface using the real hook and component.
function ToastTestApp() {
  const { toasts, addToast, removeToast, clearToasts } = useToast();

  return (
    <>
      <button
        onClick={() =>
          addToast({
            type: "success",
            title: "Saved",
            message: "Your changes were saved.",
          })
        }
      >
        Add success
      </button>

      <button
        onClick={() =>
          addToast({
            type: "error",
            title: "Request failed",
            message: "Unable to save your changes.",
            duration: 0,
          })
        }
      >
        Add error
      </button>

      <button
        onClick={() =>
          addToast({
            type: "info",
            message: "A new update is available.",
          })
        }
      >
        Add information
      </button>

      <button onClick={clearToasts}>Clear notifications</button>

      <ToastContainer toasts={toasts} onDismiss={removeToast} />
    </>
  );
}

function setup() {
  // Tell user-event how to work with simulated timers.
  return render(<ToastTestApp />);
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  // Unmount first so the hook cleans up its timers.
  cleanup();
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe("Toast notifications", () => {
  it("displays a success notification with its title and message", () => {
    setup();

    fireEvent.click(
      screen.getByRole("button", { name: "Add success" }),
    );

    const notification = screen.getByRole("status");

    expect(within(notification).getByText("Saved")).toBeVisible();

    expect(
      within(notification).getByText("Your changes were saved."),
    ).toBeVisible();
  });

  it("automatically removes a notification after six seconds", () => {
    setup();

    fireEvent.click(
      screen.getByRole("button", { name: "Add success" }),
    );

    act(() => {
      vi.advanceTimersByTime(5999);
    });

    expect(screen.getByRole("status")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1);
    });

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  it("keeps a persistent error visible until dismissed", () => {
    setup();

    fireEvent.click(
      screen.getByRole("button", { name: "Add error" }),
    );

    act(() => {
      vi.advanceTimersByTime(60000);
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Unable to save your changes.",
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Dismiss notification: Request failed",
      }),
    );

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("dismisses only the selected notification", () => {
    setup();

    fireEvent.click(
      screen.getByRole("button", { name: "Add success" }),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Add error" }),
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Dismiss notification: Saved",
      }),
    );

    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Request failed",
    );
  });

  it("provides a default title for an information notification", () => {
    setup();

    fireEvent.click(
      screen.getByRole("button", { name: "Add information" }),
    );

    const notification = screen.getByRole("status");

    expect(
      within(notification).getByText("Information"),
    ).toBeVisible();

    expect(
      within(notification).getByText("A new update is available."),
    ).toBeVisible();
  });

  it("clears all notifications and their timers", () => {
    setup();

    fireEvent.click(
      screen.getByRole("button", { name: "Add success" }),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Add error" }),
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Clear notifications" }),
    );

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("cleans up pending timers when unmounted", () => {
    const { unmount } = setup();

    fireEvent.click(
      screen.getByRole("button", { name: "Add success" }),
    );

    expect(vi.getTimerCount()).toBeGreaterThan(0);

    unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});