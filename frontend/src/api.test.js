import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AxiosError, CanceledError } from "axios";

import api, { setupInterceptors } from "./api";

const originalAdapter = api.defaults.adapter;

let addToast;
let cleanupInterceptor;

// Simulate an HTTP response while keeping real interceptors active.
function respondWith(status = 200, data = {}) {
  api.defaults.adapter = vi.fn(async (config) => {
    const response = {
      status,
      statusText: String(status),
      data,
      headers: {},
      config,
    };

    if (status >= 200 && status < 300) {
      return response;
    }

    // Custom adapters must explicitly reject failed responses.
    throw new AxiosError(
      `Request failed with status ${status}`,
      status >= 500 ? "ERR_BAD_RESPONSE" : "ERR_BAD_REQUEST",
      config,
      null,
      response,
    );
  });
}

beforeEach(() => {
  localStorage.clear();

  addToast = vi.fn();
  cleanupInterceptor = setupInterceptors(addToast);

  respondWith();
});

afterEach(() => {
  cleanupInterceptor?.();
  api.defaults.adapter = originalAdapter;
  localStorage.clear();
});

describe("API request headers", () => {
  it("attaches the saved token and JSON Accept header", async () => {
    localStorage.setItem("token", "test-token");

    const response = await api.get("/teachers");

    expect(response.config.headers.get("Authorization")).toBe(
      "Bearer test-token",
    );

    expect(response.config.headers.get("Accept")).toBe(
      "application/json",
    );
  });

  it("does not attach an Authorization header without a token", async () => {
    const response = await api.get("/health");

    expect(
      response.config.headers.get("Authorization"),
    ).toBeUndefined();
  });
});

describe("API success notifications", () => {
  it("shows the backend success message after creation", async () => {
    respondWith(201, {
      success: "Classroom created successfully.",
    });

    await api.post("/classrooms", {
      prefix: "F",
      number: 12,
    });

    expect(addToast).toHaveBeenCalledTimes(1);

    expect(addToast).toHaveBeenCalledWith({
      type: "success",
      title: "Success",
      message: "Classroom created successfully.",
    });
  });

  it("does not show a success notification for GET requests", async () => {
    respondWith(200, { teachers: [] });

    await api.get("/teachers");

    expect(addToast).not.toHaveBeenCalled();
  });

  it("shows a welcome notification after login returns a token", async () => {
    respondWith(200, { token: "new-token" });

    await api.post("/auth/login", {
      email: "teacher@example.com",
      password: "example-password",
    });

    expect(addToast).toHaveBeenCalledWith({
      type: "success",
      title: "Welcome back",
      message: "You have signed in successfully.",
    });
  });

  it("does not announce login success when the token is missing", async () => {
    respondWith(200, {});

    await api.post("/auth/login", {});

    expect(addToast).not.toHaveBeenCalled();
  });

  it("honours skipToast on a successful request", async () => {
    respondWith(201, { success: "Created." });

    await api.post("/classrooms", {}, { skipToast: true });

    expect(addToast).not.toHaveBeenCalled();
  });
});

describe("API error notifications", () => {
  it("labels rejected credentials as a sign-in failure", async () => {
    localStorage.setItem("token", "existing-token");

    respondWith(401, {
      error: "Invalid credentials or inactive account",
    });

    await expect(
      api.post("/auth/login", {}),
    ).rejects.toMatchObject({
      response: { status: 401 },
    });

    expect(addToast).toHaveBeenCalledWith({
      type: "error",
      title: "Sign-in failed",
      message: "Invalid credentials or inactive account",
      duration: 0,
    });

    // Failed login must not be treated as session expiry.
    expect(localStorage.getItem("token")).toBe("existing-token");
  });

  it("clears the token after an authenticated request returns 401", async () => {
    localStorage.setItem("token", "expired-token");

    respondWith(401, { msg: "Token has expired" });

    await expect(api.get("/teachers")).rejects.toMatchObject({
      response: { status: 401 },
    });

    expect(localStorage.getItem("token")).toBeNull();

    expect(addToast).toHaveBeenCalledWith({
      type: "error",
      title: "Session expired",
      message: "Token has expired",
      duration: 0,
    });
  });

  it("requests sign-in when a 401 occurs without a token", async () => {
    respondWith(401, {});

    await expect(api.get("/teachers")).rejects.toMatchObject({
      response: { status: 401 },
    });

    expect(addToast).toHaveBeenCalledWith({
      type: "error",
      title: "Sign-in required",
      message: "Please sign in to continue.",
      duration: 0,
    });
  });

  it.each([
    [403, "Access denied"],
    [409, "Conflict"],
    [400, "Check your details"],
    [422, "Check your details"],
    [404, "Not found"],
    [500, "Server error"],
  ])("maps HTTP %i to the title '%s'", async (status, title) => {
    respondWith(status, { error: "Server explanation." });

    await expect(
      api.post("/classrooms", {}),
    ).rejects.toMatchObject({
      response: { status },
    });

    expect(addToast).toHaveBeenCalledTimes(1);

    expect(addToast).toHaveBeenCalledWith({
      type: "error",
      title,
      message: "Server explanation.",
      duration: 0,
    });
  });

  it("shows a connection message for network failures", async () => {
    api.defaults.adapter = async (config) => {
      throw new AxiosError(
        "Network Error",
        "ERR_NETWORK",
        config,
      );
    };

    await expect(api.get("/teachers")).rejects.toMatchObject({
      code: "ERR_NETWORK",
    });

    expect(addToast).toHaveBeenCalledWith({
      type: "error",
      title: "Connection problem",
      message:
        "Unable to reach the server. Check your connection and try again.",
      duration: 0,
    });
  });

  it("does not notify for intentionally cancelled requests", async () => {
    api.defaults.adapter = async (config) => {
      throw new CanceledError("Request cancelled", config);
    };

    await expect(api.get("/teachers")).rejects.toMatchObject({
      code: "ERR_CANCELED",
    });

    expect(addToast).not.toHaveBeenCalled();
  });

  it("honours skipToast without swallowing the error", async () => {
    respondWith(409, { error: "Already exists." });

    await expect(
      api.post("/classrooms", {}, { skipToast: true }),
    ).rejects.toMatchObject({
      response: { status: 409 },
    });

    expect(addToast).not.toHaveBeenCalled();
  });
});

describe("Interceptor lifecycle", () => {
  it("replaces the previous interceptor without duplicate notifications", async () => {
    const replacementToast = vi.fn();

    cleanupInterceptor = setupInterceptors(replacementToast);

    respondWith(201, { success: "Created." });

    await api.post("/classrooms", {});

    expect(addToast).not.toHaveBeenCalled();
    expect(replacementToast).toHaveBeenCalledTimes(1);
  });

  it("stops notifications after cleanup", async () => {
    cleanupInterceptor();

    respondWith(201, { success: "Created." });

    await api.post("/classrooms", {});

    expect(addToast).not.toHaveBeenCalled();
  });
});
describe("Requests with inline error feedback", () => {
  it("suppresses an ordinary error toast but still rejects the request", async () => {
    respondWith(409, {
      error: "This classroom already exists.",
    });

    await expect(
      api.post("/classrooms", {}, { skipErrorToast: true }),
    ).rejects.toMatchObject({
      response: { status: 409 },
    });

    expect(addToast).not.toHaveBeenCalled();
  });

  it("keeps success notifications enabled", async () => {
    respondWith(201, {
      success: "Classroom created successfully.",
    });

    await api.post(
      "/classrooms",
      { prefix: "F", number: 12 },
      { skipErrorToast: true },
    );

    expect(addToast).toHaveBeenCalledWith({
      type: "success",
      title: "Success",
      message: "Classroom created successfully.",
    });
  });

  it("still clears the token and notifies when the session expires", async () => {
    localStorage.setItem("token", "expired-token");

    respondWith(401, {
      msg: "Token has expired",
    });

    await expect(
      api.get("/teachers", { skipErrorToast: true }),
    ).rejects.toMatchObject({
      response: { status: 401 },
    });

    expect(localStorage.getItem("token")).toBeNull();

    expect(addToast).toHaveBeenCalledWith({
      type: "error",
      title: "Session expired",
      message: "Token has expired",
      duration: 0,
    });
  });

  it("still notifies when access is denied", async () => {
    respondWith(403, {
      error: "You do not have permission.",
    });

    await expect(
      api.get("/teachers", { skipErrorToast: true }),
    ).rejects.toMatchObject({
      response: { status: 403 },
    });

    expect(addToast).toHaveBeenCalledWith({
      type: "error",
      title: "Access denied",
      message: "You do not have permission.",
      duration: 0,
    });
  });
});