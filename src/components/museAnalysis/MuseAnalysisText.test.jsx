import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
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
});
