// html2canvas draws from a copy of the page, which downloads the page's CSS
// files again. After a new version is deployed, a tab still open on the old
// one can't get them any more, and the document came out with no styles. So
// the copy gets the styles this page already has (html2canvas `onclone`).
export function keepPageStyles(copy) {
  const sheets = [...document.styleSheets];
  copy.querySelectorAll('link[rel="stylesheet"]').forEach((link) => {
    const sheet = sheets.find((s) => s.href && s.href === link.href);
    let css = "";
    try {
      css = [...sheet.cssRules].map((rule) => rule.cssText).join("\n");
    } catch {
      // Another site's file (Google Fonts): can't be read, and stays put.
    }
    if (!css) return;
    const style = copy.createElement("style");
    style.textContent = css;
    link.replaceWith(style);
  });
}
