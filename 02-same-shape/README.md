# Same Shape

Your eye, a black hole and a cup of coffee are the same shape. In this 22-second vertical film one glowing line stays in the center of the frame while about 60 real photos change behind it, and every photo lands exactly on the line. No editing app, no words on screen.

![Five stills: an iris, an old clock rising over the Moon, a spiral staircase, a lightning strike, and an insect's eye seen through honeycomb](stills.jpg)

**Made with** Claude Opus 5.6 in Claude Code · **Reel** coming soon on [@vgships](https://www.instagram.com/vgships/)

- [The prompt](#the-prompt) for the film
- [The opening](#the-opening), from my face, into my laptop, into the film
- [Rebuild it](#rebuild-this-exact-film) or [use your own photos](#use-your-own-photos)

## The prompt

Copy this into Claude Code. Swap in your own shapes and subjects.

```text
Make a 22-second vertical reel (1080x1920, 30 fps) with sound, out of real photos and
code. No editing app, no words on screen.

THE IDEA
The same few shapes are hiding everywhere. A thin glowing line sits in the center of the
frame and never leaves it. About 60 real photos change behind it, and each one is moved,
turned and scaled so its own shape lands exactly on the line.

1. EYE (0-0.6s)  An iris in the dark. The line draws itself around the pupil.
2. CIRCLES (0.6-3.2s)  Eclipse, black hole, dome, old clock, gold coin, record, orange.
   Then twice as fast: coffee, lens, jellyfish, owl and moon, pollen, sunflower, Earth.
3. THE MOON (3.2-4.8s)  Hold. The same circles rise as giants over a real Apollo
   landscape, with a tiny astronaut for scale.
4. SPIRALS (4.8-10.4s)  The circle curls up into a spiral. Nautilus, staircases, galaxies,
   a fossil, an aloe, a hurricane, faster and faster. Then an astronaut falls down them
   into the black hole.
5. BRANCHES (10.4-14.4s)  The spiral unrolls into a straight line and lightning strikes
   along it. Sparks, a tree, leaf veins, a neuron, a river delta, the back of an eye. One
   giant glowing tree stands on the Moon.
6. HEXAGONS (14.4-19.2s)  Near silence and a snowflake. Then dive through honeycomb, an
   insect's eye, Saturn's storm and the James Webb mirror, each opening inside the last,
   out into a galaxy.
7. RUSH (19.2-22.4s)  Everything again in two seconds. Black. The first eye opens, and the
   film loops.

THE PHOTOS
- Use only pictures that are free to reuse and edit: NASA, Wikimedia Commons, Wellcome
  Collection, iNaturalist. Write down title, author, license and link for each one.
- Find the center, size and angle of the shape in each photo. Draw the line on top and look
  at it full size. If it is off, fix it. If the photo is noisy or soft, find another.
- Spirals never match by themselves. Measure how tight each one winds, then warp it gently
  until it follows the line.

HOW TO BUILD IT
- WebGL2 in headless Chrome, rendered offline. Average 18 exact sub-frames per frame for
  motion blur. Nothing random anywhere, so there is no grain.
- Black stays black. On a hit, push the exposure. Never lay white over the picture.
- 150 BPM. Cut on every half or quarter beat in bursts, and hold shots in between so the
  bursts land.
- Give every cut the real sound of the thing you see: a shutter, a coin, a clock, thunder.
  Use CC0 recordings lined up on their loudest instant, over drums and bass synthesized in
  Python. Leave true silence before the biggest hits.

HOW TO CHECK IT
- Look at contact sheets, then every photo at full size, then every frame around each join.
- Measure it: cuts should have a sound within 25 ms, and the last frame should flow into
  the first.
```

I didn't start with this prompt. I showed Claude four reels I like and asked for something new, and this is the brief it grew into. Expect a few rounds, and a film that looks different from mine.

## The opening

The reel starts with me talking. The phone swings round to my laptop, the film starts playing there, and the camera falls through the screen into it. It is two phone clips and a hidden cut. Give Claude your clips, your finished video and this:

```text
I have two phone clips and a finished vertical video. Join them so it looks like one take.

face.mov    I talk to the front camera, then start to turn the phone away.
laptop.mov  My laptop with the video paused on its screen. I move in and press play.
video.mp4   The finished video, the same one that is on the laptop.

WHAT HAPPENS
1. I talk. Live captions appear word by word, a little above the bottom of the frame.
2. The phone swings away and lands on the laptop. Hide the cut inside the blur.
3. About a second later the video starts playing on the laptop.
4. The camera falls into the screen. A split second of black and silence, then the video is
   full screen, right on one of its own cuts, and plays to the end. It never restarts.

HOW TO BUILD IT
- Convert HDR clips to standard color first. Take the grain out of dark walls, but only
  where nothing moves, so my face keeps its detail.
- Find the video on the laptop in every frame by matching it with the real video frames.
  Use its cuts to line up the timing exactly.
- Swap in the clean video while it is still paused. Match its position and every tone to
  what the phone saw, so nobody can see the change. Let its true colors come up as we
  fall in.
- Keep my real hand movement and only add speed at the end. Blur light as light, so bright
  lines stay bright when they streak.
- Time the captions from the sound itself. Each word shows one frame before it is heard,
  and the last caption leaves with the swing.
- Sound: my voice, a whoosh on the swing, the video through a small laptop speaker, then
  everything opens up as we fall in.

HOW TO CHECK IT
- Step through every frame of both joins at full size. Look for ghosting and jumps.
- Print when each word is seen and when it is heard.
- Strip the metadata from the result. Phone clips carry your location.
```

The scripts from my edit are in [`opening/`](opening/). My two clips are not in this repo, so bring your own: put `face.mov` and `laptop.mov` in that folder, set your numbers in `timing.py`, build the film first, then run `opening/build.sh`. That took about 6 minutes for me, and it needs a Mac.

## Rebuild this exact film

You need a Mac with Google Chrome, Node, FFmpeg and [uv](https://docs.astral.sh/uv/). Run these from this folder.

```bash
npm install
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -r requirements.txt
./build.sh
```

The film lands in `out/reel.mp4`. It took about 4 minutes on an M2 MacBook with 8 GB of memory.

| File | What is in it |
| --- | --- |
| `src/cuts.js` | The whole film as a list: which photo, which beat, which sound |
| `src/film.js` | What each section does, camera moves, hits |
| `src/shapes.js` | The four shapes and how they turn into each other |
| `src/gl.js` | Places the photos, draws the line, averages the sub-frames |
| `plates/` | The photos, already lined up |
| `audio/score.py`, `audio/kit.py` | Music, effects, and the real recordings |
| `render.mjs` | Shoots the frames in Chrome and sends them to FFmpeg |
| `align.py` | Puts a new photo on the line |
| `check.py` | Checks sync, the loop, and black or frozen frames |

**Preview a few frames** with `mkdir -p out && node render.mjs --stills 0.5,4.2,6.3 --scale 0.5 --out out/still`

## Use your own photos

Tell `align.py` where the shape is, as fractions of the photo. This one replaces the gold coin:

```bash
.venv/bin/python align.py photo.jpg coin --shape circle --center .50,.48 --size .31
```

It writes `out/align-coin.jpg`, your photo with the line on top. Look at that, adjust the numbers until it fits, then run `./build.sh`. It knows circles, spirals, branches and hexagons. For spirals it finds how tight yours winds and warps it to match.

## Credit

The photos are by almost 40 photographers, plus NASA, NOAA, the Wellcome Collection and others. Every one is listed in [CREDITS.md](CREDITS.md) with its author, license and link. The code is MIT, but **the photos keep their own licenses**, so credit them if you share the film.
