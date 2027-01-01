import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { compsInText } from "./museComps";
import MuseAnalysisText, { parseMuseText } from "./MuseAnalysisText";

const sample = `161 Cliff Heights Cir, Dallas, TX 75241 — 3bd/2ba.

NUMBERS
- Asking: started $200,000, now $150,000 minimum.
- ARV: CRM says $261,078. Treat as optimistic:
all 5 comps fall outside the rules.

RISKS / UNVERIFIED
1. City $20K program: get the paperwork.
2. Foundation scope: get the quote in writing.

NEXT STEP
Call her now: lock **$140K** in writing.`;

describe("Muse analysis layout", () => {
  it("splits headings, bullets, numbered points and paragraphs", () => {
    expect(parseMuseText(sample).map((b) => b.type)).toEqual([
      "p",
      "heading",
      "ul",
      "heading",
      "ol",
      "heading",
      "p",
    ]);
    // A wrapped line stays with its bullet.
    expect(parseMuseText(sample)[2].items[1]).toMatch(
      /optimistic: all 5 comps/,
    );
  });

  it("shows headed sections with real lists and bold labels", () => {
    render(<MuseAnalysisText text={sample} />);
    expect(
      screen.getByRole("heading", { name: "RISKS / UNVERIFIED" }),
    ).toBeInTheDocument();
    const [bullets, numbered] = screen.getAllByRole("list");
    expect(bullets.tagName).toBe("UL");
    expect(numbered.tagName).toBe("OL");
    expect(within(bullets).getAllByRole("listitem")).toHaveLength(2);
    expect(within(bullets).getByText("Asking:", { exact: false }).tagName).toBe(
      "STRONG",
    );
    expect(screen.getByText("$140K").tagName).toBe("STRONG");
  });

  it("breaks up a section written as one long paragraph", () => {
    const text = `EXIT MATH

A) CASH ASSIGNMENT (best): Contract $240K, i.e. at ARV. B) SUBJECT-TO: Does not fit. C) SELLER FINANCE (fallback): $335K price.

SELLER PITCH (Hawa + stepdaughter together) Angle: grief, not price. Opening: "Hawa, I'm sorry." Objections: "It's worth $429K" → show the comps.`;
    const blocks = parseMuseText(text);
    expect(blocks.map((b) => b.type)).toEqual([
      "heading",
      "letters",
      "heading",
      "p",
      "p",
      "p",
    ]);
    expect(blocks[1].items).toEqual([
      "A) CASH ASSIGNMENT (best): Contract $240K, i.e. at ARV.",
      "B) SUBJECT-TO: Does not fit.",
      "C) SELLER FINANCE (fallback): $335K price.",
    ]);
    expect(blocks[2]).toMatchObject({
      text: "SELLER PITCH",
      note: "Hawa + stepdaughter together",
    });
    render(<MuseAnalysisText text={text} />);
    expect(screen.getByText("A) CASH ASSIGNMENT (best):").tagName).toBe(
      "STRONG",
    );
    expect(screen.getByText("Objections:").tagName).toBe("STRONG");
  });

  it("reads a capitals line with a note as one heading", () => {
    const text =
      "WHAT IT IS (public check 12/23/2026)\n- Vacant lot\nLOT VALUE — ACTIVE COMPETITION (asks, Dec 2026)\n- $55,000";
    expect(parseMuseText(text)).toEqual([
      { type: "heading", text: "WHAT IT IS", note: "public check 12/23/2026" },
      { type: "ul", items: ["Vacant lot"] },
      {
        type: "heading",
        text: "LOT VALUE — ACTIVE COMPETITION",
        note: "asks, Dec 2026",
      },
      { type: "ul", items: ["$55,000"] },
    ]);
  });

  it("leaves ordinary paragraphs alone", () => {
    const text = "ARV MAO is about $257K. Plan B) is to list it: see below.";
    expect(parseMuseText(text)).toEqual([{ type: "p", text, labels: true }]);
  });

  it("never renders Muse's text as HTML", () => {
    const { container } = render(
      <MuseAnalysisText text={'<img src=x onerror="alert(1)">'} />,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText(/<img src=x/)).toBeInTheDocument();
  });

  describe("comps run together in a sentence", () => {
    const comps =
      "- ARV basis (SOLD comps only): 2398 Stair St, updated 3-unit, 3,024 sqft, sold $304,500 on 2026-02-06; 8451 Navy St, renovated 4-unit, 4,074 sqft, sold $335,000 on 2025-09-04; 1461 Clark St, 2,838 sqft near Clark Park, sold $340,000 on 2026-02-27; 1532 Livernois Ave, same street, 1,524 sqft, sold $230,000 on 2025-09-21. That supports $250K.";

    it("shows one row per comp, and keeps the rest of the text", () => {
      const { container } = render(<MuseAnalysisText text={comps} />);
      const rows = within(
        screen.getByRole("list", { name: "Comps" }),
      ).getAllByRole("listitem");
      expect(rows).toHaveLength(4);
      expect(rows[0]).toHaveTextContent(
        "2398 Stair Stupdated 3-unit · 3,024 sqft$304,500Sold Feb 6, 2026$101/sq ft",
      );
      expect(rows[2]).toHaveTextContent("2,838 sqft near Clark Park");
      expect(screen.getByText("ARV basis (SOLD comps only):").tagName).toBe(
        "STRONG",
      );
      expect(container).toHaveTextContent(/That supports \$250K\.$/);
    });

    it("reads the other ways a sale is written", () => {
      const found = compsInText(
        "1 Oak St — sold 1/5/2026 for $200K; 22 5th Ave: $210,000 (sold Mar 2026); 3 Elm St, 1,000 sqft, $150/sqft, pending at $150,000",
      );
      expect(
        found.comps.map((c) => [c.address, c.price, c.status, c.date]),
      ).toEqual([
        ["1 Oak St", "$200K", "sold", "Jan 5, 2026"],
        ["22 5th Ave", "$210,000", "sold", "Mar 2026"],
        ["3 Elm St", "$150,000", "pending", ""],
      ]);
    });

    it("reads comps given one to a bullet", () => {
      render(
        <MuseAnalysisText
          text={"- 1 Oak St, sold $200,000\n- 2 Elm St, sold $210,000"}
        />,
      );
      expect(screen.getAllByRole("list", { name: "Comps" })).toHaveLength(2);
    });

    it("keeps what Muse says after a comp, and copies them all", async () => {
      const writeText = vi.fn().mockResolvedValue();
      vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
      render(
        <MuseAnalysisText
          address="1014 Waterman St, Detroit, MI 48209"
          text={`SOLD COMPS
- 8055 Gartner St: $125,000 sold 2026-07-08, 6bd/2ba duplex, 1,368 sqft, 0.85 mi, condition unknown. Note a conflicting $150K Mar 2026 entry on the same page - verify in MLS.
- 2398 Stair St: $304,500 sold 2026-02-06, 3-unit (not duplex), 8bd/3.5ba, updated - ceiling only; re-listed at $315K and sitting.
- Competition (active, not ARV): 8397 Lane St renovated duplex asking $245K unsold.`}
        />,
      );
      expect(screen.getAllByRole("list", { name: "Comps" })).toHaveLength(2);
      expect(
        screen.getByText("re-listed at $315K and sitting."),
      ).toBeInTheDocument();
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Copy comps" }));
      });
      expect(writeText)
        .toHaveBeenCalledWith(`Comparable sales for 1014 Waterman St, Detroit, MI 48209

1. 8055 Gartner St
   $125,000 · Sold Jul 8, 2026 · $91/sq ft
   6bd/2ba duplex · 1,368 sqft · 0.85 mi · condition unknown
   Note: a conflicting $150K Mar 2026 entry on the same page - verify in MLS.

2. 2398 Stair St
   $304,500 · Sold Feb 6, 2026
   3-unit (not duplex) · 8bd/3.5ba · updated - ceiling only
   Note: re-listed at $315K and sitting.`);
      expect(screen.getByText("Copied")).toBeInTheDocument();
      vi.unstubAllGlobals();
    });

    it("leaves other text as it was", () => {
      for (const text of [
        "Asking: started $200,000; now $150,000 minimum.",
        "Comp check: 1 Oak St sold $200,000, but it's far; treat with care.",
        "3 sold comps; 2 pending.",
      ])
        expect(compsInText(text)).toBeNull();
    });
  });
});
