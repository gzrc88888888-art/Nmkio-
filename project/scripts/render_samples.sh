#!/bin/bash
# Render the three look-dev samples at full spec (1080x1920, 30 fps, final audio).
cd "$(dirname "$0")/.."
render() { npx remotion render src/index.ts Main "out/samples/$1.mp4" --frames=$2-$3 --gl=angle --crf=16 --pixel-format=yuv420p --audio-bitrate=320k --concurrency=2 --log=error; }
for s in "$@"; do
  case $s in
    S01) render S01_THE_ORIGIN 0 449 ;;
    S02) render S02_THE_NEURAL_REVOLUTION 3312 3707 ;;
    S03) render S03_THE_AGE_OF_AI 4128 4517 ;;
  esac
  echo "done $s $(date +%T)"
done
