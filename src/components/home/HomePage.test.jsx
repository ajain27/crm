import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import HomePage from "./HomePage";

describe("HomePage", () => {
  it("renders marketing hero, fake demo disclaimer, and opens login when Log In is clicked", () => {
    const onOpenLogin = vi.fn();
    const onToggleTheme = vi.fn();
    render(
      <HomePage
        theme="dark"
        onToggleTheme={onToggleTheme}
        onOpenLogin={onOpenLogin}
      />,
    );

    expect(
      screen.getByRole("heading", { name: /Off-Market Deals/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/random demo data/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Log In$/i }));
    expect(onOpenLogin).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole("button", { name: /Switch to light mode/i }),
    );
    expect(onToggleTheme).toHaveBeenCalledTimes(1);
  });

  it("switches interactive dashboard preview tabs", () => {
    render(
      <HomePage theme="light" onToggleTheme={vi.fn()} onOpenLogin={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole("tab", { name: /Public Records/i }));
    expect(screen.getByText(/Auto Skip Trace Active/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Power Dialer/i }));
    expect(screen.getByText(/Live Demo Call/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /SMS Chat/i }));
    expect(screen.getByText(/Two-Way SMS · Demo Thread/i)).toBeInTheDocument();
    expect(screen.getByText(/Live Reply Notification/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Deal Analyzer/i }));
    expect(screen.getByText(/AI Verdict \(Demo\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Hedge Funds/i }));
    expect(screen.getByText("Summit Residential Fund")).toBeInTheDocument();
  });
});
