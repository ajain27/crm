// html2canvas 1.4 reads only rgb()/hsl() colors, and throws on the
// newer ones the app's styles produce (Tailwind 4's oklch, color-mix()
// computed as color(srgb …)). In its copy of the page, every color an
// element uses is turned into rgb first, and shadows and gradients that
// use one are dropped.
const MODERN_COLOR = /\b(color|oklch|oklab|lab|lch|color-mix|hwb)\(/i;
const COLOR_PROPS = [
  "color",
  "background-color",
  "border-top-color",
  "border-right-color",
  "border-bottom-color",
  "border-left-color",
  "outline-color",
  "text-decoration-color",
  "column-rule-color",
  "caret-color",
  "fill",
  "stroke",
];
const DROP_IF_MODERN = ["box-shadow", "text-shadow", "background-image"];

let probe = null;
// Any CSS color → "rgba(r, g, b, a)", by painting one pixel with it.
export function toRgb(value) {
  if (!probe) {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    probe = canvas.getContext("2d", { willReadFrequently: true });
  }
  if (!probe) return "rgba(0, 0, 0, 0)";
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = "rgba(0, 0, 0, 0)";
  probe.fillStyle = value;
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = probe.getImageData(0, 0, 1, 1).data;
  return `rgba(${r}, ${g}, ${b}, ${Math.round((a / 255) * 1000) / 1000})`;
}

export function plainColors(root) {
  const view = root.ownerDocument.defaultView || window;
  [root, ...root.querySelectorAll("*")].forEach((el) => {
    const computed = view.getComputedStyle(el);
    COLOR_PROPS.forEach((prop) => {
      const value = computed.getPropertyValue(prop);
      if (value && MODERN_COLOR.test(value)) {
        el.style.setProperty(prop, toRgb(value), "important");
      }
    });
    DROP_IF_MODERN.forEach((prop) => {
      const value = computed.getPropertyValue(prop);
      if (value && MODERN_COLOR.test(value)) {
        el.style.setProperty(prop, "none", "important");
      }
    });
  });
}
