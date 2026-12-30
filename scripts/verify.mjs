import { strict as assert } from 'node:assert';
import { readdir, readFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { detail, playback } from '../studio/library.mjs';
import { runProgram } from '../studio/programs.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const files=await readdir(join(root,'videos'),{withFileTypes:true});
const ids=files.filter(f=>f.isDirectory() && /^[a-f0-9]{32}$/.test(f.name)).map(f=>f.name);
assert.ok(ids.length,'没有可检查的作品。');
const hash=data=>createHash('sha256').update(data).digest('hex');
for(const id of ids) {
  const dir=join(root,'videos',id);
  const film=await detail(root,id,true);
  const clip=await playback(root,id);
  assert.equal(clip.info.id,id);
  assert.equal(clip.mime,'video/webm');
  assert.equal(hash(Buffer.from(clip.bytes,'base64')),hash(await readFile(join(dir,'preview.webm'))));
  const master=join(dir,'video.mp4');
  assert.equal((await stat(master)).size,film.bytes);
  const html=await readFile(join(dir,'source','index.html'),'utf8');
  const composition=film.style==='showcase' ? (film.part===0?'overview':'studio') : 'film';
  assert.ok(html.includes(`data-composition-id="${composition}"`) && html.includes('window.__timelines'));
  for(const file of ['video.mp4','preview.webm','poster.jpg']) {
    const path=join(dir,file);
    const probe=JSON.parse(await runProgram('ffprobe',['-v','error','-of','json','-show_streams','-show_format',path],{cwd:root}));
    const v=probe.streams.find(stream=>stream.codec_type==='video');
    const a=probe.streams.find(stream=>stream.codec_type==='audio');
    assert.ok(v);
    assert.ok(Math.abs(v.width/v.height-film.width/film.height)<.018);
    if(file==='poster.jpg') {
      assert.equal(v.codec_name,'mjpeg');
      assert.ok(Buffer.from(film.poster,'base64').length>300);
      continue;
    }
    const mp4=file==='video.mp4';
    assert.equal(v.codec_name,mp4?'h264':'vp9');
    assert.equal(v.r_frame_rate,'30/1');
    assert.ok(Math.abs(Number(probe.format.duration)-film.seconds)<.09);
    if(mp4) {
      assert.equal(v.width,film.width);
      assert.equal(v.height,film.height);
      assert.equal(Number(v.nb_frames),30*film.seconds);
    }
    if(film.music==='on') {
      assert.equal(a?.codec_name,mp4?'aac':'opus');
      const output=await runProgram('ffmpeg',['-v','info','-nostdin','-i',path,'-vn','-af','volumedetect','-f','null','-'],{cwd:root});
      const mean=Number(output.match(/mean_volume:\s*(-?[\d.]+) dB/)?.[1]);
      assert.ok(mean>-50 && mean<0,'音频未通过响度检查。');
    } else assert.equal(a,undefined);
    await runProgram('ffmpeg',['-v','error','-xerror','-nostdin','-i',path,'-f','null','-'],{cwd:root});
  }
  console.log('通过',film.title,film.width+'×'+film.height,film.seconds+'s',film.path);
}
console.log('通过全部 '+ids.length+' 部作品的原片、预览、封面和源文件检查。');
