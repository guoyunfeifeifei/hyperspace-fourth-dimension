/* Encodes the captured frames into the final 15.00 s H.264 film and verifies the container.

   Usage: node video/tools/encode.mjs [fps=24] [framesDir=video/frames] [outFile=video/final/hypersphere-15s-1080p.mp4] */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './browser.mjs';

const fps = Number(process.argv[2] || 24);
const framesDir = path.resolve(process.argv[3] || path.join(ROOT, 'video', 'frames'));
const outFile = path.resolve(process.argv[4] || path.join(ROOT, 'video', 'final', 'hypersphere-15s-1080p.mp4'));
const DURATION = 15.0;
const FRAMES = Math.round(DURATION * fps);
fs.mkdirSync(path.dirname(outFile), { recursive: true });

const missing = [];
for (let f = 0; f < FRAMES; f += 1) {
  if (!fs.existsSync(path.join(framesDir, 'f_' + String(f).padStart(5, '0') + '.jpg'))) missing.push(f);
}
if (missing.length) {
  console.error('Missing ' + missing.length + ' frame(s), first: ' + missing.slice(0, 8).join(', '));
  process.exit(1);
}

const ffmpeg = [
  '-y',
  '-framerate', String(fps),
  '-start_number', '0',
  '-i', path.join(framesDir, 'f_%05d.jpg'),
  '-frames:v', String(FRAMES),
  '-vf', 'scale=in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv',
  '-c:v', 'libx264',
  '-preset', 'slow',
  '-crf', '16',
  '-profile:v', 'high',
  '-level', '4.1',
  '-x264-params', 'colorprim=bt709:transfer=bt709:colormatrix=bt709',
  '-g', '48',
  '-bf', '2',
  '-pix_fmt', 'yuv420p',
  '-color_primaries', 'bt709',
  '-color_trc', 'bt709',
  '-colorspace', 'bt709',
  '-color_range', 'tv',
  '-movflags', '+faststart',
  '-r', String(fps),
  '-an',
  outFile,
];

console.log('ffmpeg ' + ffmpeg.map((a) => (/\s/.test(a) ? '"' + a + '"' : a)).join(' '));
const enc = spawnSync('ffmpeg', ffmpeg, { stdio: 'inherit' });
if (enc.status !== 0) process.exit(enc.status || 1);

const probe = spawnSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', outFile], { encoding: 'utf8' });
if (probe.status !== 0) {
  console.error(probe.stderr);
  process.exit(probe.status || 1);
}
const info = JSON.parse(probe.stdout);
const video = info.streams.find((s) => s.codec_type === 'video');
const audioStreams = info.streams.filter((s) => s.codec_type === 'audio').length;
const summary = {
  file: outFile,
  bytes: fs.statSync(outFile).size,
  codec: video.codec_name,
  profile: video.profile,
  level: video.level,
  width: video.width,
  height: video.height,
  pix_fmt: video.pix_fmt,
  color_range: video.color_range,
  color_space: video.color_space,
  color_primaries: video.color_primaries || 'unknown',
  color_transfer: video.color_transfer || 'unknown',
  fps: video.r_frame_rate,
  frames: Number(video.nb_frames),
  duration: Number(info.format.duration),
  bitrate: Number(info.format.bit_rate),
  audio_streams: audioStreams,
};
console.log(JSON.stringify(summary, null, 2));

const problems = [];
if (summary.codec !== 'h264') problems.push('codec ' + summary.codec);
if (summary.profile !== 'High') problems.push('profile ' + summary.profile);
if (summary.width !== 1920 || summary.height !== 1080) problems.push('size ' + summary.width + 'x' + summary.height);
if (summary.pix_fmt !== 'yuv420p') problems.push('pix_fmt ' + summary.pix_fmt);
if (summary.frames !== FRAMES) problems.push('frames ' + summary.frames);
if (Math.abs(summary.duration - DURATION) > 0.01) problems.push('duration ' + summary.duration);
if (summary.fps !== fps + '/1') problems.push('fps ' + summary.fps);
if (audioStreams !== 0) problems.push('audio streams ' + audioStreams);
if (summary.color_space !== 'bt709' || summary.color_primaries !== 'bt709' || summary.color_transfer !== 'bt709' || summary.color_range !== 'tv') {
  problems.push('color tags ' + [summary.color_space, summary.color_primaries, summary.color_transfer, summary.color_range].join('/'));
}
const head = Buffer.alloc(Math.min(fs.statSync(outFile).size, 2 * 1024 * 1024));
const fd = fs.openSync(outFile, 'r');
fs.readSync(fd, head, 0, head.length, 0);
fs.closeSync(fd);
const moovAt = head.indexOf(Buffer.from('moov'));
const mdatAt = head.indexOf(Buffer.from('mdat'));
summary.faststart = moovAt > 0 && mdatAt > 0 && moovAt < mdatAt;
if (!summary.faststart) problems.push('moov atom is not ahead of mdat');
if (problems.length) {
  console.error('SPEC MISMATCH: ' + problems.join('; '));
  process.exit(1);
}
console.log('spec OK: ' + FRAMES + ' frames, ' + DURATION.toFixed(2) + ' s, 1920x1080, H.264 High, yuv420p, silent');
