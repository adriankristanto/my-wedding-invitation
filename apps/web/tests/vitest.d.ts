import "vitest";

declare module "vitest" {
  interface Matchers<R> {
    toHaveNoAccessibilityViolations: () => Promise<R>;
  }
}
