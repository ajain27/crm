import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import NewVersionNotice from "./NewVersionNotice";

const page = (name) =>
  `<html><head><script type="module" src="/assets/${name}.js"></script></head></html>`;

afterEach(() => {
  document.head.innerHTML = "";
  vi.unstubAllGlobals();
});

it("offers a refresh only once another version is live", async () => {
  // Added as text, so jsdom doesn't try to run it.
  document.head.innerHTML =
    '<script type="module" src="/assets/index-old.js"></script>';
  const fetch = vi.fn(async () => new Response(page("index-old")));
  vi.stubGlobal("fetch", fetch);
  render(<NewVersionNotice />);
  const comeBack = () =>
    act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
  await comeBack();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("status")).not.toBeInTheDocument();

  fetch.mockRejectedValueOnce(new Error("offline"));
  await comeBack();
  expect(screen.queryByRole("status")).not.toBeInTheDocument();

  fetch.mockImplementation(async () => new Response(page("index-new")));
  await comeBack();
  expect(await screen.findByText(/new version of the CRM/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Refresh" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Later" }));
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});
