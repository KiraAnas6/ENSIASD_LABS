import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  // Remove rendered components after each test.
  cleanup();

  // Prevent one test's login state from affecting another.
  localStorage.clear();
  sessionStorage.clear();
});