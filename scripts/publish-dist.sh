#!/usr/bin/env bash
set -euo pipefail
: "${OUTPUT:?Set OUTPUT to the compiled site directory}"
test -f "$OUTPUT/index.html"
test -f "$OUTPUT/sw.js"
# Retain the publication branch history; never force-push or modify the source branch.
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
if git ls-remote --exit-code --heads origin refs/heads/dist >/dev/null; then
  git fetch origin refs/heads/dist
  git switch -C dist FETCH_HEAD
else
  git switch --orphan dist
fi
git rm -rf --ignore-unmatch .
cp -a "$OUTPUT/." .
touch .nojekyll
git add -A
if ! git diff --cached --quiet; then
  git commit -m "Publish Khube ${GITHUB_SHA:-local}"
fi
git push origin HEAD:refs/heads/dist
