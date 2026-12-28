import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RequireRole } from "./require-role";

const replaceMock = vi.fn();
let mockPathname = "/admin/payments";
let mockAuthState: {
  status: "loading" | "guest" | "authenticated";
  user: { id: number; name: string; email: string; role: "customer" | "producer" | "admin" } | null;
} = { status: "loading", user: null };

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
  usePathname: () => mockPathname,
}));

vi.mock("./auth-provider", () => ({
  useAuth: () => mockAuthState,
}));

describe("RequireRole", () => {
  beforeEach(() => {
    replaceMock.mockReset();
    mockPathname = "/admin/payments";
    mockAuthState = { status: "loading", user: null };
  });

  it("redirects guests to login with the current path as next", async () => {
    mockAuthState = { status: "guest", user: null };

    render(
      <RequireRole roles={["admin", "producer"]}>
        <div>Secret panel</div>
      </RequireRole>,
    );

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith("/login?next=%2Fadmin%2Fpayments");
    });
    expect(screen.queryByText("Secret panel")).not.toBeInTheDocument();
  });

  it("blocks authenticated customers with a staff access message", () => {
    mockAuthState = {
      status: "authenticated",
      user: { id: 1, name: "Sara", email: "sara@example.com", role: "customer" },
    };

    render(
      <RequireRole roles={["admin", "producer"]}>
        <div>Secret panel</div>
      </RequireRole>,
    );

    expect(screen.getByText("Staff access required")).toBeInTheDocument();
    expect(screen.queryByText("Secret panel")).not.toBeInTheDocument();
  });

  it("allows producers on staff routes but blocks them on admin-only routes", () => {
    mockAuthState = {
      status: "authenticated",
      user: { id: 2, name: "Mona", email: "mona@example.com", role: "producer" },
    };

    const { rerender } = render(
      <RequireRole roles={["admin", "producer"]}>
        <div>Workshop queue</div>
      </RequireRole>,
    );
    expect(screen.getByText("Workshop queue")).toBeInTheDocument();

    rerender(
      <RequireRole roles={["admin"]}>
        <div>Executive reports</div>
      </RequireRole>,
    );
    expect(screen.getByText("Staff access required")).toBeInTheDocument();
    expect(screen.queryByText("Executive reports")).not.toBeInTheDocument();
  });

  it("renders children for admin users", () => {
    mockAuthState = {
      status: "authenticated",
      user: { id: 3, name: "Ahmed", email: "admin@example.com", role: "admin" },
    };

    render(
      <RequireRole roles={["admin"]}>
        <div>Executive reports</div>
      </RequireRole>,
    );

    expect(screen.getByText("Executive reports")).toBeInTheDocument();
  });
});
