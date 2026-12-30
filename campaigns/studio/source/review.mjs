import {join} from 'node:path';
import {mkdir} from 'node:fs/promises';
import {runProgram} from '../../../studio/programs.mjs';
import {episodes} from './episodes.mjs';
import {proofs} from './composer.mjs';
import sharp from 'sharp';
const portrait=process.argv.includes('--portrait');
const source=join(proofs,portrait?'portrait-masters':'masters'),out=join(proofs,portrait?'portrait-samples':'samples');await mkdir(out,{recursive:true});
const overview=process.argv.includes('--overview');
const list=overview?[{id:'overview'}]:episodes;
const width=portrait?252:432,height=portrait?448:243;
const cells=[];
const times=overview?[.4,1.6,2.93,4.90,6.61,7.93,9.82,10.72,12.87,13.94,16.14,17.31,19.2,20.36,22.25,23.5,25.42,26.72,27.54,29.89]:[1.85,4.84,8.72,10.56,13.59,14.94,16.79,17.93];
for(const [i,ep] of list.entries()){
 const src=join(source,ep.id,'video.mp4');
 const select=times.map(t=>'eq(n,'+Math.floor(t*30)+')').join('+');
 await runProgram('ffmpeg',['-nostdin','-v','error','-y','-i',src,'-vf',"select='"+select+"',scale="+(portrait?"486:864":"864:486")+":flags=lanczos",'-fps_mode','vfr','-q:v','2',join(out,ep.id+'-%02d.jpg')],{cwd:out});
 for(let c=0;c<times.length;c++){
   const img=await sharp(join(out,ep.id+'-'+String(c+1).padStart(2,'0')+'.jpg')).resize(width,height).jpeg({quality:93}).toBuffer();
   cells.push({input:img,left:(c%4)*(width+4),top:(i*2+Math.floor(c/4))*(height+4)});
 }
}
const count=overview?1:4;
for(let j=0;j<count;j++){
 const selected=overview?cells:cells.slice(j*16,(j+1)*16).map(x=>({...x,top:x.top-j*4*(height+4)}));
 await sharp({create:{width:4*width+12,height:(overview?5:4)*(height+4)-4,channels:3,background:'#686776'}})
 .composite(selected).jpeg({quality:94}).toFile(join(out,overview?'overview.jpg':'check-'+j+'.jpg'));
}
