import { resolve,join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, writeFile,rename,stat } from 'node:fs/promises';
import { build } from 'esbuild';
import puppeteer from 'puppeteer-core';
import { videoEnvironment } from '../../../studio/programs.mjs';
import { episodes } from './episodes.mjs';

const where=fileURLToPath(new URL('../',import.meta.url)), root=resolve(where,'../..');
const out=join(root,'.checks/studio-promo/posters');
await mkdir(out,{recursive:true});
const [bin]= (await build({entryPoints:[join(where,'source/objects.js')],nodePaths:[join(root,'.checks/tools/node_modules')],
  platform:'browser',bundle:true,write:false,format:'iife',minify:true})).outputFiles;
const browser=await puppeteer.launch({executablePath:videoEnvironment().HYPERFRAMES_BROWSER_PATH,headless:true,
  args:['--disable-background-networking','--mute-audio','--disable-dev-shm-usage']});
const opts=process.argv.slice(2), subset=opts.filter(key=>!key.startsWith('--'));
const proof=opts.includes('--proof');
try {
  for (const ep of episodes.filter(e=>!subset.length||subset.includes(e.id))){
    const path=join(where,'assets',ep.id+'.mp4');
    if(!proof && !opts.includes('--force') && await stat(path).catch(()=>null)) continue;
    const page=await browser.newPage();
    page.on('pageerror',e=>console.error(e.message));
    page.on('console',m=>{if(m.type()==='error') console.log(m.text().slice(0,132));});
    try{
      await page.addScriptTag({content:bin.text});
      await page.evaluate((ep,w)=>{window.sculpture=window.buildObject(ep,w);},ep,proof?864:1280);
      const frame=async t=>Buffer.from(await page.evaluate(t=>{
        window.sculpture.draw(t);
        return window.sculpture.canvas.toDataURL('image/jpeg',.983).split(',')[1];
      },t),'base64');
      if (proof) {
        for(const [i,t] of [.28,1.85,3.84,5.69].entries())await writeFile(join(out,ep.id+'-'+i+'.jpg'),await frame(t));
        console.log(ep.id,'模型预览就绪');continue;
      }
      const encoder=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-framerate','30','-f','image2pipe','-vcodec','mjpeg','-i','pipe:0',
        '-map','0:v','-vf','scale=in_range=full:out_range=limited:out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-crf','11',
        '-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-preset','veryfast','-threads','4','-movflags','+faststart',path+'.partial.mp4'],
        {stdio:['pipe','ignore','inherit'],env:videoEnvironment()});
      const done=once(encoder,'close');
      try {
        for(let i=0;i<192;i++) {
          if(!encoder.stdin.write(await frame(i/30)))await once(encoder.stdin,'drain');
        }
        encoder.stdin.end();
        const [code]=await done;
        if(code!==0) throw new Error('FFmpeg stopped '+code);
        await rename(path+'.partial.mp4',path);
        console.log(ep.id,'192 帧完成');
      } finally { if(encoder.exitCode===null)encoder.kill(); }
    } finally {await page.close();}
  }
} finally {await browser.close();}
