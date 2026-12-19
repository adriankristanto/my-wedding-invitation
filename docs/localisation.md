# Localisation checks

Edit the date, times, names and venue in `apps/web/src/wedding.ts`. The invitation, countdown and calendar use the same schedule in Surabaya time (WIB). The map embed is a separate Google Maps link in that file. Refresh it if the venue changes.

The form counters and API use `packages/shared/src/guestText.ts` to count grapheme clusters after trimming. A family emoji counts as one character. Wishes allow 1,000 characters and dietary notes allow 500. Migration 007 also bounds UTF-8 storage at 32 KiB and 16 KiB respectively. Keep those limits in sync if they change.

## Opening language

The first available language wins in this order.

1. The guest's menu choice saved in this browser (`wedding.language`), shared across invitations.
2. A supported query parameter on the incoming link, for example `/i/<token>?lang=id`.
3. The [invitation default](guest-administration.md#import-from-google-sheets) from the API. Migration 008 assigns English to existing invitations.
4. Browser preferences, then English, when invitation data is unavailable.

Only choosing a language in the menu saves a preference. With storage blocked the choice lasts for the current visit. The supported codes are `en`, `id` and `zh-Hant`. Internal links carry a valid `lang` hint so refreshing a page keeps the same language. Unknown hints are ignored.

Generated links omit the hint so an admin can change a default without resending a link. To test a changed default, open the original link in a fresh private browser session.

## Mobile screenshots

Run `pnpm test:visual` at the repository root with Docker running. The first run downloads a pinned Linux Playwright image. Chromium then runs offline against the built site with bundled test fonts and a synthetic invitation. CI checks the same screenshots.

The tests cover the opening menu, RSVP section and point-of-view selection in English, Indonesian and Traditional Chinese at 320 and 390 CSS pixels. The RSVP capture disables sticky positioning so the header stays outside the section.

Inspect failures in `apps/web/visual/test-results/`. For an intentional design change, rebuild the site first, then run `pnpm -C apps/web test:visual --update-snapshots`. Review the changed images in `apps/web/visual/snapshots/` before committing them. Keep a physical iPhone check for Safari and touch behaviour.
