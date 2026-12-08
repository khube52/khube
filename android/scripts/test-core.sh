#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
JAR=$(mktemp --suffix=.jar)
trap 'rm -f "$JAR"' EXIT
kotlinc core/src/main/kotlin/io/khube/core/*.kt core/src/test/kotlin/io/khube/core/CoreChecks.kt -include-runtime -d "$JAR"
java -jar "$JAR" app/src/main/assets/cfop.tsv
