#!/usr/bin/env bash
# Decides whether the pushed commit needs an APK, before the long build starts.
set -euo pipefail

version=$(jq -r .expo.version app.json)
tag="v$version"
build=true

if [ "$GITHUB_REF_TYPE" = tag ]; then
  if [ "$GITHUB_REF_NAME" != "$tag" ]; then
    echo "::error::Tag $GITHUB_REF_NAME does not match version $version in app.json"
    exit 1
  fi
elif git rev-parse -q --verify "refs/tags/$tag" > /dev/null; then
  echo "::notice::$tag is already released. Raise the version in app.json to publish a new APK."
  build=false
else
  bash .github/scripts/release-notes.sh "$version" > /dev/null
  # Android refuses an update whose versionCode is lower than the installed one.
  previous=$(git tag --list 'v*' --sort=-version:refname | head -n 1)
  if [ -n "$previous" ]; then
    code=$(jq -r .expo.android.versionCode app.json)
    old=$(git show "$previous:app.json" | jq -r .expo.android.versionCode)
    if [ "$code" -le "$old" ]; then
      echo "::error::versionCode is $code, it must be higher than $old from $previous"
      exit 1
    fi
  fi
fi

echo "tag=$tag" >> "$GITHUB_OUTPUT"
echo "build=$build" >> "$GITHUB_OUTPUT"
