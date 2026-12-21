import { expect, test } from "@playwright/test";
import { URL } from "node:url";
import { resolve } from "node:path";

const origin = "https://invite.test";
const guest = {
  name: "Alice & 王先生",
  seatLimit: 2,
  wish: null,
  character: null,
  rsvp: {
    isAttending: true,
    attendanceCount: 1,
    revision: 1,
    attendanceInferred: false,
    dietaryRestrictions: "",
    updatedAt: "2026-12-01T00:00:00Z"
  }
};

// Reproduce the production font families without contacting Google.
const fonts = [
  [
    "Mona Sans",
    "300 900",
    "normal",
    "@fontsource-variable/mona-sans/files/mona-sans-latin-wght-normal.woff2"
  ],
  [
    "Gotu",
    "400",
    "normal",
    "@fontsource/gotu/files/gotu-latin-400-normal.woff2"
  ],
  [
    "Poly",
    "400",
    "normal",
    "@fontsource/poly/files/poly-latin-400-normal.woff2"
  ],
  [
    "Poly",
    "400",
    "italic",
    "@fontsource/poly/files/poly-latin-400-italic.woff2"
  ]
];

async function mockInvitation(page, defaultLanguage, rsvp = guest.rsvp) {
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "fonts.googleapis.com") {
      return route.fulfill({
        contentType: "text/css",
        body: fonts
          .map(
            ([family, weight, style], index) =>
              `@font-face{font-family:"${family}";font-weight:${weight};font-style:${style};src:url("${origin}/font/${index}") format("woff2")}`
          )
          .join("\n")
      });
    }
    // WebKit also routes Phaser's in-memory images through this handler.
    if (url.protocol === "blob:") return route.continue();
    if (url.origin !== origin) return route.abort();
    const path = url.pathname;
    if (path.startsWith("/font/"))
      return route.fulfill({
        path: resolve("node_modules", fonts[Number(path.split("/").pop())][3])
      });
    if (path === "/api/invites/preview-token")
      return route.fulfill({ json: { ...guest, rsvp, defaultLanguage } });
    if (path === "/" || path.startsWith("/i/"))
      return route.fulfill({ path: "dist/index.html" });
    if (path.startsWith("/assets/") || path === "/favicon.svg")
      return route.fulfill({ path: "dist" + path });
    return route.abort();
  });
}

test("progress follows the visible content and the chevron retires on scroll", async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockInvitation(page, "en", null);
  await page.goto(origin + "/i/preview-token");
  const track = page.locator(".scroll-progress");
  const cue = page.locator(".scroll-cue");
  const open = page.getByRole("button", { name: /tap to open invitation/i });
  await expect(open).toBeVisible();
  await expect(track).toHaveCount(0);
  await open.tap();
  await expect(page.locator("[data-hero-image]")).toBeVisible();
  await expect(track).toBeHidden();

  await page.setViewportSize({ width: 320, height: 510 });
  await expect(cue).toBeVisible();
  await page.getByRole("link", { name: "RSVP" }).tap();
  await expect(page.locator("#rsvp")).toBeVisible();
  await expect(cue).toBeVisible();
  const progress = () =>
    track.evaluate(
      (el) =>
        el.firstElementChild.getBoundingClientRect().width / el.clientWidth
    );
  const header = await page.locator("header").boundingBox();
  expect((await track.boundingBox()).y).toBe(header.y + header.height);
  expect((await track.boundingBox()).height).toBe(4);
  const initial = await progress();
  expect(initial).toBeGreaterThan(0);
  expect(initial).toBeLessThan(1);
  await page.evaluate(() => globalThis.scrollTo(0, 600));
  await expect.poll(progress).toBeGreaterThan(initial);
  await expect(cue).toBeHidden();
  await page.evaluate(() => globalThis.scrollTo(0, 0));
  await expect.poll(progress).toBeCloseTo(initial, 2);
  await expect(cue).toBeHidden();
  await page.evaluate(() =>
    globalThis.scrollTo(0, globalThis.document.body.scrollHeight)
  );
  await expect.poll(progress).toBeCloseTo(1, 3);
  await page.locator("header a").tap();
  await expect(page.locator("[data-hero-image]")).toBeVisible();
  await expect(cue).toBeVisible();
  await page.getByRole("link", { name: /play our story/i }).tap();
  await expect(page.getByRole("radiogroup")).toBeVisible();
  await expect(track).toHaveCount(0);
});

for (const [width, height, motion, language, updating] of [
  [390, 844, "no-preference", "en", false],
  [320, 550, "reduce", "id", false],
  [568, 320, "reduce", "zh-Hant", true]
]) {
  test(
    "RSVP choices reveal the submit action without saving at " + width + "px",
    async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: motion });
      await mockInvitation(page, language, updating ? guest.rsvp : null);
      const saves = [];
      await page.route("**/rsvps/mine", (route) => {
        const payload = route.request().postDataJSON();
        saves.push(payload);
        return route.fulfill({
          json: {
            ...payload,
            revision: payload.expectedRevision + 1,
            updatedAt: "2026-12-20T01:02:03Z"
          }
        });
      });
      await page.goto(origin + "/i/preview-token/details");
      const form = page.locator("#rsvp-form");
      const choices = form.locator("fieldset button");
      const submit = form.locator('button[type="submit"]');
      await expect(choices.first()).toBeVisible();
      await page.evaluate(() => globalThis.document.fonts.ready);

      for (const choice of [0, 0, 1]) {
        await form.evaluate((el) =>
          globalThis.scrollTo(
            0,
            el.getBoundingClientRect().top + globalThis.scrollY - 150
          )
        );
        await choices.nth(choice).tap();
        await expect(choices.nth(choice)).toHaveAttribute(
          "aria-pressed",
          "true"
        );
        await expect(submit).toBeInViewport({ ratio: 1 });
        await expect(form.getByRole("status")).toBeInViewport({ ratio: 1 });
        await expect
          .poll(() =>
            submit.evaluate((el) => globalThis.getComputedStyle(el).boxShadow)
          )
          .not.toBe("none");
        if (width === 390) {
          await expect
            .poll(() =>
              page.evaluate(
                () =>
                  globalThis.document.documentElement.scrollHeight -
                  globalThis.scrollY -
                  globalThis.innerHeight
              )
            )
            .toBeLessThan(2);
          expect((await form.boundingBox()).y).toBeGreaterThan(56);
        }
        expect(saves).toHaveLength(0);
      }
      await submit.tap();
      await expect(page).toHaveURL(origin + "/i/preview-token/confirmed");
      expect(saves).toEqual([
        {
          isAttending: false,
          attendanceCount: 0,
          expectedRevision: updating ? 1 : 0,
          dietaryRestrictions: null
        }
      ]);
    }
  );
}

for (const [width, height] of [
  [568, 320],
  [320, 568]
]) {
  test(`keyboard RSVP choices stay below the navbar at ${width}×${height}`, async ({
    page,
    browserName
  }) => {
    await page.setViewportSize({ width, height });
    await mockInvitation(page, "en", null);
    await page.goto(origin + "/i/preview-token/details");
    const choices = page.locator("#rsvp-form fieldset button");
    const yes = choices.first();
    const no = choices.last();
    await yes.focus();
    await page.evaluate(() => globalThis.document.fonts.ready);
    await yes.press("Space");
    await expect(yes).toHaveAttribute("aria-pressed", "true");
    const expectVisibleFocus = async (button) => {
      await expect(button).toBeFocused();
      await expect(button).toBeInViewport({ ratio: 1 });
      const header = await page.locator("header").boundingBox();
      expect((await button.boundingBox()).y).toBeGreaterThan(
        header.y + header.height
      );
    };
    await expectVisibleFocus(yes);
    // WebKit on macOS needs Option+Tab to include buttons in the tab order.
    await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
    await expectVisibleFocus(no);
    await page.keyboard.press("Enter");
    await expect(no).toHaveAttribute("aria-pressed", "true");
    await expectVisibleFocus(no);
  });
}

for (const [choice, motion] of [
  [0, "reduce"],
  [1, "no-preference"]
]) {
  test(`a repeated attendance tap cannot submit the RSVP (${motion})`, async ({
    page
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: motion });
    await mockInvitation(page, "en", null);
    const saves = [];
    await page.route("**/rsvps/mine", (route) => {
      const payload = route.request().postDataJSON();
      saves.push(payload);
      return route.fulfill({
        json: {
          ...payload,
          revision: payload.expectedRevision + 1,
          updatedAt: "2026-12-20T01:02:03Z"
        }
      });
    });
    await page.goto(origin + "/i/preview-token/details");
    const answer = page.locator("#rsvp-form fieldset button").nth(choice);
    await answer.waitFor();
    await page.evaluate(async () => {
      await globalThis.document.fonts.ready;
      globalThis.scrollTo(0, globalThis.document.body.scrollHeight);
    });
    const box = await answer.boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.touchscreen.tap(x, y);
    // Wait for the real scroll to put Submit underneath the first tap.
    await page.waitForFunction(
      ([x, y]) =>
        globalThis.document
          .elementFromPoint(x, y)
          ?.closest('#rsvp-form button[type="submit"]'),
      [x, y]
    );
    await page.touchscreen.tap(x, y);
    const submit = page.locator('#rsvp-form button[type="submit"]');
    await expect(submit).toBeEnabled();
    expect(saves).toHaveLength(0);
    if (choice === 0) await page.locator("#attendance-count").selectOption("1");
    if (motion === "reduce") {
      await submit.press("Enter");
    } else {
      await page.waitForTimeout(550);
      await page.touchscreen.tap(x, y);
    }
    await expect(page).toHaveURL(origin + "/i/preview-token/confirmed");
    expect(saves).toEqual([
      {
        isAttending: choice === 0,
        attendanceCount: choice === 0 ? 1 : 0,
        expectedRevision: 0,
        dietaryRestrictions: null
      }
    ]);
  });
}

test("an inferred RSVP needs an explicit selection and preserves edits across toggles", async ({
  page
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await mockInvitation(page, "en", {
    ...guest.rsvp,
    attendanceCount: 2,
    attendanceInferred: true
  });
  const saves = [];
  await page.route("**/rsvps/mine", (route) => {
    const payload = route.request().postDataJSON();
    saves.push(payload);
    return route.fulfill({
      json: {
        ...guest.rsvp,
        ...payload,
        revision: payload.expectedRevision + 1,
        attendanceInferred: false
      }
    });
  });
  await page.goto(origin + "/i/preview-token/confirmed");
  const reminder = page.getByText(
    "Please confirm how many guests will be attending."
  );
  await expect(reminder).toBeVisible();
  await page.getByRole("link", { name: /change your rsvp here/i }).tap();
  const form = page.locator("#rsvp-form");
  const count = form.getByRole("combobox");
  const submit = form.locator('button[type="submit"]');
  await expect(count).toHaveValue("");
  await form.getByRole("textbox").fill("No nuts");
  await submit.tap();
  await expect(count).toHaveAttribute("aria-invalid", "true");
  await expect(form.getByRole("alert")).toBeVisible();
  expect(saves).toEqual([]);
  await count.selectOption("1");
  await form.getByRole("button", { name: "No", exact: true }).tap();
  await expect(count).toHaveCount(0);
  await form.getByRole("button", { name: "YES!" }).tap();
  await expect(count).toHaveValue("1");
  await submit.press("Enter");
  await expect(page.getByText("Guests attending: 1")).toBeVisible();
  await expect(reminder).toHaveCount(0);
  expect(saves).toEqual([
    {
      isAttending: true,
      attendanceCount: 1,
      expectedRevision: 1,
      dietaryRestrictions: "No nuts"
    }
  ]);
  await page.getByRole("link", { name: /change your rsvp here/i }).tap();
  await expect(count).toHaveValue("1");
  await count.selectOption("2");
  await expect(
    page.getByRole("heading", { name: "Unsaved Changes" })
  ).toBeVisible();
  await submit.press("Enter");
  await expect(page.getByText("Guests attending: 2")).toBeVisible();
  expect(saves[1].expectedRevision).toBe(2);
});

test("a reduced seat limit clears the invalid selection and preserves the RSVP draft", async ({
  page
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await mockInvitation(page, "en", null);
  const saves = [];
  await page.route("**/rsvps/mine", (route) => {
    const payload = route.request().postDataJSON();
    saves.push(payload);
    if (saves.length === 1)
      return route.fulfill({ status: 409, json: { error: "Conflict" } });
    return route.fulfill({ json: { ...guest.rsvp, ...payload } });
  });
  await page.route(
    "**/api/invites/preview-token",
    (route) =>
      route.fulfill({
        json: { ...guest, seatLimit: 4, rsvp: null, defaultLanguage: "en" }
      }),
    { times: 1 }
  );
  await page.goto(origin + "/i/preview-token/details");
  const form = page.locator("#rsvp-form");
  await form.getByRole("button", { name: "YES!" }).tap();
  const count = form.getByRole("combobox");
  await count.selectOption("4");
  await form.getByRole("textbox").fill("No nuts");
  const submit = form.locator('button[type="submit"]');
  await submit.press("Enter");
  await expect(page.getByRole("alert")).toContainText("seat limit changed");
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
  await expect(count).toHaveValue("");
  await expect(count.locator("option")).toHaveCount(3);
  await expect(form.getByRole("textbox")).toHaveValue("No nuts");
  await submit.press("Enter");
  await expect(count).toBeFocused();
  expect(saves).toHaveLength(1);
  await count.selectOption("2");
  await submit.press("Enter");
  await expect(page.getByText("Guests attending: 2")).toBeVisible();
  expect(saves[1]).toEqual({
    isAttending: true,
    attendanceCount: 2,
    expectedRevision: 0,
    dietaryRestrictions: "No nuts"
  });
});

test("the link language survives an RSVP reload and yields to an explicit choice", async ({
  page
}) => {
  await mockInvitation(page, "en", null);
  await page.goto(origin + "/i/preview-token?lang=id&source=family");
  await page
    .getByRole("button", { name: /ketuk untuk membuka undangan/i })
    .tap();
  await page.getByRole("link", { name: "RSVP" }).tap();
  await expect(page).toHaveURL(origin + "/i/preview-token/details?lang=id");
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Pernikahan Adrian & Josephine" })
  ).toBeVisible();
  await page.getByRole("button", { name: /ganti bahasa/i }).tap();
  await page.getByRole("menuitemradio", { name: "繁體中文" }).tap();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Adrian & Josephine 的婚禮" })
  ).toBeVisible();
});

for (const [locale, language] of [
  // Deliberately disagree with the browser to verify invitation defaults.
  ["id-ID", "en"],
  ["zh-TW", "id"],
  ["en-GB", "zh-Hant"]
]) {
  test.describe(language, () => {
    test.use({ locale });

    test("validation and failed saves leave submit buttons in place", async ({
      page
    }) => {
      await page.setViewportSize({ width: 320, height: 568 });
      await mockInvitation(page, language);
      await page.route("**/wishes?*", (route) =>
        route.fulfill({ json: { wishes: [], total: 0, limit: 3, offset: 0 } })
      );
      for (const [path, limit] of [
        ["details", 500],
        ["confirmed", 1000]
      ]) {
        await page.goto(origin + "/i/preview-token/" + path);
        const field = page.getByRole("textbox");
        const submit = page.locator('form button[type="submit"]');
        await field.waitFor();
        await page.evaluate(() => globalThis.document.fonts.ready);
        const position = () =>
          submit.evaluate(
            (el) => el.getBoundingClientRect().top + globalThis.scrollY
          );
        for (const scale of [100, 200]) {
          await page.addStyleTag({ content: "html{font-size:" + scale + "%}" });
          const initial = await position();
          await field.fill("X".repeat(limit + 1));
          await expect(field).toHaveAttribute("aria-invalid", "true");
          expect(await position()).toBeCloseTo(initial, 0);
          await field.fill("OK");
          expect(await position()).toBeCloseTo(initial, 0);
        }
        let finishSave;
        const pending = new Promise((resolve) => {
          finishSave = resolve;
        });
        await page.route(
          "**/mine",
          async (route) => {
            await pending;
            await route.fulfill({
              status: 500,
              json: { error: "Save failed" }
            });
          },
          { times: 1 }
        );
        const before = await position();
        const height = await submit.evaluate((el) => el.offsetHeight);
        await submit.tap();
        try {
          await expect(submit).toHaveAttribute("aria-busy", "true");
          expect(await submit.evaluate((el) => el.offsetHeight)).toBe(height);
        } finally {
          finishSave();
        }
        await expect(page.getByRole("alert")).toBeVisible();
        expect(await position()).toBeCloseTo(before, 0);
        const notification = page.locator(".invite-notice");
        expect(
          await notification.evaluate(
            (el) =>
              el.scrollWidth <= el.clientWidth &&
              el.scrollHeight <= el.clientHeight
          )
        ).toBe(true);
        // Measure the resting position after the entrance animation.
        await expect
          .poll(() =>
            notification.evaluate((el) => el.getBoundingClientRect().bottom)
          )
          .toBeCloseTo(568 - 8, 0);
        const noticeBox = await notification.boundingBox();
        const submitBox = await submit.boundingBox();
        expect(submitBox.y + submitBox.height).toBeLessThanOrEqual(noticeBox.y);
        await notification.locator('button[type="button"]').tap();
        await expect(field).toHaveValue("OK");
        expect(await position()).toBeCloseTo(before, 0);
      }
    });
    for (const width of [320, 390]) {
      test(`invitation at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 740 });
        await mockInvitation(page, language);
        const prefix = `${language}-${width}`;
        await page.goto(origin + "/i/preview-token");
        await expect(page.locator("html")).toHaveAttribute("lang", language);
        await page
          .getByRole("button", {
            name: /change language|ganti bahasa|切換語言/i
          })
          .tap();
        await expect(page.getByRole("menu")).toBeVisible();
        await expect(page).toHaveScreenshot(prefix + "-cover.png");
        await page.goto(origin + "/i/preview-token/details");
        const form = page.locator("#rsvp");
        await expect(form.locator("textarea")).toBeVisible();
        const heading = page.locator("#couple-intro-heading");
        await page.evaluate(() => globalThis.document.fonts.ready);
        expect(
          await heading.evaluate(
            (el) =>
              el.scrollWidth <= el.clientWidth &&
              el.clientHeight <=
                Math.ceil(
                  parseFloat(globalThis.getComputedStyle(el).lineHeight)
                )
          )
        ).toBe(true);
        // The sticky page header would obscure part of the full-height section.
        await page.addStyleTag({
          content: "header { position: static !important; }"
        });
        await expect(form).toHaveScreenshot(prefix + "-rsvp.png");
        for (const label of await form.locator("button span").all()) {
          expect(
            await label.evaluate(
              (el) =>
                el.clientHeight <=
                Math.ceil(
                  parseFloat(globalThis.getComputedStyle(el).lineHeight)
                )
            )
          ).toBe(true);
        }
        await page.goto(origin + "/i/preview-token/play");
        await expect(page.getByRole("radio")).toHaveCount(2);
        await expect(page).toHaveScreenshot(prefix + "-pov.png");
      });
    }
  });
}

test("the kiss bounces only before discovery and when motion is allowed", async ({
  page
}) => {
  await mockInvitation(page, "en");
  await page.goto(origin + "/i/preview-token/details");
  const kiss = page.getByRole("button", { name: "Kiss", exact: true });
  const image = kiss.locator("img");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(image).toHaveCSS("animation-name", "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(image).toHaveCSS("animation-name", "kiss-bounce");
  await kiss.tap();
  await expect(kiss).toBeDisabled();
  await expect(image).toHaveCSS("animation-name", "none");
});

for (const [width, height, scale] of [
  [568, 320, 100],
  [390, 740, 200]
]) {
  test(`the calendar story starts at the artwork at ${width}×${height} with ${scale}% text`, async ({
    page
  }) => {
    await mockInvitation(page, "en");
    await page.setViewportSize({ width, height });
    await page.goto(origin + "/i/preview-token/details");
    await page.addStyleTag({ content: `html { font-size: ${scale}%; }` });
    await page.getByRole("button", { name: "Kiss", exact: true }).tap();
    const dialog = page.getByRole("dialog");
    await page.evaluate(() => globalThis.document.fonts.ready);
    await dialog.evaluate((el) => (el.scrollTop = el.scrollHeight));
    await expect
      .poll(() => dialog.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(0);
    await dialog.getByRole("button", { name: "Read memory" }).tap();
    await expect(
      dialog.getByRole("heading", { name: "The Wedding Kiss" })
    ).toBeVisible();
    await expect(dialog.getByRole("img")).toBeInViewport({ ratio: 1 });
    await expect.poll(() => dialog.evaluate((el) => el.scrollTop)).toBe(0);
    const cue = dialog.locator(".reader-scroll-cue svg");
    await expect(cue).toBeInViewport();
    await dialog.evaluate((el) => (el.scrollTop = el.scrollHeight));
    await expect(cue).toBeHidden();
    await dialog.getByRole("button", { name: "Continue" }).tap();
    await expect(dialog).toHaveCount(0);
  });
}

test("landscape collectibles show the artwork, title and start of the story", async ({
  page
}) => {
  await mockInvitation(page, "en");
  await page.route("**/characters*", (route) =>
    route.fulfill({ json: { characters: [] } })
  );
  await page.addInitScript(() => {
    globalThis.localStorage.setItem("wedding.walkthrough.v1", "done");
    globalThis.localStorage.setItem(
      "wedding.discoveries.v1",
      JSON.stringify(["kiss"])
    );
  });
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto(origin + "/i/preview-token/play?pov=adrian");
  await page.getByRole("button", { name: "Our Memories", exact: true }).tap();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("img", { name: "Kiss" }).tap();
  const cue = dialog.locator(".reader-scroll-cue svg");
  const title = dialog.getByRole("heading", { name: "The Wedding Kiss" });
  const panel = dialog.locator("div.overflow-y-auto");
  for (const [width, height] of [
    [568, 320],
    [844, 390]
  ]) {
    await page.setViewportSize({ width, height });
    await expect(dialog.getByRole("img")).toBeInViewport({ ratio: 1 });
    await expect(title).toBeInViewport({ ratio: 1 });
    const paragraph = dialog.locator("p");
    await expect(paragraph).toBeInViewport();
    const lineBottom = await paragraph.evaluate(
      (el) =>
        el.getBoundingClientRect().top +
        parseFloat(globalThis.getComputedStyle(el).lineHeight)
    );
    expect(lineBottom).toBeLessThanOrEqual(
      await panel.evaluate(
        (el) => el.getBoundingClientRect().bottom - el.clientTop
      )
    );
    await expect(cue).toBeInViewport();
    await panel.evaluate((el) => (el.scrollTop = el.scrollHeight));
    await expect(cue).toBeHidden();
    await panel.evaluate((el) => (el.scrollTop = 0));
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(cue).toBeHidden();
  await dialog.getByRole("button", { name: "Back", exact: true }).tap();
  await expect(dialog.getByRole("img", { name: "Kiss" })).toBeVisible();
});

for (const [language, name] of [
  ["en", "Our Memories"],
  ["id", "Kenangan"],
  ["zh-Hant", "我們的回憶"]
]) {
  test(`unread memory badges and locked cards fit enlarged text in ${language}`, async ({
    page
  }) => {
    await mockInvitation(page, language);
    await page.route("**/characters*", (route) =>
      route.fulfill({ json: { characters: [] } })
    );
    await page.addInitScript(() => {
      globalThis.localStorage.setItem("wedding.walkthrough.v1", "done");
      globalThis.localStorage.setItem("wedding.readCollectibles.v1", "[]");
      globalThis.localStorage.setItem(
        "wedding.discoveries.v1",
        JSON.stringify(["littleMemories", "camera"])
      );
    });
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(origin + "/i/preview-token/play?pov=adrian");
    await page.getByRole("button", { name, exact: true }).tap();
    const dialog = page.getByRole("dialog");
    const badges = dialog.locator("button[aria-pressed] .memory-count");
    const panel = dialog.locator("div.overflow-y-auto");
    const locked = panel.locator(".grid > div");
    await expect(badges).toHaveCount(2);
    await expect(locked).toHaveCount(5);
    await page.evaluate(() => globalThis.document.fonts.ready);
    for (const [width, height, scale] of [
      [320, 568, 100],
      [320, 568, 200],
      [568, 320, 150],
      [568, 320, 200]
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate((size) => {
        globalThis.document.documentElement.style.fontSize = size + "%";
      }, scale);
      // Allow the dialog to reflow after rotating or resizing the text.
      await expect(async () => {
        expect(
          await badges.evaluateAll((items) =>
            items.every((badge) => {
              const tab = badge.parentElement;
              const label = tab.firstElementChild.getBoundingClientRect();
              const count = badge.getBoundingClientRect();
              const previous =
                tab.previousElementSibling?.getBoundingClientRect();
              return (
                count.bottom <= label.top &&
                (!previous ||
                  previous.right <= count.left ||
                  previous.bottom <= count.top)
              );
            })
          )
        ).toBe(true);
        expect(
          await locked.evaluateAll((cards) =>
            cards.every(
              (card) =>
                card.scrollWidth <= card.clientWidth &&
                card.scrollHeight <= card.clientHeight
            )
          )
        ).toBe(true);
        expect(
          await panel.evaluate((el) => el.scrollWidth - el.clientWidth)
        ).toBe(0);
      }).toPass({ timeout: 3000 });
    }
    await dialog.getByRole("img").tap();
    await expect(badges).toHaveCount(1);
    await expect(dialog.getByText("01/06")).toBeInViewport();
  });
}

test("enlarged Indonesian memory controls fit without scrolling sideways", async ({
  page
}) => {
  await mockInvitation(page, "id");
  await page.route("**/characters*", (route) =>
    route.fulfill({ json: { characters: [] } })
  );
  await page.addInitScript(() => {
    globalThis.localStorage.setItem("wedding.walkthrough.v1", "done");
    globalThis.localStorage.setItem(
      "wedding.discoveries.v1",
      JSON.stringify(["laptop"])
    );
  });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(origin + "/i/preview-token/play?pov=adrian");
  await page.getByRole("button", { name: "Kenangan", exact: true }).tap();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("img", { name: "Laptop" }).tap();
  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  await page.evaluate(() => globalThis.document.fonts.ready);
  for (const [width, height] of [
    [320, 568],
    [568, 320]
  ]) {
    await page.setViewportSize({ width, height });
    await expect(
      dialog.getByRole("button", { name: "Kembali" })
    ).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByText("02/06")).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole("img")).toBeInViewport({ ratio: 1 });
    await expect(dialog.locator(".reader-scroll-cue svg")).toBeInViewport();
    expect(
      await dialog
        .locator("div.overflow-y-auto")
        .evaluate((el) => el.scrollWidth - el.clientWidth)
    ).toBe(0);
  }
});

for (const [width, height, scale, motion] of [
  [390, 740, 100, "no-preference"],
  [320, 568, 200, "reduce"],
  [568, 320, 100, "reduce"]
]) {
  test(`avatar stays visible while editing at ${width}×${height}`, async ({
    page
  }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: motion });
    await mockInvitation(page, "id");
    await page.goto(origin + "/i/preview-token/avatar");
    await page.addStyleTag({ content: `html { font-size: ${scale}%; }` });
    const preview = page.locator("main svg[role=img]");
    const tabs = page.getByRole("tab");
    await expect(preview).toBeVisible();
    await page.evaluate(() => globalThis.document.fonts.ready);
    const initial = await preview.boundingBox();
    for (let i = 0; i < 3; i++) {
      if (i) await tabs.nth(i).tap();
      await expect(tabs.nth(i)).toHaveAttribute("aria-selected", "true");
      await page.evaluate(() =>
        globalThis.scrollTo({
          top: globalThis.document.body.scrollHeight,
          behavior: "instant"
        })
      );
      await expect(preview).toBeInViewport({ ratio: 1 });
      const action = page.getByRole("tabpanel").getByRole("button").last();
      // Check the action is actually tappable, even under a sticky preview.
      await expect
        .poll(() =>
          action.evaluate((el) => {
            const rect = el.getBoundingClientRect();
            return el.contains(
              globalThis.document.elementFromPoint(
                rect.x + rect.width / 2,
                rect.y + rect.height / 2
              )
            );
          })
        )
        .toBe(true);
      if (!i) {
        const heightAfterScroll = () =>
          preview.evaluate((el) => el.getBoundingClientRect().height);
        if (motion === "reduce")
          expect(await heightAfterScroll()).toBe(initial.height);
        else await expect.poll(heightAfterScroll).toBeLessThan(initial.height);
      }
    }
  });
}

for (const [width, height, scale] of [
  [320, 568, 100],
  [320, 410, 200],
  [540, 320, 200]
]) {
  test(`avatar save failures are readable and retryable at ${width}×${height}`, async ({
    page
  }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await mockInvitation(page, "en");
    const attempts = [];
    await page.route("**/characters/mine", (route) => {
      const payload = route.request().postDataJSON();
      attempts.push(payload);
      return attempts.length === 1
        ? route.fulfill({ status: 500, json: { error: "Save failed" } })
        : route.fulfill({ json: payload });
    });
    await page.goto(origin + "/i/preview-token/avatar");
    await page.addStyleTag({ content: `html { font-size: ${scale}%; }` });
    await page.getByRole("tab", { name: "Accessories" }).tap();
    await page.getByRole("button", { name: "Glasses" }).tap();
    const save = page.getByRole("button", { name: "Create my avatar" });
    await save.tap();
    const alert = page.getByRole("alert");
    await expect(alert).toContainText("couldn't save your avatar");
    // A sticky element can obscure an alert that is technically in the viewport.
    await expect
      .poll(() =>
        alert.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          return [rect.top + 2, rect.bottom - 2].every((y) =>
            el.contains(
              globalThis.document.elementFromPoint(rect.x + rect.width / 2, y)
            )
          );
        })
      )
      .toBe(true);
    if (width === 320 && scale === 100) {
      const saveBox = await save.boundingBox();
      expect(saveBox.y + saveBox.height).toBeLessThanOrEqual(
        (await alert.boundingBox()).y
      );
      // Hit-test the editor controls while the error is still visible.
      await page.getByRole("tab", { name: "Outfit" }).tap();
      await page
        .getByRole("link", { name: /close avatar customizer/i })
        .tap({ timeout: 3000 });
      await expect(page).toHaveURL(
        origin + "/i/preview-token/confirmed#avatar"
      );
      await page.getByRole("link", { name: "Review", exact: true }).tap();
      await page.getByRole("tab", { name: "Accessories" }).tap();
      await page.getByRole("button", { name: "Try again" }).tap();
    } else {
      await save.tap();
    }
    await expect(page).toHaveURL(origin + "/i/preview-token/confirmed#avatar");
    expect(attempts).toHaveLength(2);
    expect(attempts[1]).toEqual(attempts[0]);
  });
}

test.describe("narrow screens with enlarged text", () => {
  test.use({ locale: "id-ID", viewport: { width: 320, height: 568 } });
  for (const scale of [150, 200]) {
    test(`language controls fit at ${scale}% text size`, async ({ page }) => {
      await mockInvitation(page, "id");
      for (const path of [
        "/i/preview-token",
        "/i/preview-token/details",
        "/"
      ]) {
        await page.goto(origin + path);
        await page.addStyleTag({ content: `html { font-size: ${scale}%; }` });
        if (path.endsWith("/details")) {
          await expect(page.locator("#rsvp")).toBeVisible();
        }
        const selector = page.getByRole("button", { name: /ganti bahasa/i });
        await expect(selector).toBeInViewport({ ratio: 1 });
        if (path !== "/") {
          await expect(
            page.getByRole("button", { name: /matikan suara/i })
          ).toBeInViewport({ ratio: 1 });
        }
        await selector.tap();
        const menu = page.getByRole("menu");
        await expect(menu).toBeInViewport({ ratio: 1 });
        for (const element of [menu, page.locator("html")]) {
          expect(
            await element.evaluate((el) => el.scrollWidth <= el.clientWidth)
          ).toBe(true);
        }
        await page.touchscreen.tap(160, 525);
        await expect(menu).toBeHidden();
        if (path === "/i/preview-token") {
          await expect(
            page.getByRole("button", { name: /ketuk untuk membuka undangan/i })
          ).toBeVisible();
        }
      }
    });
  }
});

for (const source of ["wish", "rsvp"]) {
  test(`double-tapping Review cannot resubmit a failed ${source}`, async ({
    page
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockInvitation(page, "en");
    await page.route("**/wishes?*", (route) =>
      route.fulfill({ json: { wishes: [], total: 0, limit: 3, offset: 0 } })
    );
    const attempts = [];
    const endpoint = source === "wish" ? "**/wishes/mine" : "**/rsvps/mine";
    await page.route(endpoint, (route) => {
      attempts.push(route.request().postDataJSON());
      return route.fulfill({ status: 500, json: { error: "Save failed" } });
    });
    const path = source === "wish" ? "confirmed" : "details#rsvp";
    await page.goto(origin + "/i/preview-token/" + path);
    if (source === "wish") {
      await page.locator("#wedding-wish-input").fill("Best wishes!");
    } else {
      await page.locator("#rsvp-form fieldset button").last().tap();
    }
    await page.locator(`#${source}-form button[type=submit]`).tap();
    await expect(page.locator(".invite-notice")).toBeVisible();
    await page.locator("header a").tap();
    const review = page.getByRole("link", { name: "Review", exact: true });
    const box = await review.boundingBox();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.touchscreen.tap(x, y);
    const retry = page.getByRole("button", { name: "Try again" });
    await page.waitForFunction(
      ([x, y]) =>
        globalThis.document
          .elementFromPoint(x, y)
          ?.closest('.invite-notice button[type="submit"]'),
      [x, y]
    );
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(550);
    expect(attempts).toHaveLength(1);
    await retry.tap();
    await expect.poll(() => attempts.length).toBe(2);
    expect(attempts[1]).toEqual(attempts[0]);
  });
}

test("Review opens a failed wish immediately and the feed never steals focus", async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await mockInvitation(page, "en");
  let release;
  const pending = new Promise((resolve) => {
    release = resolve;
  });
  let requests = 0;
  await page.route("**/wishes?*", async (route) => {
    if (++requests > 1) await pending;
    await route.fulfill({
      json: { wishes: [], total: 0, limit: 3, offset: 0 }
    });
  });
  await page.route("**/wishes/mine", (route) =>
    route.fulfill({ status: 500, json: { error: "Save failed" } })
  );
  await page.goto(origin + "/i/preview-token/confirmed");
  const wish = page.locator("#wedding-wish-input");
  await expect(
    page.getByText("Be the first to leave us a wedding wish!")
  ).toBeVisible();
  await wish.fill("Best wishes!");
  await page.locator("#wish-form button").tap();
  await expect(page.locator(".invite-notice")).toBeVisible();
  await page.locator("header a").tap();
  await page.locator(".invite-notice a").tap();
  try {
    await expect(page.locator("#wishes")).toBeFocused();
    await expect(wish).toBeInViewport({ ratio: 1 });
    await expect(wish).toHaveValue("Best wishes!");
    await wish.tap();
    await expect(wish).toBeFocused();
  } finally {
    release();
  }
  await expect(
    page.getByText("Be the first to leave us a wedding wish!")
  ).toBeVisible();
  await expect(wish).toBeFocused();
});

test("dismissing a notice keeps centred actions in place", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockInvitation(page, "en");
  await page.route("**/rsvps/mine", (route) =>
    route.fulfill({ status: 500, json: { error: "Save failed" } })
  );
  for (const target of ["home", "play"]) {
    await page.goto(origin + "/i/preview-token/details#rsvp");
    await page.locator("#rsvp-form button[type=submit]").tap();
    await expect(page.locator(".invite-notice")).toBeVisible();
    await page.locator("header a").tap();
    const homeAction = page.getByRole("link", { name: /play our story/i });
    if (target === "play") await homeAction.tap();
    const action =
      target === "play"
        ? page.getByRole("button", { name: /play this story/i })
        : homeAction;
    await expect(action).toBeVisible();
    await page.evaluate(() => globalThis.document.fonts.ready);
    const before = await action.boundingBox();
    await page.getByRole("button", { name: "Dismiss notification" }).tap();
    await expect(page.locator(".invite-notice")).toHaveCount(0);
    expect((await action.boundingBox()).y).toBeCloseTo(before.y, 0);
  }
});

test("avatar actions stay still at the page end when a notice expires or is dismissed", async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockInvitation(page, "en");
  await page.route("**/wishes?*", (route) =>
    route.fulfill({ json: { wishes: [], total: 0, limit: 3, offset: 0 } })
  );
  await page.route("**/characters/mine", (route) =>
    route.fulfill({
      json: {
        ...route.request().postDataJSON(),
        updatedAt: "2026-12-20T01:02:03Z"
      }
    })
  );
  for (const dismiss of [false, true]) {
    await page.goto(origin + "/i/preview-token/avatar");
    await page.locator("#avatar-tab-accessories").tap();
    await page.locator("#avatar-form button").tap();
    await expect(page.locator("#avatar")).toBeFocused();
    await page.evaluate(async () => {
      await globalThis.document.fonts.ready;
      globalThis.scrollTo(0, globalThis.document.documentElement.scrollHeight);
    });
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            globalThis.document.documentElement.scrollHeight -
            globalThis.innerHeight -
            globalThis.scrollY
        )
      )
      .toBeLessThan(1);
    const notice = page.locator(".invite-notice");
    await expect(notice).toBeVisible();
    const play = page.locator("#avatar a").last();
    const before = await play.boundingBox();
    expect(before.y + before.height).toBeLessThanOrEqual(
      (await notice.boundingBox()).y
    );
    if (dismiss) await notice.getByRole("button").tap();
    await expect(notice).toHaveCount(0, { timeout: 6000 });
    expect((await play.boundingBox()).y).toBeCloseTo(before.y, 0);
    await page.evaluate(() => globalThis.scrollTo(0, 0));
    await expect(page.locator(".invite-clearance")).toHaveCSS("height", "0px");
  }
});

test("a queued error yields to the wish field on short keyboard viewports", async ({
  page
}) => {
  await mockInvitation(page, "en");
  await page.route("**/wishes?*", (route) =>
    route.fulfill({ json: { wishes: [], total: 0, limit: 3, offset: 0 } })
  );
  await page.route("**/rsvps/mine", (route) =>
    route.fulfill({ status: 500, json: { error: "Save failed" } })
  );
  for (const [width, height, scale, visibleHeight] of [
    [568, 320, 100, 140],
    [320, 568, 150, 260],
    [320, 568, 200, 260]
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(origin + "/i/preview-token/details#rsvp");
    await page.locator("#rsvp-form button[type=submit]").tap();
    const notice = page.locator(".invite-notice");
    await expect(notice).toBeVisible();
    await page.locator('main a[href$="/confirmed"]').tap();
    await page.addStyleTag({ content: `html { font-size: ${scale}%; }` });
    const field = page.locator("#wedding-wish-input");
    await field.tap();
    await page.evaluate((value) => {
      const viewport = globalThis.visualViewport;
      Object.defineProperty(viewport, "height", { configurable: true, value });
      viewport.dispatchEvent(new globalThis.Event("resize"));
    }, visibleHeight);
    await expect(notice).toBeHidden();
    await expect(field).toBeFocused();
    const rect = await field.boundingBox();
    expect(rect.y).toBeGreaterThanOrEqual(
      (await page.locator("header").boundingBox()).height
    );
    expect(rect.y + Math.min(rect.height, 64)).toBeLessThanOrEqual(
      visibleHeight
    );
    await field.fill("Best wishes!");
    await page.evaluate(() => {
      const viewport = globalThis.visualViewport;
      delete viewport.height;
      viewport.dispatchEvent(new globalThis.Event("resize"));
    });
    await field.blur();
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("couldn't save your RSVP");
    await expect(field).toHaveValue("Best wishes!");
  }
});

test("save errors clear the keyboard, hide in gameplay and return on POV selection", async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockInvitation(page, "en");
  await page.route("**/wishes?*", (route) =>
    route.fulfill({ json: { wishes: [], total: 0, limit: 3, offset: 0 } })
  );
  await page.route("**/characters?*", (route) =>
    route.fulfill({ json: { characters: [] } })
  );
  await page.route("**/rsvps/mine", (route) =>
    route.fulfill({ status: 500, json: { error: "Save failed" } })
  );
  await page.goto(origin + "/i/preview-token/details#rsvp");
  await page.locator("#rsvp-form button[type=submit]").tap();
  const notice = page.locator(".invite-notice");
  const bottom = () =>
    notice.evaluate((el) => el.getBoundingClientRect().bottom);
  await expect.poll(bottom).toBeCloseTo(836, 0);
  await page.locator('main a[href$="/confirmed"]').tap();
  const wish = page.locator("#wedding-wish-input");
  await wish.tap();
  await expect(wish).toBeFocused();
  // Emulate a keyboard opening and the browser panning the visual viewport.
  await page.evaluate(() => {
    const viewport = globalThis.visualViewport;
    Object.defineProperty(viewport, "height", {
      configurable: true,
      value: 440
    });
    viewport.dispatchEvent(new globalThis.Event("resize"));
  });
  await expect.poll(bottom).toBeCloseTo(432, 0);
  await expect
    .poll(() => wish.evaluate((el) => el.getBoundingClientRect().bottom))
    .toBeLessThanOrEqual((await notice.boundingBox()).y);
  await page.evaluate(() => {
    const viewport = globalThis.visualViewport;
    Object.defineProperty(viewport, "offsetTop", {
      configurable: true,
      value: 50
    });
    viewport.dispatchEvent(new globalThis.Event("scroll"));
  });
  await expect.poll(bottom).toBeCloseTo(482, 0);
  await page.evaluate(() => {
    const viewport = globalThis.visualViewport;
    delete viewport.height;
    delete viewport.offsetTop;
    viewport.dispatchEvent(new globalThis.Event("resize"));
  });
  await page.locator("header a").tap();
  await expect(page.locator("[data-hero-image]")).toBeVisible();
  await expect.poll(bottom).toBeCloseTo(836, 0);
  await page.getByRole("link", { name: /play our story/i }).tap();
  await expect(page.getByRole("radiogroup")).toBeVisible();
  await expect.poll(bottom).toBeCloseTo(836, 0);
  await page.getByRole("button", { name: /play this story/i }).tap();
  const hud = page.locator(".hud-controls");
  await expect(hud).toBeVisible({ timeout: 18000 });
  await expect(page.locator(".scroll-progress")).toHaveCount(0);
  for (const [width, height] of [
    [390, 844],
    [568, 320]
  ]) {
    await page.setViewportSize({ width, height });
    await expect(notice).toHaveCount(0);
    await expect(page.locator(".game-guide")).toContainText("Tap the path");
    expect(
      await page.evaluate(
        () => globalThis.document.documentElement.scrollHeight
      )
    ).toBe(height);
  }
  await page.getByRole("button", { name: "Switch POV" }).tap();
  await expect(page.getByRole("radiogroup")).toBeVisible();
  await expect(notice).toContainText("We couldn't save your RSVP.");
  await expect.poll(bottom).toBeCloseTo(312, 0);
  await notice.getByRole("link", { name: "Review" }).tap();
  await expect(notice.getByRole("button", { name: "Try again" })).toBeVisible();
});

test("tap through the classroom and remember the tutorial choice across POVs", async ({
  page
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await mockInvitation(page, "en");
  // An empty guest list must not prevent the tutorial from completing.
  await page.route("**/characters*", (route) =>
    route.fulfill({ json: { characters: [] } })
  );
  const play = origin + "/i/preview-token/play?pov=";
  await page.goto(play + "adrian");
  const canvas = page.locator("canvas");
  const tip = page.locator(".game-guide");
  await expect(tip).toContainText("Tap the path");
  // The classroom is bottom-aligned here. Tap the aisle and then the camera
  // on the left desk using CSS pixels relative to the actual canvas.
  await canvas.tap({ position: { x: 195, y: 453 } });
  await expect(
    tip.getByText("Follow the arrow to find Josephine.")
  ).toBeVisible();
  await expect(tip).toContainText("Tap the camera", { timeout: 18000 });
  await canvas.tap({ position: { x: 73, y: 397 } });
  await expect(page.getByRole("dialog")).toContainText(
    "You have found a collectible!"
  );
  await page.getByRole("button", { name: "Continue", exact: true }).tap();
  await expect(tip).toContainText("Our Memories");
  await page.getByRole("button", { name: "Skip tutorial" }).tap();
  const replay = page.getByRole("button", { name: "Replay tutorial" });
  await expect(replay).toBeVisible();
  await page.goto(play + "josephine");
  await expect(
    page.getByRole("heading", { name: /Josephine’s POV/ })
  ).toBeAttached();
  await expect(tip.getByText("Follow the arrow to find Adrian.")).toBeVisible({
    timeout: 16000
  });
  await replay.tap();
  await expect(tip).toContainText("Tap the path");
});

test("a press targets the original camera while the classroom scrolls", async ({
  page
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockInvitation(page, "en");
  await page.route("**/characters*", (route) =>
    route.fulfill({ json: { characters: [] } })
  );
  await page.goto(origin + "/i/preview-token/play?pov=adrian");
  await page.getByRole("button", { name: "Skip tutorial" }).tap();
  const canvas = page.locator("canvas");
  // Walk up the aisle and press the camera before the map starts scrolling.
  await canvas.tap({ position: { x: 195, y: 76 } });
  await canvas.click({ position: { x: 73, y: 397 }, delay: 3200 });
  await expect(page.getByRole("dialog")).toContainText(
    "You have found a collectible!",
    { timeout: 10000 }
  );
});
