import {strict as assert} from 'node:assert';
import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {join} from 'node:path';
import {runProgram} from '../../../studio/programs.mjs';
import {edition} from './series.mjs';
import {root,proofs,campaign,stageBase} from './composer.mjs';
import {qa,renderMaster,portrait} from './produce.mjs';

const args=process.argv.slice(2);
const working=join(proofs,portrait?'narrated-portrait-masters':'narrated-masters');
const selected=args.filter(key=>!key.startsWith('--'));
const all=edition(portrait).films;
assert(selected.every(key=>all.some(f=>f.key===key)),'未知的影片代号。');
const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

function captioned(brief,cues) {
  const {width:w,height:h,seconds,part}=brief;
  const cid=part===0?'overview':'studio';
  const captions=cues.map(({zh,start,end},i)=>{
    assert(start>=0 && end>start && end<=seconds && (i===0||cues[i-1].end<=start));
    return `<div id="cue-${i}" class="clip caption" data-start="${start}" data-duration="${(end-start).toFixed(3)}" data-track-index="3"><span>${escape(zh)}</span></div>`;
  });
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${w},height=${h}">
<title>SteamHarness Studio · ${escape(brief.topic)} · 中文解说</title>
<link rel="icon" href="data:,">
<script src="gsap.min.js"></script>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#091527}
  #film{position:relative;width:${w}px;height:${h}px;isolation:isolate}
  #picture{display:block;width:100%;height:100%;object-fit:contain}
  .caption{position:absolute;bottom:${portrait?48:part===0?119:31}px;left:0;width:100%;
    display:flex;justify-content:center;align-items:center;z-index:5}
  .caption span{font-family:"PingFang SC","Microsoft YaHei",sans-serif;font-weight:600;
    font-size:${portrait?54:47}px;line-height:1.26;max-width:89%;padding:8px 26px 10px;border-radius:16px;
    background:rgba(9,21,39,.92);color:#F1F5FA;box-shadow:inset 0 0 0 1px #F1F5FA38;
    text-align:center;letter-spacing:.01em;font-variant-numeric:tabular-nums}
</style>
</head>
<body>
<div id="film" data-composition-id="${cid}" data-start="0" data-width="${w}" data-height="${h}" data-duration="${seconds}">
  <video id="picture" src="picture.mp4" data-start="0" data-duration="${seconds}" data-track-index="0" muted playsinline preload="auto"></video>
  <audio id="score" src="score.wav" data-start="0" data-duration="${seconds}" data-track-index="1" data-volume="1"></audio>
  <audio id="narrator" src="voice.wav" data-start="0" data-duration="${seconds}" data-track-index="2" data-volume="1"></audio>
  ${captions.join('\n  ')}
</div>
<script>
  const tl=gsap.timeline({paused:true});
  const groups=Array.from(document.querySelectorAll('.caption'));
  for(const el of groups) {
    const start=Number(el.dataset.start),end=start+Number(el.dataset.duration);
    tl.fromTo(el,{autoAlpha:0,y:5},{autoAlpha:1,y:0,ease:'power3.out',duration:.105},start)
      .to(el,{opacity:0,ease:'sine.in',duration:.077},end-.077)
      .set(el,{opacity:0,visibility:'hidden'},end);
  }
  tl.set('#film',{opacity:1},${seconds});
  for(const el of groups) {
    tl.seek(Number(el.dataset.start)+Number(el.dataset.duration)+.015);
    const style=getComputedStyle(el);
    if(style.opacity!=='0' && style.visibility!=='hidden') throw Error('Caption did not exit '+el.id);
  }
  tl.seek(0);
  window.__timelines=window.__timelines||{};
  window.__timelines['${cid}']=tl;
</script>
</body>
</html>\n`;
}

for(const {key,id,brief} of all.filter(f=>!selected.length||selected.includes(f.key))) {
  const dest=join(working,key),dir=join(dest,'source');
  await mkdir(dir,{recursive:true});
  const assets=join(campaign,'assets/narration',key);
  const cues=JSON.parse(await readFile(join(assets,'cues.json'),'utf8'));
  await stageBase(dir);
  // Keep the original render untouched. This layer only adds dialogue and captions.
  await runProgram('ffmpeg',['-nostdin','-v','error','-y','-i',join(root,'videos',id,'video.mp4'),
    '-map','0:v:0','-c:v','copy','-an','-map_metadata','-1','-movflags','+faststart','picture.mp4'],{cwd:dir});
  for(const stem of ['score','voice']) {
    await runProgram('ffmpeg',['-nostdin','-v','error','-y','-i',join(assets,stem+'.flac'),'-c:a','pcm_s16le',stem+'.wav'],{cwd:dir});
  }
  for (const name of ['cues.json','zh.vtt','en.vtt'])await copyFile(join(assets,name),join(dir,name));
  await writeFile(join(dir,'index.html'),captioned(brief,cues));
  const samples=cues.map(c=>((c.start+c.end)/2).toFixed(3)).join(',');
  if(!await qa({id:'narrated-'+key},dir,samples))throw new Error('解说版字幕检查未通过 '+key);
  if(args.includes('--render'))await renderMaster('narrated-'+key,dir,dest,brief.seconds);
}
