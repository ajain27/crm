import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Save } from "lucide-react";
import { ActionButton } from "./ModalActions";

describe("ActionButton", () => {
  it("shows a spinner instead of its icon while busy", () => {
    const { container, rerender } = render(
      <ActionButton icon={Save} label="Save" />,
    );
    expect(container.querySelector(".spinner")).toBeNull();
    expect(container.querySelector("svg")).not.toBeNull();

    rerender(<ActionButton icon={Save} label="Saving…" busy />);
    expect(container.querySelector(".spinner")).not.toBeNull();
    expect(container.querySelector("svg")).toBeNull();
    expect(screen.getByRole("button")).toHaveAttribute("aria-busy", "true");
  });
});
