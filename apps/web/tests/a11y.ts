import axe from "axe-core";
import type { Result } from "axe-core";
import { expect } from "vitest";

axe.configure({
  // jsdom doesn't compute real CSS colours
  rules: [{ id: "color-contrast", enabled: false }]
});

const formatViolations = (violations: Result[]) => {
  return violations
    .map((violation) => {
      const { help, helpUrl, id, impact, nodes } = violation;

      const nodeMessages = nodes
        .map((node) => {
          const { html } = node;
          return `  - ${html}`;
        })
        .join("\n");

      return `[${impact?.toUpperCase() ?? "unknown"}] ${id}: ${help}\nMore info: ${helpUrl}\n${nodeMessages}`;
    })
    .join("\n\n");
};

expect.extend({
  async toHaveNoAccessibilityViolations(received: HTMLElement) {
    // jsdom cannot postMessage into nested iframes (e.g. Google Maps embed);
    // axe still validates the <iframe> tag itself (such as frame-title).
    const results = await axe.run(received, { iframes: false });
    const violations = results.violations;

    if (violations.length === 0) {
      return {
        pass: true,
        message: () => "Expected accessibility violations, but none were found."
      };
    }

    const violationMessages = formatViolations(violations);

    return {
      pass: false,
      message: () => `Accessibility violations found:\n\n${violationMessages}`
    };
  }
});
