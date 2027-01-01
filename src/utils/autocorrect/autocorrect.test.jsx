import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import raw from "./words.txt?raw";
import { correctWord, parseWords } from "./correctWord";
import { isWritingField } from "./fields";
import { installAutocorrect } from "./autocorrect";

const words = parseWords(raw);
const fix = (text) =>
  text
    .split(" ")
    .map((word) => correctWord(word, words) || word)
    .join(" ");

describe("correctWord", () => {
  it("corrects slips of fast typing", () => {
    expect(fix("teh sellr wnats to clsoe in two mnths")).toBe(
      "the seller wants to close in two months",
    );
    expect(fix("kitchn has lekaing pipes and gargae conditon is bad")).toBe(
      "kitchen has leaking pipes and garage condition is bad",
    );
    expect(fix("i dont recieve calll")).toBe("I don't receive call");
    expect(fix("Teh Recieved")).toBe("The Received");
  });

  it("leaves names, trade words and shorthand alone", () => {
    const text =
      "patel ankit nguyen lamberth blodgett zillow arv novation subto emd " +
      "heloc comps fsbo pls appt colour neighbour TX ARV Jhon McKinney";
    expect(fix(text)).toBe(text);
  });

  it("leaves a word alone when more than one could be meant", () => {
    expect(correctWord("thes", words)).toBeNull();
  });

  it("still corrects common typos before the word list has loaded", () => {
    expect(correctWord("recieve", null)).toBe("receive");
    expect(correctWord("kitchn", null)).toBeNull();
  });
});

describe("isWritingField", () => {
  const field = (html) => {
    document.body.innerHTML = html;
    return document.body.querySelector("input, textarea");
  };
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it.each([
    "<textarea></textarea>",
    '<input name="subject">',
    '<input name="sellerMotivation">',
    '<input placeholder="Additional description (optional)">',
  ])("covers %s", (html) => expect(isWritingField(field(html))).toBe(true));

  it.each([
    '<input name="sellerName">',
    '<input name="address">',
    '<input type="email" name="note">',
    '<input type="password">',
    '<input placeholder="Search anything">',
    '<input placeholder="$0">',
    '<input placeholder="Agent name">',
    "<div><span>FIRST_NAME</span><input></div>",
    "<label>City <input></label>",
    '<input placeholder="—">',
    "<textarea readonly></textarea>",
    '<div data-autocorrect="off"><textarea></textarea></div>',
  ])("leaves %s alone", (html) =>
    expect(isWritingField(field(html))).toBe(false),
  );
});

describe("installAutocorrect", () => {
  let stop;
  beforeEach(() => {
    localStorage.clear();
    stop = installAutocorrect({ loadWords: () => Promise.resolve(words) });
  });
  afterEach(() => {
    stop();
    cleanup();
  });

  function Notes() {
    const [text, setText] = useState("");
    return (
      <>
        <textarea
          aria-label="Notes"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <output>{text}</output>
      </>
    );
  }

  async function open() {
    render(<Notes />);
    const box = screen.getByLabelText("Notes");
    box.focus();
    await Promise.resolve();
    return box;
  }

  async function type(box, text) {
    for (const data of text) {
      fireEvent.input(box, {
        target: { value: box.value + data },
        inputType: "insertText",
        data,
      });
      await Promise.resolve();
    }
  }

  it("corrects the word before a space, in the page's own state too", async () => {
    const box = await open();
    await type(box, "seller wnats, teh kitchn fixed");
    expect(box.value).toBe("seller wants, the kitchen fixed");
    expect(screen.getByRole("status").textContent).toBe(box.value);
    expect(box.selectionStart).toBe(box.value.length);
    expect(box.spellcheck).toBe(true);
  });

  it("corrects the last word when the field is left", async () => {
    const box = await open();
    await type(box, "new kitchn.");
    fireEvent.focusOut(box); // another window, the field still in use
    expect(box.value).toBe("new kitchn.");
    box.blur();
    expect(box.value).toBe("new kitchen.");
    expect((await screen.findByRole("status")).textContent).toBe(box.value);
    // Nothing typed this time: left as it is.
    fireEvent.change(box, { target: { value: "teh" } });
    box.focus();
    box.blur();
    expect(box.value).toBe("teh");
  });

  it("leaves links, emails and placeholders alone", async () => {
    const box = await open();
    const text = "{{teh}} www.teh.com teh@teh.com ";
    await type(box, text);
    expect(box.value).toBe(text);
  });

  it("puts the word back on Backspace, and then leaves it alone", async () => {
    const box = await open();
    await type(box, "teh ");
    expect(box.value).toBe("the ");
    fireEvent.keyDown(box, { key: "Backspace" });
    expect(box.value).toBe("teh ");
    await type(box, "teh ");
    expect(box.value).toBe("teh teh ");
    expect(JSON.parse(localStorage.getItem("autocorrectIgnored"))).toEqual([
      "teh",
    ]);
  });
});
