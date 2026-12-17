import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AppProvider } from "../context/AppContext";
import { AppShell } from "../main";

vi.mock("../api/client", () => {
  const mockGet = vi.fn((url) => {
    if (url === "/api/categories") {
      return Promise.resolve({
        data: [{ id: 1, name: "Home Services", name_ta: "வீட்டு சேவைகள்", description: "Plumbing & Electrical" }],
      });
    }
    if (url === "/api/services") {
      return Promise.resolve({
        data: [{ id: 1, name: "Plumbing", name_ta: "குழாய் பழுது", base_price: 349, category: "Home Services" }],
      });
    }
    if (url === "/api/professionals") {
      return Promise.resolve({ data: [] });
    }
    return Promise.resolve({ data: {} });
  });
  return {
    API_BASE_URL: "http://127.0.0.1:5000",
    default: {
      get: mockGet,
      post: vi.fn(),
      put: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    },
  };
});

describe("THOZHILHUB Frontend Routing & Landing", () => {
  it("renders landing page headline and Coimbatore branding", async () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AppProvider>
          <AppShell />
        </AppProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText(/Every Service You Need\./i)).toBeInTheDocument();
    expect(screen.getByText(/Just One Platform Away\./i)).toBeInTheDocument();
    expect(screen.getAllByText(/THOZHILHUB/i).length).toBeGreaterThan(0);
  });

  it("renders authentication page on /auth", async () => {
    render(
      <MemoryRouter initialEntries={["/auth?mode=login"]}>
        <AppProvider>
          <AppShell />
        </AppProvider>
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: /Sign in/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/you@example\.com/i)).toBeInTheDocument();
  });

  it("redirects unauthenticated /customer route to /auth", async () => {
    localStorage.clear();
    render(
      <MemoryRouter initialEntries={["/customer"]}>
        <AppProvider>
          <AppShell />
        </AppProvider>
      </MemoryRouter>
    );

    expect(await screen.findByRole("heading", { name: /Sign in/i })).toBeInTheDocument();
  });
});
