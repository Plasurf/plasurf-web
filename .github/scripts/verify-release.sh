#!/usr/bin/env bash
# Checks a release tag before the production approval. Usage: verify-release.sh TAG
# Fails unless the tag is vX.Y.Z, its commit is on main with no placeholder privacy
# policy, CI passed for that commit on main, and the Image workflow recorded a digest for it. Writes sha and digest to
# $GITHUB_OUTPUT and what the approver should check to the step summary.
set -euo pipefail

tag=${1:?Give the tag.}
repo=${GITHUB_REPOSITORY:?}
cd "$(git rev-parse --show-toplevel)"
fail() { echo "::error::$1"; exit 1; }

[[ $tag =~ ^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]] || fail "$tag is not vX.Y.Z."

sha=$(git rev-parse "refs/tags/$tag^{commit}")
git fetch --quiet origin main
git merge-base --is-ancestor "$sha" origin/main || fail "$sha is not on main."

# The privacy policy must be the reviewed text, not the stand-in (src/content/privacy/README.md).
placeholders=$(git grep -l -E '^<!-- plasurf:placeholder -->' "$sha" -- 'src/content/privacy/[0-9]*.md' || true)
[ -z "$placeholders" ] || fail "The privacy policy is still a placeholder: ${placeholders//$sha:/}"

passed=$(gh api "repos/$repo/actions/workflows/ci.yml/runs?head_sha=$sha&branch=main&event=push&status=success" --jq .total_count)
[ "$passed" -gt 0 ] || fail "No passing CI run on main for $sha."

# Newest first; only a status the Image workflow wrote counts.
digest=$(gh api "repos/$repo/commits/$sha/statuses?per_page=100" \
  --jq '[.[] | select(.context == "image" and .state == "success" and .creator.login == "github-actions[bot]")][0].description // ""')
[[ $digest =~ ^sha256:[0-9a-f]{64}$ ]] || fail "No image digest recorded for $sha; check the Image workflow run."

# The last successful production deploy, to name the rollback version.
previous="none"
for id in $(gh api "repos/$repo/deployments?environment=production&per_page=30" --jq '.[].id'); do
  state=$(gh api "repos/$repo/deployments/$id/statuses?per_page=1" --jq '.[0].state // ""')
  if [ "$state" = success ] || [ "$state" = inactive ]; then
    previous=$(gh api "repos/$repo/deployments/$id" --jq '"\(.ref) (\(.sha[0:12]))"')
    break
  fi
done

{
  echo "sha=$sha"
  echo "digest=$digest"
} >> "${GITHUB_OUTPUT:-/dev/null}"

{
  echo "## Release $tag"
  echo
  echo "| | |"
  echo "|---|---|"
  echo "| Commit | \`$sha\` ($(git log -1 --format=%s "$sha")) |"
  echo "| CI on main | passed |"
  echo "| Privacy policy | reviewed text (no placeholder) |"
  echo "| Image digest | \`$digest\` |"
  echo "| DB changes | none (the member web has no database) |"
  echo "| Previous production deploy | $previous |"
  echo
  echo "Approving deploys this digest to Cloud Run; the deploy job names the revision to roll back to."
} | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
