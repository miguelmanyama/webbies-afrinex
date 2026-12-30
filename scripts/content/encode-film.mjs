/**
 * Encode les images d'un film (render.mjs film …) en MP4 H.264 via ffmpeg (conteneur Docker) :
 *   desktop.mp4 — 3840 × 2160 (UHD), ≤ 8 Mo (limite VIDEO_DESKTOP) ;
 *   mobile.mp4  — 960 × 540, ≤ 4 Mo (VIDEO_MOBILE) ; poster.jpg (première image) ; meta.json.
 *
 *   node scripts/content/encode-film.mjs <dossier-images> <dossier-sortie> [fps]
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [framesArg, outArg, fpsArg = '25'] = process.argv.slice(2);
const frames = resolve(framesArg);
const out = resolve(outArg);
mkdirSync(out, { recursive: true });
const count = readdirSync(frames).filter((f) => /^f\d{4}\.jpg$/.test(f)).length;
const fps = Number(fpsArg);

const ffmpeg = (args) =>
  execFileSync('docker', ['run', '--rm', '-v', `${frames}:/in:ro`, '-v', `${out}:/out`, 'linuxserver/ffmpeg:latest', '-y', '-hide_banner', '-loglevel', 'error', ...args], {
    stdio: 'inherit',
  });

const common = ['-framerate', String(fps), '-i', '/in/f%04d.jpg', '-an', '-c:v', 'libx264', '-preset', 'slower', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];

const encode = (name, scale, kbps, limitBytes) => {
  for (let rate = kbps; rate > 400; rate = Math.round(rate * 0.85)) {
    ffmpeg([...common, '-vf', `scale=${scale}:flags=lanczos`, '-profile:v', 'high', '-b:v', `${rate}k`, '-maxrate', `${Math.round(rate * 1.4)}k`, '-bufsize', `${rate * 2}k`, '-g', String(fps * 2), `/out/${name}`]);
    const size = statSync(resolve(out, name)).size;
    console.log(`${name} : ${rate} kb/s → ${(size / 1024 / 1024).toFixed(2)} Mo`);
    if (size <= limitBytes) return;
  }
  throw new Error(`${name} dépasse ${limitBytes} octets`);
};

const MB = 1024 * 1024;
encode('desktop.mp4', '3840:2160', 4800, 7.8 * MB);
encode('mobile.mp4', '960:540', 1400, 3.8 * MB);
copyFileSync(resolve(frames, 'f0000.jpg'), resolve(out, 'poster.jpg'));
writeFileSync(resolve(out, 'meta.json'), JSON.stringify({ width: 3840, height: 2160, durationMs: Math.round((count / fps) * 1000) }));
console.log(`${count} images · ${(count / fps).toFixed(1)} s`);
