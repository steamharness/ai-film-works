import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFile,mkdir} from 'node:fs/promises';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';
import {episodes} from './episodes.mjs';
import {proofs,createEpisode} from './composer.mjs';
import {videoEnvironment} from '../../../studio/programs.mjs';

const portrait=process.argv.includes('--portrait');
const dirName=portrait?'portrait-proof':'proof';
const still=process.argv.includes('--still');
const subset=process.argv.slice(2).filter(v=>!v.startsWith('--'));
const turns=episodes.filter(ep=>!subset.length||subset.includes(ep.id));
const browser=await puppeteer.launch({headless:true,executablePath:videoEnvironment().HYPERFRAMES_BROWSER_PATH,args:['--mute-audio','--disable-background-networking']});
const tiles=[];
const width=portrait?315:576,height=portrait?560:324;
try {
  const page=await browser.newPage();
  await page.setViewport({width:portrait?1080:1920,height:portrait?1920:1080,deviceScaleFactor:1});
  page.on('pageerror',err=>console.error(err.message));
  for(const [i,ep] of turns.entries()) {
    const dir=join(proofs,dirName,ep.id);
    await createEpisode(ep,dir,{still,portrait});
    await page.goto(pathToFileURL(join(dir,'index.html')).href);
    for(const [k,t] of [1.85,10.25,14.92].entries()){
      const issues=await page.evaluate(async ({still,t,k})=>{
        const panels=[...document.querySelectorAll('.scene')];
        if(still) {
          panels.forEach((s,i)=>s.style.opacity=i===k?'1':'0');
          document.querySelectorAll('.pointer').forEach(el=>el.style.opacity='0');
        } else window.__timelines.studio.seek(t);
        await Promise.all([...document.querySelectorAll('video')].map(async video=>{
          const start=Number(video.dataset.start);
          const visible=t>=start && t<start+Number(video.dataset.duration);
          video.style.visibility=visible?'visible':'hidden';
          if(!visible)return;
          await new Promise((resolve,reject)=>{
            video.onseeked=resolve;video.onerror=reject;
            video.currentTime=Number(video.dataset.mediaStart||0)+t-start;
          });
        }));
        await document.fonts.ready;
        const messages=[];
        for(const el of panels[k].querySelectorAll('.copy,.app,.frame,.demo-head,.heading,.device,.msgbody,.word,.lead,.sidebar,.composeLine,.codeLine,.traceRow,.history,.bubble,.pill,.chart,.mockBoard,.sequence,.approval,.mock-screen,.caption,.workarea,.boardDemo,.storeListing,.nav,.reportHead,.searchSheet,.reportView,.itemLine,.runQueue,.bigNumber,.handoff,.links,.sign-line')){
          if(el.scrollWidth>el.clientWidth+4 || el.scrollHeight>el.clientHeight+5)
            messages.push([el.className,el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
        }
        return messages;
      },{still,k,t});
      if(issues.length)console.log(ep.id,t,JSON.stringify(issues));
      const bytes=await page.screenshot({type:'png'});
      await writeFile(join(proofs,dirName,ep.id+'-'+k+'.png'),bytes);
      tiles.push({input:await sharp(bytes).resize(width,height).toBuffer(),left:k*(width+6),top:i*(height+6)});
    }
  }
}finally{await browser.close();}
await sharp({create:{width:3*width+12,height:(height+6)*turns.length-6,channels:3,background:'#535460'}})
.composite(tiles).jpeg({quality:93}).toFile(join(proofs,(portrait?'portrait-':'')+(still?'still-sheet.jpg':'motion-sheet.jpg')));
