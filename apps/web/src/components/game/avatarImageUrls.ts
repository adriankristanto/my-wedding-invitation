// Reuse the same sanitized SVG as the dialogue and avatar editor. Phaser
// needs explicit intrinsic dimensions when decoding an SVG as a texture.
export function avatarImageUrls(container: HTMLDivElement) {
  return Array.from(container.querySelectorAll("svg"), (element) => {
    const svg = element.cloneNode(true) as SVGSVGElement;
    svg.setAttribute("width", "142");
    svg.setAttribute("height", "384");
    return (
      "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.outerHTML)
    );
  });
}
