# Deploy the invitation on DigitalOcean

Use one Singapore x86-64 [Docker Droplet](https://docs.digitalocean.com/products/marketplace/catalog/docker/) and one production database. GitHub builds the images. The host needs Docker Compose, Bash, OpenSSL and flock. It needs no repository checkout or GitHub token.

## Prepare the server once

1. Create a passphrase-protected administrator key on your Mac with `ssh-keygen -t ed25519 -f ~/.ssh/wedding_admin`. Add only the `.pub` file to the Droplet. Attach a DigitalOcean firewall permitting inbound TCP 22, 80 and 443 and outbound connections. The GitHub runner needs SSH access. Keep database and Docker daemon ports closed.
2. In the Droplet console run `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`. On your Mac set `ip=YOUR_DROPLET_IPV4`, then run the commands below. **Compare the fingerprints before continuing.** Stop on a mismatch.

```sh
ssh-keyscan -t ed25519 "$ip" > ~/.ssh/wedding_known_hosts
ssh-keygen -lf ~/.ssh/wedding_known_hosts
```

3. Create a separate deployment key. Keep both private keys out of chat, version control and release artifacts. Only the deployment key goes into GitHub. The [Docker group grants root-level access](https://docs.docker.com/engine/install/linux-postinstall/).

```sh
ssh-keygen -t ed25519 -N '' -f ~/.ssh/wedding_deploy
wedding_ssh() {
  ssh -i ~/.ssh/wedding_admin -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes \
    -o UserKnownHostsFile=~/.ssh/wedding_known_hosts "root@$ip" "$@"
}
wedding_ssh 'docker compose version && command -v flock && uname -m'
wedding_ssh 'set -eu
  adduser --disabled-password --gecos "" wedding
  usermod -aG docker wedding
  install -d -m 700 -o wedding -g wedding /home/wedding/.ssh
  install -m 600 -o wedding -g wedding /dev/null /home/wedding/.ssh/authorized_keys
  { printf "restrict "; cat; } > /home/wedding/.ssh/authorized_keys' < ~/.ssh/wedding_deploy.pub
```

4. In the repository's [environment settings](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments), create `production`. Under **Selected branches and tags**, allow only the branch `main`. Protect changes to workflows and main. From the repository root on your Mac, use the GitHub CLI after configuring this restriction.

```sh
gh variable set DEPLOY_HOST --env production --body "$ip"
gh secret set DEPLOY_KNOWN_HOSTS --env production < ~/.ssh/wedding_known_hosts
gh secret set DEPLOY_KEY --env production < ~/.ssh/wedding_deploy
```

5. In [Porkbun DNS](https://kb.porkbun.com/article/54-how-to-add-dns-records-on-porkbun), replace conflicting parking records at the root with one **A** record. Leave Host blank and use the Droplet IPv4 as Answer. Check for stale AAAA records. Preserve unrelated records including mail. Set the **CNAME** for `www` to `adrianplusjosephine.com`. Before starting Caddy, check that `dig +short A adrianplusjosephine.com` returns only the Droplet IP and `dig +short A www.adrianplusjosephine.com` returns the root name followed by that IP. Caddy handles HTTPS for both names and redirects `www` links to the root domain, preserving paths and query strings.

## Release

After both checks pass on a push to main, choose **Actions → Deploy production → Run workflow** on main. Leave the SHA blank for that branch's current commit. The workflow checks both runs, transfers the scanned images over SSH, waits for Compose health, then checks the public page and API over HTTPS. Expect a brief interruption during updates.

Each release records its source commit in `version` and the individual image IDs in `images.env`. A web-only update leaves the database running when its image and Compose settings are unchanged. A new database base image, package refresh or cache miss can still cause a database restart.

Before an upgrade, the server takes a local backup, then runs the candidate's migration history check against the existing database. This check rejects an older build that lacks applied migrations. It does not execute pending SQL or guarantee it will succeed. The migration job repeats the check under its advisory lock before applying changes.

The first run creates `/home/wedding/wedding/.env.production` with random credentials. Further releases reuse that file, the private CSV directory and the same volumes. After [installing backups](backups.md#install-on-the-droplet), run production admin commands through the installed wrapper from your Mac. It takes an [immediate snapshot for sensitive changes](backups.md#after-an-access-or-moderation-change).

```sh
wedding_ssh 'sudo -u wedding bash /home/wedding/wedding/current/docker/production/stack.sh ps -a'
wedding_ssh 'cd /home/wedding/wedding && wedding-admin rsvps summary'
```

See [production administration](production-admin.md) for RSVP exports, wish moderation and guest access. For new batches, follow [the production import walkthrough](guest-import.md).

## Recovery

Check `~/wedding/current/version` as the wedding user for the last locally healthy release. If first startup fails before that link exists, inspect the latest `release.*` directory. Use its `docker/production/stack.sh ps -a` and `logs --tail 50 migrate` via Bash.

- A failed backup or compatibility check stops the upgrade before service replacement.
- If Compose activation fails, the server checks the previous build against the live schema and attempts to restart that release only if compatible. The workflow stays red even when recovery succeeds. If a migration already committed and the previous build is incompatible, ship a forward fix. Keep applied migration files intact.
- A failed external HTTPS check after local activation does not trigger rollback. Check DNS, certificates and firewall rules before retrying.

### PostgreSQL unavailable

If the pre-deployment dump fails because PostgreSQL is stopped, run this from your Mac using the SSH function above.

```sh
wedding_ssh 'sudo -u wedding bash /home/wedding/wedding/current/docker/production/stack.sh recover-db'
```

The command checks the existing volume and PostgreSQL major version, starts only the last healthy release's database service, and queries migration history. If successful, rerun the deployment so it takes a fresh backup. If the volume is missing or incompatible, stop and investigate. Recover from a tested off-host backup if necessary. Never initialize an empty replacement or run `down -v` on production.

### Retention and manual recovery

- To redeploy a compatible build, supply its full main commit SHA in the workflow. Artifacts are retained for 14 days. For disaster recovery after expiry, [rebuild the recorded commit](backups.md#rebuild-an-expired-release). If new migrations were applied, prefer a forward fix. Never delete migration history or volumes.
- Before replacing an existing release, the server writes a private PostgreSQL custom-format dump to `~/wedding/backups/`. CI restores a synthetic dump into a separate database. **Before importing guests**, [schedule off-host backups and test restoration from that destination](backups.md). Protect `.env.production` and private invitation CSVs separately. A dump contains token hashes and cannot reproduce guest links.
- Monitor disk space with `df -h` and `docker system df`. Older images, releases and local dumps remain on the host until you remove them.
