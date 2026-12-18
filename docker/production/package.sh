#!/usr/bin/env bash
# Assemble a public release from the three images that passed the scan.
set -euo pipefail
cd "$(dirname "$0")/../.."
version=${1:?Expected a full Git commit SHA}
[[ "$version" =~ ^[0-9a-f]{40}$ ]] || exit 1
out=${2:?Expected a fresh output directory}
mkdir "$out"
mkdir -p "$out/docker/production"
cp docker-compose.prod.yml "$out/"
cp docker/production/{init.sh,env.example,activate.sh,stack.sh} "$out/docker/production/"
mkdir "$out/docker/production/backup"
cp docker/production/backup/{admin.sh,backup.sh,status.sh,env.example,wedding-backup.service,wedding-backup.timer} "$out/docker/production/backup/"
printf '%s\n' "$version" > "$out/version"

# Keep the commit for audit, but name each image by its own content. A rebuilt
# commit can include newer base images, so a SHA alone cannot identify a rollback.
images=()
for target in api web db; do
  source="${3:-wedding-security-review}:$target"
  id=$(docker image inspect --format '{{.Id}}' "$source")
  [[ "$id" =~ ^sha256:[a-f0-9]{64}$ ]] || exit 1
  tag="wedding-$target:${id#sha256:}"
  docker tag "$source" "$tag"
  printf '%s_IMAGE_TAG=%s\n' "$(echo "$target" | tr '[:lower:]' '[:upper:]')" "${id#sha256:}" >> "$out/images.env"
  images+=("$tag")
done
docker save "${images[@]}" | gzip -1 > "$out/images.tar.gz"
