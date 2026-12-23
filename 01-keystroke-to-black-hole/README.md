# From a keystroke to a black hole

A 25-second vertical film where every frame and every sound is computed from code. No camera, no stock footage, no 3D engine, no audio samples.

![Five stills: a keyboard spelling NO CAMERA, a tower spelling NO FOOTAGE, a sunrise from orbit with JUST CODE, a black hole, and keycaps spelling OPUS 5.6](stills.jpg)

**Made with** Claude Opus 5.6 in Claude Code · **Reel** coming soon on [@vgships](https://www.instagram.com/vgships/)

## The prompt

Copy this into Claude Code. Swap `OPUS 5.6` and `YOUR NAME` for your own words.

```text
Make a 25-second cinematic vertical reel (1080x1920, 30 fps) with sound. Every frame
and every sound must come from code you write. No stock footage, no samples, no 3D
engine. Read https://github.com/Leonxlnx/cinetic first and use it as your direction guide.

THE IDEA
One continuous jump in scale. Each world is made out of the one before it.

1. KEYBOARD (0-3s)  Macro shot skimming over a mechanical keyboard in the dark, shallow
   depth of field, coral light under the caps. Keys type "NO CAMERA" by themselves.
   Whip to a coral Enter key. A short breath of silence. It slams down.
2. CITY (3-11s)  The shockwave runs through the keys and they grow into skyscrapers.
   Dive into the street, barrel roll through the canyon, burst into a wet plaza. The
   windows of one tower switch on to spell "NO FOOTAGE", mirrored on the ground. Climb
   the facade and punch through a thunderstorm.
3. ORBIT (11-14s)  Break out above the night side of a planet. The sun rises behind the
   limb. "JUST CODE". Crash zoom into the sun until its flare is a flat line.
4. BLACK HOLE (14-20.5s)  That line is an accretion disk seen edge-on. Trace the light
   along real Schwarzschild geodesics. A star is captured and spirals in, and its light
   bends over the top. Fly over the pole until the hole is a perfect glowing ring.
5. TITLE (20.5-25.5s)  Match cut. The ring is the letter O on a keycap. Pull back as the
   keys type "OPUS 5.6" above a coral bar that says "YOUR NAME". Lights out. Only the
   dot keeps blinking, like a cursor.

HOW TO BUILD IT
- Raw WebGL2 in headless Chrome, rendered offline. Take 50-130 jittered exposures per
  frame for the 3D scenes and average them, so motion blur, depth of field and soft
  shadows are real and not filters.
- Finish like a film: bloom, spectral lens fringing, a filmic tone curve, fine grain.
- Lock everything to 120 BPM, so one beat is exactly 15 frames.
- Synthesize the score and effects in Python. Key clicks, relays, taikos, a braam, an
  organ for the black hole. Put each hit on the same event time as the picture. Leave
  real silence before the biggest hits. Master to about -14 LUFS, peaks below -1 dBTP.

HOW TO CHECK IT
- Look at your own frames. Render contact sheets, then full-size stills, then every
  frame around each transition. Fix what looks fake before the final render.
- Find the weakest two seconds of the draft and make something happen there.
- Keep all text readable at phone size and away from the edges Instagram covers.
```

This is a cleaned-up version of the brief. Claude went through several rounds of checking its own frames and fixing them, so expect to iterate. Your film will come out different from mine.

## Rebuild this exact film

You need a Mac with Google Chrome, Node, FFmpeg and [uv](https://docs.astral.sh/uv/). The type uses Futura and Baskerville, which come with macOS. Run these from this folder.

```bash
npm install
uv venv --python 3.12 .venv
uv pip install --python .venv/bin/python -r requirements.txt
./build.sh
```

The film lands in `out/reel.mp4`. The full render took under 20 minutes on an M2 MacBook with 8 GB of memory.

| File | What is in it |
| --- | --- |
| `src/film.js` | Timeline, cameras, typing, grading |
| `src/board.js` | Keyboard and city, one mesh and one shader |
| `src/space.js` | Planet, black hole, storm |
| `src/post.js` | Bloom, lens, tone curve, grain |
| `src/gl.js` | Small WebGL and math helpers |
| `audio/score.py` | Music and sound effects |
| `render.mjs` | Shoots the frames in Chrome and sends them to FFmpeg |
| `check.py` | Checks timing, flashes and sync on the finished file |

**Preview a few frames** with `mkdir -p out && node render.mjs --stills 2,8,16 --scale 0.5 --out out/still`

**Put your name on the bar** by changing `'VG Ships'` in `src/film.js`, then run `./build.sh`. After one full build, `./build.sh 6` redoes only the ending.

## Credit

[Cinetic](https://github.com/Leonxlnx/cinetic) by Leonxlnx guided the pacing, the scene joins and the review steps. The renderer and the score were written from scratch.
