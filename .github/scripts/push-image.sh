#!/usr/bin/env bash
# Builds and pushes the member web image. Usage: push-image.sh IMAGE:TAG
# Skips the build when the tag already exists, so a rerun keeps the first digest.
# Prints "digest=sha256:..." to $GITHUB_OUTPUT.
set -euo pipefail

image=${1:?Give the image reference with its tag.}
cd "$(git rev-parse --show-toplevel)"

if [ -z "${NEXT_PUBLIC_API_BASE_URL:-}" ]; then
  echo "NEXT_PUBLIC_API_BASE_URL is empty; a production image must not use the fake server." >&2
  exit 1
fi

digest() { docker buildx imagetools inspect "$image" --format '{{.Manifest.Digest}}'; }

if found=$(digest 2>&1); then
  result="already present"
elif [[ $found == *"not found"* ]]; then
  # Without provenance one image takes one version in the registry.
  docker buildx build --platform linux/amd64 --provenance=false --load \
    --build-arg NEXT_PUBLIC_API_BASE_URL --build-arg NEXT_PUBLIC_KAKAO_MAP_APP_KEY \
    -t "$image" .
  docker push --quiet "$image" >/dev/null
  found=$(digest)
  result="pushed"
else
  echo "Could not check the registry: $found" >&2
  exit 1
fi

echo "digest=$found" >> "${GITHUB_OUTPUT:-/dev/null}"
echo "web image $result: commit ${image##*:}, $found" | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
