import {join} from 'node:path';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {stageBase,shell,sign,mark,source} from './composer.mjs';
import {captions} from './series.mjs';
import {episodes} from './episodes.mjs';
import {runProgram} from '../../../studio/programs.mjs';
import {composeScore} from './sound.mjs';
import {qa,renderMaster,mapFilm,portrait,masters} from './produce.mjs';

const root=masters;
const out=join(root,'overview'),folder=join(out,'source');
const meta={id:'overview',number:'00',name:'30 秒看 Studio',bg:'#091527',tone:'night',ink:'#75C8FF',color:'#1178EA',music:[50,57,62,66,69,73]};
const clips=[7.12,7.03,7.37,11.89,12.02,7.38,7.34,12.07];
const style=`
  .intro{isolation:isolate}
  .intro .scene-content{align-items:center;justify-content:center;gap:24px}
  .intro .vortex{width:225px;height:225px}
  .intro h1{font-size:105px;letter-spacing:-.05em;font-weight:720;line-height:1.18}
  .intro .promise{font-size:46px;color:#c8dbf5;margin-top:18px;letter-spacing:.045em}
  .intro .eight{font-size:25px;letter-spacing:.09em;color:#81d7ff;display:flex;gap:17px;align-items:center;margin-top:10px}
  .intro .eight:before,.intro .eight:after{content:'';width:45px;height:2px;background:#5694c2}
  .intro .scene-content>:is(.vortex,h1,.promise,.eight){position:relative;z-index:2}
  .intro .halo{z-index:0;position:absolute;inset:0;background:radial-gradient(closest-side,#143053,transparent)}
  .medal{width:422px;height:422px;mask-image:radial-gradient(closest-side,#000 82%,transparent 100%);object-fit:contain;flex:none}
  .intro .medal{position:absolute;z-index:1}
  .medal-0{left:18px;top:30px;transform:rotate(-12deg)}
  .medal-1{right:23px;top:57px;transform:rotate(11deg)}
  .medal-2{left:9px;bottom:16px;transform:rotate(6deg)}
  .medal-3{right:22px;bottom:9px;transform:rotate(-8deg)}
  #film .mount{opacity:0;position:absolute;inset:0;display:flex;flex-direction:column;gap:0;background:var(--page);color:var(--fg)}
  .mount .scene-content{gap:30px;padding:71px 99px}
  .short-header,.short-foot{width:100%;display:flex;align-items:center;justify-content:space-between;gap:24px}
  .short-header .brand{font-size:34px}
  .overview-number{font:500 26px/1 Menlo,monospace;letter-spacing:.04em;color:var(--muted)}
  .short-stage{display:flex;align-items:center;flex:1;justify-content:space-between;gap:24px}
  .short-name{width:532px;display:flex;flex-direction:column;align-items:flex-start;gap:18px;flex:none}
  .short-name .medal{height:395px;width:395px;margin-left:-23px;margin-bottom:4px}
  .short-name h2{font-size:90px;line-height:1.26;font-weight:790;letter-spacing:-.03em}
  .short-name .en{font:600 24px/1.2 Menlo,monospace;color:var(--accent);letter-spacing:.083em}
  .short-name p{font-size:35px;color:var(--muted);font-weight:530;letter-spacing:.012em}
  .cutout{display:block;width:1164px;height:550px;border-radius:26px;object-fit:cover;flex:none}
  .short-foot{color:var(--muted);font-size:23px;line-height:1.25}
  .short-foot .gauge{gap:10px}.short-foot .gauge i{width:65px}
  .short-foot .gauge .on{width:98px;background:var(--accent)}
  #film #signature{z-index:25}
`;
const first=`<section class="scene intro">
  <div class="scene-content">
    <div class="halo" data-layout-ignore></div>
    ${['desk','flow','team','link'].map((s,i)=>`<img class="medal medal-${i}" src="${s}.jpg" data-layout-ignore alt="">`).join('')}
    <img class="vortex" src="mark.svg" alt="">
    <h1>SteamHarness Studio</h1>
    <p class="promise">从一个想法，到一件好用的工具</p>
    <div class="eight">30 秒 · 8 项功能</div>
  </div></section>`;
function frame(ep,i) {
  const t=2.83+3*i;
  return `<section id="cut-${ep.id}" class="scene mount ${ep.tone}" style="z-index:${2+i};--page:${ep.bg};--accent:${ep.ink}">
    <div class="scene-content">
      <div class="short-header"><div class="brand">${mark()}<span>SteamHarness Studio</span></div><span class="overview-number">${ep.number} / 08</span></div>
      <div class="short-stage">
        <div class="short-name"><img class="medal" data-layout-ignore alt="" src="${ep.id}.jpg">
          <span class="en">${ep.en}</span><h2>${ep.name}</h2><p>${captions[i]}</p></div>
        <video id="clip-${ep.id}" class="cutout" data-start="${t.toFixed(2)}" data-duration="3.43" data-track-index="${i%2}" src="${ep.id}.mp4" muted playsinline preload="auto"></video>
      </div>
      <div class="short-foot"><div class="gauge">${episodes.map((_d,j)=>`<i class="${i===j?'on':''}"></i>`).join('')}</div><span>界面示意　·　示例数据</span></div>
    </div>
  </section>`;
}
async function assets(){
  await stageBase(folder);
  for(const [i,ep] of episodes.entries()){
    const src=join(root,ep.id,'video.mp4');
    await runProgram('ffmpeg',['-nostdin','-y','-v','error','-ss','1.85','-i',src,'-vf',(portrait?'crop=920:920:80:760':'crop=1080:1080:840:0')+',scale=660:660:flags=lanczos','-frames:v','1','-q:v','2',ep.id+'.jpg'],{cwd:folder});
    await runProgram('ffmpeg',['-nostdin','-v','error','-y','-ss',String(clips[i]),'-i',src,'-an','-frames:v','105',
      '-vf',(portrait?'crop=992:1068:44:572':'crop=1600:756:160:246')+',format=yuv420p','-c:v','libx264','-threads','4','-preset','fast','-crf','13',ep.id+'.mp4'],{cwd:folder});
  }
}
export async function main(){
  await mkdir(folder,{recursive:true});
  if(!process.argv.includes('--reuse')) await assets();
  const still=process.argv.includes('--still');
  const motion=still?'':await readFile(join(source,'overview-motion.js'),'utf8');
  const body=first+episodes.map(frame).join('\n')+sign('创造、运行、分享你的项目');
  const css=portrait?style+await readFile(join(source,'portrait-overview.css'),'utf8'):style;
  await writeFile(join(folder,'index.html'),await shell({ep:meta,id:'overview',body,seconds:30,css,portrait,motion,audio:!still}));
  if(still)return;
  await writeFile(join(folder,'music.wav'),composeScore(meta,30));
  const passed=await qa(meta,folder,'1.2,2.5,3.71,5.3,6.81,8.4,9.9,11.2,12.9,14.4,15.9,17.5,18.89,20.4,21.68,23.4,24.81,26.32,27.84,29.82');
  if(!passed)throw new Error('Review the overview before capture.');
  if(process.argv.includes('--render'))await renderMaster(meta.id,folder,out,30);
  if(process.argv.includes('--map'))await mapFilm(meta.id,folder);
}
await main();
