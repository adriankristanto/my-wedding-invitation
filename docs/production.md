# Run the production stack

Use Docker with Compose v2 or newer, Bash, OpenSSL and curl. Run from the repository root as a non-root user. No cloud account, local Node installation or existing database is required.

## Try it locally

For an automated check with an isolated project, synthetic guest and disposable volumes, run the following with ports 18081 and 18444 free.

```sh
bash docker/production/smoke.sh
```

For concurrent guest journeys and a separate read-only deployment check, see [deployment load checks](load-testing.md).

For a persistent local rehearsal, run the initialiser once. It generates four random passwords in `.env.production`, sets your user and group IDs for file exports and creates the private CSV directory. It refuses to overwrite existing configuration.

```sh
bash docker/production/init.sh
docker compose --env-file .env.production -f docker-compose.prod.yml build --pull api web db
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --no-build --wait
```

The following examples use this shell function. Recreate it in each new terminal.

```sh
wedding_stack() {
  docker compose --env-file .env.production -f docker-compose.prod.yml "$@"
}
wedding_stack ps -a
wedding_stack exec -T web cat /data/caddy/pki/authorities/local/root.crt > .private/local-ca.crt
curl --cacert .private/local-ca.crt https://localhost:8443/api/health
```

Expect `provision` and `migrate` to exit with status 0 and health to report a connected database. Caddy issues a local HTTPS certificate for localhost. The curl command trusts its public CA certificate for this request only. A browser may warn until it trusts that CA. Never export the CA private key.

## Manage guests

On the Droplet, follow [production administration](production-admin.md). The example below is for a local rehearsal with an empty database and a synthetic invitation.

```sh
wedding_stack run --rm admin guests add G001 --name 'Review Guest' --seats 2 --output /private/review.csv
wedding_stack run --rm admin rsvps summary
```

Open the HTTPS link in `.private/review.csv` to exercise the invitation. The CLI uses the compiled API image. Replace `pnpm admin` in the [guest guide](guest-administration.md) with `wedding_stack run --rm admin`. Use absolute paths under `/private` for inputs and outputs. Only the admin service mounts this directory. Treat link CSVs as credentials and keep private backups.

## How startup works

- Compose uses the `wedding-production` project, separate from the development Compose file. Use a unique `-p` project name if running more than one copy. Each copy needs independent settings, ports and private files.
- Once PostgreSQL accepts TCP connections, the one-off `provision` job creates missing owner, API and admin roles, checks their attributes and verifies all three logins. Re-running it preserves existing passwords. If setup fails, inspect `wedding_stack logs provision`, correct the credentials or role settings, and rerun `wedding_stack up -d --build --wait` with the existing volume.
- The migration job runs the compiled migration command as the schema owner, then reapplies the API and admin grants. A failed job blocks API startup. Inspect `wedding_stack logs migrate` before retrying. If the database records a migration missing from the image, deploy a compatible build. Never delete migration history to force a rollback. Builds predating this check cannot enforce it.
- Express runs as the Node user and connects as `wedding_api`. Its health check queries PostgreSQL. Caddy starts after the API is healthy. Keep `TRUST_PROXY=1` for this single reverse proxy.
- Only Caddy publishes ports. It serves the React application, game and media, forwards `/api/*` to Express and supports direct links into the application. Request logging is disabled to protect invitation tokens. The web health check uses the configured hostname over HTTPS on loopback to verify the invitation HTML and the proxied database health response. Test the public URL separately to check DNS and firewall rules.
- `wedding_stack down` keeps database and certificate volumes. Run `wedding_stack build --pull api web db` followed by `wedding_stack up -d --no-build --wait` to rebuild and start again. Never use `down -v` on persistent data. Volumes are not backups.

## Image security

Rebuild before a release to pick up fresh base images and package indexes. A normal cached build can reuse an older patch layer.

```sh
wedding_stack build --pull --no-cache api web db
```

The API, migration job and admin CLI share one image. The build installs Debian updates before compiling and removes npm and npx from the runtime filesystem. The web image updates Alpine packages. The database image applies the shadow package fix to the official PostgreSQL 19 image. Docker DX can still report findings against the original `FROM` line.

The [image security workflow](../.github/workflows/image-security.yml) runs on pull requests to main, pushes to main, Mondays and manual runs. The runner caches the PostgreSQL image by architecture, base image ID, build inputs and UTC week. Delete its matching `postgres-` cache in GitHub Actions to force an earlier patch rebuild. Trivy scans all three images on each run, including cache hits. Pull requests and main pushes run a smoke test and rehearse a web upgrade, failures, rollback, database recovery, dump restoration and a forward fix on disposable data. Successful main pushes upload production artifacts. A [manual recovery rebuild](backups.md#rebuild-an-expired-release) reruns the same checks and publishes a separate artifact for a replacement host. Open each log group to see package names, installed versions and fixes.

- The check fails on scanner errors, missing OS inventories and fixable high or critical findings in any OS package or API dependency.
- Review warnings for unfixed findings, the precompiled Caddy binary and PostgreSQL’s bundled gosu utility. A fix for an embedded Go library may require a new image from the publisher. Review these before releasing even when CI passes.

### Node image review, 18 December 2026

Docker Scout reported 11 distinct high-severity Debian findings on the Linux AMD64 [Node 26 Bookworm Slim image](https://hub.docker.com/layers/library/node/26-bookworm-slim/images/sha256-e8b483b9045d45bb0d95136eadc43a0f95624b822ca3715df55ad0dfaf300707). This review covers that snapshot. Recheck the final images whenever the base or application changes.

| Package        | Debian advisories                                                                                                                                                                                                                            | Assessment                                                                                                                                                 |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| glibc          | [CVE-2026-136270](https://security-tracker.debian.org/tracker/CVE-2026-136270)                                                                                                                                                               | Update to `2.36-9+deb12u15` or later.                                                                                                                      |
| zlib           | [CVE-2026-85091](https://security-tracker.debian.org/tracker/CVE-2026-85091)                                                                                                                                                                 | Update to `1:1.2.13.dfsg-1+deb12u1` or later.                                                                                                              |
| util-linux     | [CVE-2026-53613](https://security-tracker.debian.org/tracker/CVE-2026-53613), [CVE-2026-53615](https://security-tracker.debian.org/tracker/CVE-2026-53615)                                                                                   | Update to `2.38.1-5+deb12u4` or later.                                                                                                                     |
| shadow         | [CVE-2026-150246](https://security-tracker.debian.org/tracker/source-package/shadow)                                                                                                                                                         | Update to `1:4.13.1+dfsg1-0+deb12u1` or later.                                                                                                             |
| PAM            | [CVE-2025-6020](https://security-tracker.debian.org/tracker/CVE-2025-6020)                                                                                                                                                                   | Update to `1.5.2-6+deb12u3` or later.                                                                                                                      |
| glibc          | [CVE-2026-84243](https://security-tracker.debian.org/tracker/CVE-2026-84243), [CVE-2026-146837](https://security-tracker.debian.org/tracker/CVE-2026-146837), [CVE-2026-146838](https://security-tracker.debian.org/tracker/CVE-2026-146838) | No Bookworm fix yet. Guests cannot set the process locale environment. The image has only C, C.utf8 and POSIX locales. Revisit if locale handling changes. |
| Perl           | [CVE-2026-148636](https://security-tracker.debian.org/tracker/CVE-2026-148636)                                                                                                                                                               | The affected `CPAN::Meta::YAML` module is absent.                                                                                                          |
| Listed as zlib | [CVE-2026-76844](https://security-tracker.debian.org/tracker/CVE-2026-76844)                                                                                                                                                                 | Debian identifies `webpack-dev-middleware`. The base image and project lockfile contain no such package.                                                   |

### Critical Trivy findings in the same review

Trivy and Docker Scout can assign different severities. The AMD64 scan also reported the following three critical findings. They remain visible in CI.

- **API** — [CVE-2023-45853](https://security-tracker.debian.org/tracker/CVE-2023-45853) affects MiniZip. Debian excludes that component from the Bookworm zlib build. The runtime image did not contain MiniZip.
- **Database** — [CVE-2026-6653](https://security-tracker.debian.org/tracker/CVE-2026-6653) affects libxml2. Debian lists no Trixie fix yet. The API does not pass guest data to XML functions. Reassess before introducing XML processing.
- **Database entrypoint** — [CVE-2025-68121](https://pkg.go.dev/vuln/GO-2026-4337) affects Go TLS session resumption. Trivy found the Go runtime in [gosu](https://github.com/tianon/gosu), which switches users at startup. No TLS session handling was identified there. Check for a rebuilt binary when refreshing the PostgreSQL image.

## Before a public launch

Set `INVITATION_ORIGIN` to the canonical HTTPS origin without a trailing slash or default port. For example, use `https://invite.example.org`. Set `BIND_IP=0.0.0.0`, `HTTP_PORT=80` and `HTTPS_PORT=443` only on the intended host. Point the canonical hostname at the server and configure its `www` alias with a CNAME pointing to the canonical hostname. Allow inbound TCP 80 and 443. Caddy redirects HTTP and HTTPS requests for the alias to `INVITATION_ORIGIN` with a 308 response. For nonstandard HTTPS ports include the same port in the origin. The web container rejects a mismatch. Use a lowercase DNS hostname for public deployment. Allow time for certificate issuance on first startup.

Keep the environment file private. Shell exports override file values. Docker administrators can inspect container environments, so avoid sharing rendered Compose configuration. Changing a password in this file alone does not rotate credentials stored in PostgreSQL. Coordinate role password changes with service configuration.

[Provision and restore-test off-host database backups](backups.md) before importing real guests. For automated releases to one production server, see the [DigitalOcean setup and recovery guide](digitalocean.md).
