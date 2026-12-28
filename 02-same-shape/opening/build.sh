#!/bin/bash
# Joins face.mov, laptop.mov and the finished film into one reel.  Build the film first (../build.sh), and set your numbers in timing.py
set -e; cd "$(dirname "$0")"; PY="$PWD/../.venv/bin/python"; mkdir -p work/parts ../out; FILM=../out/reel.mp4; [ -f $FILM ] || { echo "Build the film first: ../build.sh"; exit 1; }
v() { $PY -c "from timing import *; print($1)"; }; FACE=$(v FACE); LAPTOP=$(v LAPTOP); FULL=$(v FALL); END=$(v START+FALL)
echo "1/6 decoding";  clang -O2 -fobjc-arc -Wno-deprecated-declarations decode.m -o work/decode -framework AVFoundation -framework CoreMedia -framework CoreVideo -framework Foundation
work/decode "$FACE" $(v FACE_FROM) $(v FACE_TO) work/face.mov; work/decode "$LAPTOP" $(v LAPTOP_FROM) $(v LAPTOP_TO) work/laptop.mov
ffmpeg -v error -y -i "$FACE" -vn -c:a pcm_s24le work/voice.wav; ffmpeg -v error -y -i "$LAPTOP" -vn -c:a pcm_s24le work/desk.wav
echo "2/6 finding the film on the laptop";  $PY track.py
echo "3/6 cleaning the clips";  for w in face laptop; do $PY clean.py $w 0 0; done; for i in 0 1 2; do $PY clean.py face $i 3 & done; wait; for i in 0 1; do $PY clean.py laptop $i 2 & done; wait
echo "4/6 the first film frames at twice the size";  node film2x.mjs 0 $((FULL-1)) work/film2x.raw
echo "5/6 drawing the opening";  rm -f work/tones.npy work/opening.npy; $PY tones.py; $PY compose.py 0-$((END-1)); node captions.mjs "$(v '__import__("json").dumps(WORDS)')"
X="-colorspace bt709 -color_primaries bt709 -color_trc bt709"; $PY captions.py | ffmpeg -y -v error -f rawvideo -pix_fmt rgb48le -s 1080x1920 -r 30 -i - -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -preset slow -crf 14 $X work/parts/open.mp4
echo "6/6 the rest of the film, and the sound";  ( cd ..; T=$($PY -c "print($FULL/30)"); node render.mjs --from $T --to 3.6 --crf 14 --preset slow --out opening/work/parts/m1.mp4 >/dev/null & node render.mjs --from 3.6 --to 7.2 --crf 14 --preset slow --out opening/work/parts/m2.mp4 >/dev/null & wait ); $PY mix.py work/mix.wav
printf "file '%s'\n" "$PWD/work/parts/open.mp4" "$PWD/work/parts/m1.mp4" "$PWD/work/parts/m2.mp4" "$PWD/../out/parts/b.mp4" "$PWD/../out/parts/c.mp4" > work/parts/list.txt
ffmpeg -v error -y -f concat -safe 0 -i work/parts/list.txt -i work/mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -map_metadata -1 -movflags +faststart ../out/reel-with-opening.mp4; echo "done: out/reel-with-opening.mp4"
