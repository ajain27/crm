import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import MuseVerdict from "./MuseVerdict";
import { museVerdict, readable } from "./verdictAnswers";

const result = `EXIT COMPARISON
1. CASH ASSIGNMENT (best): Contract $18K-$22K, 30-45 day close, assign $25K-$30K, fee $5K-$8K.
2. SUBJECT-TO: Does not fit.
3. SELLER FINANCE (fallback if he won't move on price): $35K price.`;

describe("Muse's verdict", () => {
  it("shows what Muse sent", () => {
    const verdict = {
      bestNumber: "$20K",
      bestExit: "Cash assignment",
      walkAway: "$22K",
    };
    render(<MuseVerdict analysis={{ verdict, result }} />);
    const shown = (label) => screen.getByText(label).nextSibling.textContent;
    expect(shown("Best number")).toBe("$20K");
    expect(shown("Best exit strategy")).toBe("Cash assignment");
    expect(shown("Walk-away number")).toBe("$22K");
    expect(readable({ verdict, result })).toMatch(
      /^Best number: \$20K\.\nBest exit strategy: Cash assignment\./,
    );
  });

  it("reads older analyses, without making up a missing number", () => {
    expect(museVerdict({ result })).toEqual({
      bestNumber: "$18K-$22K",
      bestExit: "CASH ASSIGNMENT",
      walkAway: "",
    });
    render(<MuseVerdict analysis={{ result }} />);
    expect(screen.getByText("Not in this analysis")).toBeInTheDocument();
  });

  it("finds answers labelled in the write-up", () => {
    expect(
      museVerdict({
        result:
          "- **Best number:** $140,000.\n- Best exit: Novation\n- Walk-away: $152.5K.",
      }),
    ).toEqual({
      bestNumber: "$140,000",
      bestExit: "Novation",
      walkAway: "$152.5K",
    });
  });

  it("shows nothing when the analysis has none of it", () => {
    const { container } = render(
      <MuseVerdict analysis={{ result: "He may walk away. ARV $250k." }} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
