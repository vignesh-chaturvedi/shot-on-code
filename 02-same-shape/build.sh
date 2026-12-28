#!/bin/bash
# Full build: picture in three parts at once, then the sound, then both together.
set -e; cd "$(dirname "$0")"; mkdir -p out/parts; pids=()
for p in "a 0 7.2" "b 7.2 14.8" "c 14.8 22.4"; do set -- $p; node render.mjs --from $2 --to $3 --crf 14 --preset slow --out out/parts/$1.mp4 > out/parts/$1.log 2>&1 & pids+=($!); done
for i in ${pids[@]}; do wait $i || { cat out/parts/*.log; exit 1; }; done
.venv/bin/python audio/score.py out/score.wav
for p in a b c; do echo "file '$p.mp4'"; done > out/parts/list.txt
ffmpeg -v error -y -f concat -safe 0 -i out/parts/list.txt -i out/score.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -movflags +faststart out/reel.mp4
.venv/bin/python check.py out/reel.mp4
