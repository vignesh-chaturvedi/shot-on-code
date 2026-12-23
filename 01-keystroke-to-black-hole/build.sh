#!/bin/bash
# Full build: score + picture + mux.  usage: ./build.sh            (all)   ./build.sh 3        (redo one segment, then mux)
set -e; cd "$(dirname "$0")"; mkdir -p out/final
SEG=("0 3" "3 5" "5 7.2" "7.2 11" "11 14" "14 20.5" "20.5 25.5"); PICK=${*:-0 1 2 3 4 5 6}
for i in $PICK; do set -- ${SEG[$i]}; echo "segment $i  $1-$2s"; node render.mjs --from $1 --to $2 --crf 8 --preset veryfast --out out/final/$i.mp4 | grep -E "rror|done"; done
.venv/bin/python audio/score.py out/score.wav
for i in 0 1 2 3 4 5 6; do echo "file '$i.mp4'"; done > out/final/l.txt
ffmpeg -v error -y -f concat -safe 0 -i out/final/l.txt -i out/score.wav -map 0:v -map 1:a -c:v libx264 -preset slow -profile:v high -level 4.2 -crf 15 -maxrate 32M -bufsize 48M -g 30 -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 320k -ar 48000 -movflags +faststart -shortest out/reel.mp4
ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,duration,bit_rate -of compact out/reel.mp4; ls -la out/reel.mp4
