// Keeps docs/TECHNICAL_DOCUMENTATION.md (the About window and its PDF) in
// step with the code: a new API function, page, Leads tab or Firestore
// collection that the document doesn't mention fails the suite, and so the
// pre-commit hook. Update the document (and its "Last updated" date) in the
// same change.
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { VIEWS, LEAD_TABS } from "../crm/components/viewRoute";

const root = resolve(__dirname, "../../..");
const doc = readFileSync(
  resolve(root, "docs/TECHNICAL_DOCUMENTATION.md"),
  "utf8",
);

describe("technical documentation", () => {
  it("names every server function in api/", () => {
    const functions = readdirSync(resolve(root, "api")).filter((f) =>
      f.endsWith(".js"),
    );
    const missing = functions.filter((f) => !doc.includes(`api/${f}`));
    expect(missing).toEqual([]);
  });

  it("names every page and Leads tab", () => {
    const missing = [...VIEWS, ...LEAD_TABS].filter(
      (id) => !doc.includes(`\`${id}\``),
    );
    expect(missing).toEqual([]);
  });

  it("names every Firestore collection the app uses", () => {
    const sources = [
      "src/firebase/firestoreService.js",
      "src/firebase/doNotCallStore.js",
      "src/firebase/buyerReportStore.js",
      "src/firebase/importedListingsStore.js",
      "src/firebase/listingCompsStore.js",
      "src/firebase/museAnalysisStore.js",
      "src/firebase/publicRecordsStore.js",
      "src/firebase/hedgeFundsStore.js",
      "src/firebase/remindersStore.js",
      "src/firebase/smsStore.js",
    ].map((p) => readFileSync(resolve(root, p), "utf8"));
    const collections = new Set();
    for (const source of sources) {
      for (const m of source.matchAll(/collection\(db,\s*"([^"]+)"/g))
        collections.add(m[1]);
      for (const m of source.matchAll(/doc\(db,\s*"([^"]+)"/g))
        collections.add(m[1]);
    }
    const missing = [...collections].filter((c) => !doc.includes(`\`${c}\``));
    expect(missing).toEqual([]);
  });

  it("has a Last updated date and a history entry for it", () => {
    const date = doc.match(/\*\*Last updated:\*\*\s*(\d{4}-\d{2}-\d{2})/)?.[1];
    expect(date).toBeTruthy();
    expect(doc).toMatch(new RegExp(`\\|\\s*${date}\\s*\\|`));
  });

  it("has its UML diagrams", () => {
    expect((doc.match(/```mermaid/g) || []).length).toBeGreaterThanOrEqual(8);
  });
});
