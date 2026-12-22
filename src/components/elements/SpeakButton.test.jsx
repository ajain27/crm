import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SpeakButton, {
  speakableText,
  speechChunks,
  stopSpeaking,
} from "./SpeakButton";

class Utterance {
  constructor(text) {
    this.text = text;
  }
}

const VOICES = [
  { name: "Samantha", lang: "en-US", voiceURI: "us-1" },
  { name: "Daniel", lang: "en-GB", voiceURI: "gb-1" },
  { name: "Rishi", lang: "en-IN", voiceURI: "in-1" },
  { name: "Amélie", lang: "fr-CA", voiceURI: "fr-1" },
];

let spoken;
beforeEach(() => {
  spoken = [];
  window.SpeechSynthesisUtterance = Utterance;
  window.speechSynthesis = {
    speak: vi.fn((u) => spoken.push(u)),
    cancel: vi.fn(),
    getVoices: () => VOICES,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
});
afterEach(() => {
  act(() => stopSpeaking());
  window.localStorage.removeItem("speakRate");
  window.localStorage.removeItem("speakVoice");
  delete window.speechSynthesis;
  delete window.SpeechSynthesisUtterance;
});

const said = () => spoken.map((u) => u.text);
const finish = () => act(() => spoken.at(-1).onend());
const text = "One. Two. Three.";

describe("SpeakButton", () => {
  it("reads sentence by sentence, and stops when clicked again", () => {
    render(<SpeakButton text={text} label="Read" />);
    fireEvent.click(screen.getByRole("button", { name: "Read" }));
    expect(said()).toEqual(["One."]);
    finish();
    expect(said()).toEqual(["One.", "Two."]);
    const speaker = screen.getByRole("button", { pressed: true });
    fireEvent.click(speaker);
    expect(window.speechSynthesis.cancel).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Read" })).toBeInTheDocument();
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("offers Play again from the start when the reading ends", () => {
    render(<SpeakButton text="Short." label="Read" />);
    fireEvent.click(screen.getByRole("button", { name: "Read" }));
    expect(screen.getByRole("region", { name: "Read" })).toBeInTheDocument();
    finish();
    expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
  });

  it("pauses and plays on from the same sentence", () => {
    render(<SpeakButton text={text} label="Read" />);
    fireEvent.click(screen.getByRole("button", { name: "Read" }));
    finish();
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    // A cut-off piece ending doesn't move on.
    act(() => spoken.at(-1).onend());
    expect(said()).toEqual(["One.", "Two."]);
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(said().at(-1)).toBe("Two.");
  });

  it("drags to where to listen from", () => {
    vi.useFakeTimers();
    try {
      render(<SpeakButton text={text} label="Read" />);
      fireEvent.click(screen.getByRole("button", { name: "Read" }));
      const slider = screen.getByRole("slider", {
        name: "Where to listen from",
      });
      fireEvent.change(slider, { target: { value: "2" } });
      expect(screen.getByText("3/3")).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(300));
      expect(said().at(-1)).toBe("Three.");
    } finally {
      vi.useRealTimers();
    }
  });

  it("changes the speed, picking up the current sentence again", () => {
    render(<SpeakButton text={text} label="Read" />);
    fireEvent.click(screen.getByRole("button", { name: "Read" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Speed" }), {
      target: { value: "1.5" },
    });
    expect(spoken.at(-1)).toMatchObject({ text: "One.", rate: 1.5 });
    expect(window.localStorage.getItem("speakRate")).toBe("1.5");
  });

  it("picks a voice by accent, English ones only, and remembers it", () => {
    render(<SpeakButton text={text} label="Read" />);
    fireEvent.click(screen.getByRole("button", { name: "Read" }));
    const picker = screen.getByRole("combobox", { name: "Voice and accent" });
    const groups = [...picker.querySelectorAll("optgroup")].map((g) =>
      g.getAttribute("label"),
    );
    expect(groups).toHaveLength(3);
    expect(picker.textContent).not.toMatch(/Amélie/);
    fireEvent.change(picker, { target: { value: "gb-1" } });
    expect(spoken.at(-1)).toMatchObject({
      text: "One.",
      voice: VOICES[1],
      lang: "en-GB",
    });
    expect(window.localStorage.getItem("speakVoice")).toBe("gb-1");
  });

  it("reads one thing at a time", () => {
    render(
      <>
        <SpeakButton text="Notes." label="Notes" />
        <SpeakButton text="Analysis." label="Analysis" />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Notes" }));
    fireEvent.click(screen.getByRole("button", { name: "Analysis" }));
    expect(screen.getAllByRole("region")).toHaveLength(1);
    expect(
      screen.getByRole("region", { name: "Analysis" }),
    ).toBeInTheDocument();
  });

  it("stops reading when the window closes", () => {
    const view = render(<SpeakButton text="Notes." label="Read" />);
    fireEvent.click(screen.getByRole("button", { name: "Read" }));
    window.speechSynthesis.cancel.mockClear();
    view.unmount();
    expect(window.speechSynthesis.cancel).toHaveBeenCalled();
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("is hidden with nothing to read, or no voice in the browser", () => {
    const { rerender } = render(<SpeakButton text="  " />);
    expect(screen.queryByRole("button")).toBeNull();
    delete window.speechSynthesis;
    rerender(<SpeakButton text="Notes." />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("speakableText", () => {
  it("drops markdown, table pipes and links, and pauses at each line", () => {
    expect(
      speakableText(
        "## NUMBERS\n- **ARV:** ~$410K\n| Comp | Price |\n|---|---|\n| 1 Oak | $354K |\nSee https://x.com/a",
      ),
    ).toBe("NUMBERS. ARV: about $410K. Comp, Price. 1 Oak, $354K. See link.");
  });
});

describe("speechChunks", () => {
  it("gives a sentence at a time, keeping numbers whole", () => {
    expect(
      speechChunks("Rent $2,850 = ~1.1% of all-in. Refi at 75%! Works? Yes"),
    ).toEqual([
      "Rent $2,850 = ~1.1% of all-in.",
      "Refi at 75%!",
      "Works?",
      "Yes",
    ]);
  });

  it("splits a very long sentence between words", () => {
    const text = "word ".repeat(100).trim();
    const chunks = speechChunks(text, 50);
    expect(chunks.every((c) => c.length <= 50)).toBe(true);
    expect(chunks.join(" ")).toBe(text);
  });
});
