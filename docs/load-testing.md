# Deployment load checks

Use the local test for guest traffic. The public check is a separate, manual HTTPS check with no invitation URLs. Neither test runs in CI.

## Run locally

From the repository root, use a local Docker daemon with Compose v2, Bash, OpenSSL, awk and free loopback ports 18085 and 18445. The runner pulls the pinned k6 image on first use. Allow about ten minutes plus build and startup for the full exercise.

```sh
bash tests/load/run.sh smoke
bash tests/load/run.sh full
```

Each invocation builds the production images with fresh tags, starts a randomly named Compose project with empty volumes and imports 250 synthetic invitations through the admin CLI. It ignores the repository .env and keeps link files in a private temporary directory. The exit trap removes the test project, its volumes, test tags and fixtures. If cleanup fails, the runner reports the project and temporary directory and exits nonzero. An earlier test failure keeps its original exit code. If interrupted by a hard kill, inspect the exact wedding-load project and temporary files before cleaning up.

| Stage  | Concurrent clients | Rounds | Seconds per round | Unique guests |
| ------ | -----------------: | -----: | ----------------: | ------------: |
| Smoke  |                  1 |      1 |                30 |             1 |
| Normal |                 10 |      5 |                36 |            50 |
| Busy   |                 25 |      5 |                60 |           125 |
| Spike  |                 50 |      1 |                60 |            50 |

The full run includes smoke. Each round begins with a burst of page opens, staggers writes with randomized reading time and waits out the round. Fifty clients means fifty journeys in progress. Some clients will be idle between requests.

- Each journey loads the page, representative JS, CSS and images, plus the first 128 KiB of the opening track. Half load the game engine, first map assets, the next track's first 128 KiB and up to 25 other characters.
- Everyone submits one RSVP with an explicit count of one or two when attending and zero when declining. Read-back and SQL verification check the count and inference flag. Roughly a third leave a wish and a quarter save an avatar. Each client reads the wishes feed and checks its own saved values.
- Smoke checks the first character from a spare invitation after the first guest submits. Later stages require at least the number of eligible characters and wishes guaranteed by earlier stages, up to each endpoint's page size. This allows concurrent submissions and random character selection.
- After the last stage, [a SQL check](../tests/load/verify.sql) compares all 250 invitation references with the expected RSVP, wish and avatar for each one, including untouched invitations. Keep the zero-based fixture rules in sync with [the guest scenario](../tests/load/guest.js). The runner also checks container health and restart counts.
- k6 uses Caddy's local CA and shares the web container's network namespace. The write scenario fixes its origin to localhost, rejects unexpected fixture URLs and disables redirects. Keep real invitation links out of test inputs and output.

### Rate limits and pass criteria

With the production entry point, 100 requests for an unknown invitation must return 404 and request 101 must return 429. The runner then recreates only the disposable API with [a test entry point](../tests/load/capacity.yml) using the existing rate limiter options. This gives the single source IP 5,000 requests per 15 minutes. Keep its connection and query timeouts aligned with [the API entry point](../apps/api/src/index.ts).

For each stage, require API p95 below 500 ms, fewer than 1% failed HTTP requests, all checks passing and every planned journey completed. A failed stage stops the run. Inspect the tagged `kind:api` metric separately from static downloads. Watch for sustained CPU or RAM above 80% with `docker stats` in a second terminal.

Production keeps 100 invitation API requests per IP per 15 minutes. Guests on shared Wi-Fi share that allowance. For example, 20 guests making five API calls each would use all 100. Check for 429s during the beta before changing this policy.

## Optional public check

Run only with permission to test the live site. The command below sends 21 GET requests on success. It checks database connectivity once, then opens five parallel sessions that each fetch the public HTML, entry JS, CSS and health endpoint. It follows no redirects and aborts on unexpected responses. There are no RSVP or guest API calls.

```sh
docker run --rm -v "$PWD/tests/load/public.js:/public.js:ro" \
  grafana/k6:1.6.1@sha256:a5ad6bc089a08d77c3ec49f3db8c6fa7a148e4073efcac44c675dbaf3568d8e1 \
  run --quiet --no-usage-report -e CONFIRM_PUBLIC=https://adrianplusjosephine.com /public.js
```

Check `vmstat 1`, `free -m` and container health on the Droplet alongside the run. The health route issues a simple database query. Its latency says little about guest writes.

## Mobile beta

On iOS Safari and Android Chrome, open a beta invitation with a cold cache, tap to open, choose a POV, enter the game and return to RSVP. Check that music switches and resumes, the map opens and controls are responsive. Try again over mobile data and with music muted. A protocol test cannot validate playback or rendering.

## Baseline on 18 December 2026

Tested application revision `32edcde` with k6 1.6.1. The local Docker VM had 10 CPUs and 7.75 GiB shared between the application, Postgres and load generator. These timings describe local HTTP requests through Caddy. The production Droplet has one vCPU and about 2 GiB.

| Local stage | Completed guests | HTTP requests |  API p95 | Failed HTTP requests |
| ----------- | ---------------: | ------------: | -------: | -------------------: |
| Smoke       |                1 |            21 | 16.32 ms |                    0 |
| Normal      |               50 |           803 | 14.43 ms |                    0 |
| Busy        |              125 |         2,007 | 17.23 ms |                    0 |
| Spike       |               50 |           805 | 12.49 ms |                    0 |

All 3,636 requests passed. This baseline predates the extra character visibility request in the smoke stage. A separate SQL cross-check of all 250 guest records found zero mismatches, with 226 RSVPs (181 attending), 76 wishes and 57 avatars. The remaining 24 guests had no submissions. Request 101 triggered the expected 429 in the separate limiter check.

All three services finished healthy with zero restarts. The highest observed memory readings sampled approximately every five seconds were 121 MiB for Caddy, 51 MiB for Express and 62 MiB for Postgres. The highest sampled per-container CPU reading was 24% of one core. Short spikes between samples may be higher. The 50-client burst had fewer requests than the busy stage, so its lower p95 does not establish a scaling trend.

### Live check

All 21 public GETs passed on the same release. The five measured health requests had a p95 of 40.27 ms. All three services remained healthy. The burst took less than a second, too short to assess sustained CPU or memory usage. No guest data was read or written.

### Browser review

Playwright WebKit (iPhone 14 profile) and Chromium (Pixel 7 profile) each completed three local visits through the invitation, POV screen, game and return to RSVP. The browser used a spare synthetic link and blocked external fonts and maps. Allow local blob URLs when intercepting requests, as WebKit uses them to decode Phaser images.

Separate checks saw playback time advance on the opening, game and return tracks. One Chromium run at 8 Mbps down, 2 Mbps up and 100 ms simulated latency took 1.35 seconds from tapping Play This Story to visible game controls after one second on the POV screen. This is a single emulated measurement. Check audible playback, frame rate and real network conditions on phones during the beta.

### Release recommendation

Start with the family beta and distribute links in batches. Monitor real response times and ask about any shared Wi-Fi failures. The public check verifies reachability and database connectivity. To size the Droplet for a large simultaneous launch, repeat the write test on an isolated equivalent host.
