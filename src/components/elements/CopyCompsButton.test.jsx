import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import CopyCompsButton from "./CopyCompsButton";

afterEach(() => vi.unstubAllGlobals());

const copyWith = async (writeText) => {
  const write = vi.fn();
  vi.stubGlobal("navigator", { clipboard: { writeText, write } });
  render(<CopyCompsButton getText={() => "1. 9 Elm St"} />);
  await act(async () => fireEvent.click(screen.getByRole("button")));
  return write;
};

it("copies the comps as plain text, never a table", async () => {
  const writeText = vi.fn().mockResolvedValue();
  const write = await copyWith(writeText);
  expect(writeText).toHaveBeenCalledWith("1. 9 Elm St");
  expect(write).not.toHaveBeenCalled();
  expect(screen.getByText("Copied")).toBeInTheDocument();
});

it("says so when it can't copy", async () => {
  await copyWith(vi.fn().mockRejectedValue(new Error("blocked")));
  expect(screen.getByText("Couldn't copy")).toBeInTheDocument();
});
