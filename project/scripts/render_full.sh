#!/bin/bash
# Full film render: master with burned-in Chinese narration captions (Main) and a clean version (Clean).
cd "$(dirname "$0")/.."
V=${1:-v1}
npx remotion render src/index.ts Main "out/final/AI_History_${V}_1080x1920_30fps.mp4" --gl=angle --crf=16 --pixel-format=yuv420p --audio-bitrate=320k --concurrency=2 --log=error
echo "main done $(date +%T)"
if [ "$2" = "clean" ]; then
  npx remotion render src/index.ts Clean "out/final/AI_History_${V}_clean_1080x1920_30fps.mp4" --gl=angle --crf=16 --pixel-format=yuv420p --audio-bitrate=320k --concurrency=2 --log=error
  echo "clean done $(date +%T)"
fi
