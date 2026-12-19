import { paginateBlocks, techDocFilename } from "./techDocPdf";

const block = (tagName, height) => ({ tagName, height });
const heightOf = (b) => b.height;
const tags = (pages) => pages.map((p) => p.map((b) => b.tagName));

describe("paginateBlocks", () => {
  it("fills a page, then starts the next between blocks", () => {
    const blocks = [block("P", 40), block("P", 40), block("P", 40)];
    expect(paginateBlocks(blocks, heightOf, 100).map((p) => p.length)).toEqual([
      2, 1,
    ]);
  });

  it("keeps a heading with what follows it", () => {
    const blocks = [block("P", 60), block("H2", 20), block("TABLE", 50)];
    expect(tags(paginateBlocks(blocks, heightOf, 100))).toEqual([
      ["P"],
      ["H2", "TABLE"],
    ]);
  });

  it("gives a block taller than a page a page of its own", () => {
    const blocks = [block("P", 30), block("DIV", 250), block("P", 30)];
    expect(tags(paginateBlocks(blocks, heightOf, 100))).toEqual([
      ["P"],
      ["DIV"],
      ["P"],
    ]);
  });
});

describe("techDocFilename", () => {
  it("includes the document's date", () => {
    expect(techDocFilename("2026-12-18")).toBe(
      "you-win-estates-crm-technical-documentation-2026-12-18.pdf",
    );
  });
});
