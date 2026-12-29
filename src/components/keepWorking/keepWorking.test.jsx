import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import Modal from "../modal/Modal";
import Page from "./Page";
import { useKeepWorking, useKeptPages } from "./keepWorking";

function Work({ onClose }) {
  const [busy, setBusy] = useState(true);
  useKeepWorking(busy);
  return (
    <>
      <button onClick={() => setBusy(false)}>Finish</button>
      <Modal isOpen onClose={onClose} title="Sending">
        Sending emails
      </Modal>
    </>
  );
}

function App({ view, enabled = true, onClose = () => {} }) {
  const { kept, report } = useKeptPages(view, enabled);
  return [...kept, view].map((v) => (
    <Page key={v} view={v} shown={v === view} report={report}>
      {v === "work" ? <Work onClose={onClose} /> : <p>Other page</p>}
    </Page>
  ));
}

describe("keepWorking", () => {
  it("hides a busy page and its open window, and frees the page's scroll and Escape", () => {
    const onClose = vi.fn();
    const { rerender } = render(<App view="work" onClose={onClose} />);
    expect(document.body.style.overflow).toBe("hidden");

    rerender(<App view="other" onClose={onClose} />);
    expect(screen.getByText("Other page")).toBeVisible();
    expect(screen.getByText("Sending emails")).not.toBeVisible();
    expect(document.body.style.overflow).toBe("");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();

    rerender(<App view="work" onClose={onClose} />);
    expect(screen.getByText("Sending emails")).toBeVisible();
  });

  it("keeps a page that finished while away until it's seen, then lets it close", () => {
    const { rerender } = render(<App view="work" />);
    rerender(<App view="other" />);
    fireEvent.click(screen.getByText("Finish"));
    expect(screen.getByText("Finish")).toBeInTheDocument();
    rerender(<App view="work" />);
    rerender(<App view="other" />);
    expect(screen.queryByText("Finish")).toBeNull();
  });

  it("drops hidden pages on signing out", () => {
    const { rerender } = render(<App view="work" />);
    rerender(<App view="other" />);
    rerender(<App view="other" enabled={false} />);
    expect(screen.queryByText("Finish")).toBeNull();
  });
});
