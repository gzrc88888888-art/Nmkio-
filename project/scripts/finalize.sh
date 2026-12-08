#!/bin/bash
# Convert Remotion's full-range (yuvj420p) output to broadcast-standard limited-range yuv420p, BT.709 tagged.
# usage: bash scripts/finalize.sh in.mp4 out.mp4
ffmpeg -hide_banner -loglevel error -y -i "$1" -map 0:v -map 0:a \
  -vf "scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p" \
  -c:v libx264 -preset slow -crf 15 -profile:v high -level 4.2 -tune film -g 60 \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 -color_range tv \
  -c:a copy -movflags +faststart "$2"
