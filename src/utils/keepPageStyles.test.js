import { afterEach, expect, it, vi } from "vitest";
import { keepPageStyles } from "./keepPageStyles";

afterEach(() => vi.restoreAllMocks());

it("gives a PDF's copy of the page the styles already loaded, not the file", () => {
  const app = "https://crm.test/assets/index-old.css";
  const fonts = "https://fonts.test/css2";
  vi.spyOn(document, "styleSheets", "get").mockReturnValue([
    {
      href: app,
      cssRules: [{ cssText: ".a { color: red; }" }, { cssText: ".b {}" }],
    },
    {
      href: fonts,
      get cssRules() {
        throw new Error("SecurityError");
      },
    },
  ]);
  const copy = document.implementation.createHTMLDocument();
  copy.head.innerHTML = `<link rel="stylesheet" href="${fonts}"><link rel="stylesheet" href="${app}">`;
  keepPageStyles(copy);
  const [first, second] = copy.head.querySelectorAll("link, style");
  expect(first.href).toBe(fonts);
  expect(second.tagName).toBe("STYLE");
  expect(second.textContent).toBe(".a { color: red; }\n.b {}");
  expect(copy.head.querySelectorAll("link")).toHaveLength(1);
});
