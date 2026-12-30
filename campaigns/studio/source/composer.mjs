import {join,resolve} from 'node:path';
import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {episodes} from './episodes.mjs';
import {demo} from './demo.mjs';

export const source=fileURLToPath(new URL('./',import.meta.url));
export const campaign=resolve(source,'..');
export const root=resolve(campaign,'../..');
export const proofs=join(root,'.checks/studio-promo');
export const phase={open:0,action:5.5,result:11.16,outro:15.62,end:18};

export function mark() {return '<img src="mark.svg" alt="">';}
export function sign(text) {
  return `<section class="scene" id="signature">
    <div class="scene-content">
      <div class="bloom" data-layout-ignore></div>
      <div class="sign-line">${mark()}<span>SteamHarness Studio</span></div>
      <p class="tagline">${text}</p>
    </div>
  </section>`;
}
function hooks(ep) {
  const dots=episodes.map(e=>`<i class="${ep.id===e.id?'on':''}"></i>`).join('');
  return `<section class="scene" id="part1">
    <div class="scene-content">
      <div class="brand">${mark()}<span>SteamHarness Studio</span></div>
      <div class="word"><div class="category"><span class="dot"></span><b>${ep.name}</b><small>${ep.en}</small></div>
        <h1><span>${ep.heading[0]}</span><span class="emphasis">${ep.heading[1]}</span></h1>
        <p class="lead">${ep.hook}</p>
      </div>
      <div class="ep-index"><strong>${ep.number}</strong><span class="gauge">${dots}</span><span>08</span></div>
    </div>
  </section>`;
}

export async function shell({ep,body,seconds,motion,css='',id='studio',audio=true,portrait=false}) {
  const [w,h]=portrait?[1080,1920]:[1920,1080];
  const base=await readFile(join(source,'style.css'),'utf8');
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${w},height=${h}">
<title>SteamHarness Studio · ${ep.name}</title>
<link rel="icon" href="data:,">
<script src="gsap.min.js"></script>
<style>
:root{--paper:${ep.bg};--accent:${ep.ink};--tint:${ep.color}}
${base}
${portrait?await readFile(join(source,'portrait.css'),'utf8'):''}
${css}
</style>
</head>
<body>
<div id="film" class="${ep.tone} ep-${ep.id}" data-composition-id="${id}" data-width="${w}" data-height="${h}" data-start="0" data-duration="${seconds}">
${body}
${audio?`<audio id="score" data-start="0" data-duration="${seconds}" data-track-index="2" src="music.wav" data-volume="1"></audio>`:''}
</div>
<script>${motion}</script>
</body></html>`;
}
export async function stageBase(folder) {
  await mkdir(folder,{recursive:true});
  for(const [from,to] of [['node_modules/gsap/dist/gsap.min.js','gsap.min.js'],['artwork/hyperframes.json','hyperframes.json'],['campaigns/studio/assets/mark.svg','mark.svg']]) {
    await copyFile(join(root,from),join(folder,to));
  }
}
export async function createEpisode(ep,folder,{still=false,portrait=false}={}) {
  await stageBase(folder);
  await copyFile(join(campaign,'assets',ep.id+'.mp4'),join(folder,'object.mp4'));
  const extra=ep.id==='link';
  if(extra) await copyFile(join(campaign,'assets/music-festival.mp4'),join(folder,'sample.mp4'));
  const body=`
  ${hooks(ep)}
  <video id="sculpture" src="object.mp4" muted playsinline preload="auto" data-start="0" data-duration="6.4" data-track-index="0" data-layout-ignore></video>
  ${demo(ep,0)}
  ${demo(ep,1)}
  ${extra?'<video id="screening" src="sample.mp4" muted playsinline preload="auto" data-start="11.63" data-duration="4.94" data-media-start="0.91" data-track-index="1"></video>':''}
  ${sign(ep.cta)}`;
  let motion='';
  if(!still){
    motion=await readFile(join(source,'motion.js'),'utf8');
    const {composeScore}=await import('./sound.mjs');
    await writeFile(join(folder,'music.wav'),composeScore(ep,phase.end));
  }
  await writeFile(join(folder,'index.html'),await shell({ep,body,seconds:phase.end,motion,audio:!still,portrait}));
}
