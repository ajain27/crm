import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import CompsNoteView from "./CompsNoteView";
import { formatCompsNote } from "./compsNote";

describe("CompsNoteView", () => {
  it("shows each call's note in bold, other notes as written", () => {
    const { container } = render(
      <CompsNoteView
        notes={
          "Seller Name: Teremy\n\nCall 1 (11/6/2026): wants an offer\n\nCall 2 (11/6/2026): offered 600k"
        }
      />,
    );
    expect(
      [...container.querySelectorAll("strong")].map((el) => el.textContent),
    ).toEqual([
      "Call 1 (11/6/2026): wants an offer",
      "Call 2 (11/6/2026): offered 600k",
    ]);
    expect(container.textContent).toContain("Seller Name: Teremy");
  });

  it("shows the deal's ARV, not the one its comps came to", () => {
    const notes = formatCompsNote({
      address: "824 N Union Ave",
      arvEstimate: 100000,
      rentEstimate: 925,
      property: {},
      topComps: [],
      summary: "ARV $100K from 2026 sold comps; oil tanks limit financing.",
    });
    const text = (record) =>
      render(<CompsNoteView notes={notes} record={record} />).container
        .textContent;
    const deal = text({ arv: 90000 });
    expect(deal).toContain("$90,000");
    expect(deal).toContain("Oil tanks limit financing.");
    expect(deal).not.toMatch(/\$100/);
    // The same ARV, none, or a vacant lot's comps: as written.
    for (const record of [
      { arv: "$100,000" },
      undefined,
      { arv: 90000, compsResult: { lot: { share: 0.1 } } },
    ]) {
      expect(text(record)).toContain("$100,000");
      expect(text(record)).toContain("ARV $100K");
    }
  });
});
