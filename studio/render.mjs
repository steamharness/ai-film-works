import { join } from 'node:path';
import { access } from 'node:fs/promises';
import { writeComposition } from '../artwork/composition.mjs';
import { normalizeBrief, formats } from './brief.mjs';
import { newId, publish } from './library.mjs';
import { renderer, runProgram } from './programs.mjs';

/** @param {string} root @param {Record<string,unknown>} values @param {{signal?: AbortSignal, id?: string}} [options] */
export async function render(root, values, { signal, id = newId() } = {}) {
  const brief = normalizeBrief(values);
  signal?.throwIfAborted();
  return publish(root,brief,id,dir=>renderMedia(root,dir,brief,signal),values.parentId || undefined);
}

export async function renderMedia(root,dir,brief,signal) {
  const cwd = join(dir,'source');
  const output = join(dir,'video.mp4');
  const cli = renderer(root);
  await access(cli).catch(()=>{ throw new Error('缺少 HyperFrames，请在项目根目录运行 npm ci。'); });
  await writeComposition(root,cwd,brief);
  await runProgram(process.execPath,[cli,'render','--output',output,'--fps','30','--quality','high','--workers','2','--strict'],{cwd,signal});
  const streams = JSON.parse(await runProgram('ffprobe',['-v','error','-of','json','-show_entries',
    'stream=codec_type,codec_name,duration,width,height,nb_frames',output],{cwd,signal})).streams;
  const video=streams.find(s=>s.codec_type==='video');
  const [w,h] = formats[brief.format];
  if (!video || video.width!==w || video.height!==h || video.codec_name!=='h264' ||
    Math.abs(Number(video.duration)-brief.seconds)>.05 || Number(video.nb_frames)!==30*brief.seconds ||
    (brief.music==='on' && !streams.some(s=>s.codec_type==='audio' && s.codec_name==='aac'))) {
    throw new Error('渲染结果未通过音视频检查，请检查 FFmpeg。');
  }
  await runProgram('ffmpeg',['-nostdin','-v','error','-ss',String(Math.min(1.85,brief.seconds*.22)),'-i',output,
    '-frames:v','1','-vf','scale=384:384:force_original_aspect_ratio=decrease','-q:v','3',join(dir,'poster.jpg')],{cwd,signal});
  // The embedded Chromium may be built without H.264 support. Keep a seekable
  // WebM proxy for playback, and always keep the high-quality MP4 as the master.
  await runProgram('ffmpeg',['-nostdin','-v','error','-i',output,'-map','0:v:0','-map','0:a?',
    '-vf',brief.format==='wide'?'scale=960:540:flags=lanczos':'scale=540:960:flags=lanczos',
    '-c:v','libvpx-vp9','-threads','3','-row-mt','1','-deadline','realtime','-cpu-used','5',
    '-crf','29','-b:v','0','-pix_fmt','yuv420p','-c:a','libopus','-b:a','80k',join(dir,'preview.webm')],{cwd,signal});
  signal?.throwIfAborted();
}
