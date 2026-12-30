import { readFile,writeFile,mkdir,rm,rename,stat,copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { renderer,runProgram,videoEnvironment } from '../../../studio/programs.mjs';
import { createEpisode,proofs,root } from './composer.mjs';
import { episodes } from './episodes.mjs';

const cli=renderer(root);
const commands=process.argv.slice(2);
const subset=commands.filter(item=>!item.startsWith('--'));
const cuts=episodes.filter(ep=>!subset.length||subset.includes(ep.id));
const only=commands.includes('--qa');
const includeMap=commands.includes('--map');
const build=commands.includes('--render');
const check=commands.includes('--check');
export const portrait=commands.includes('--portrait');
export const masters=join(proofs,portrait?'portrait-masters':'masters');
const outfile=masters;
const reports=join(proofs,portrait?'portrait-reports':'reports');
await mkdir(outfile,{recursive:true});
await mkdir(reports,{recursive:true});
const save=(id,suffix,contents)=>writeFile(join(reports,id+'-'+suffix),contents);
async function capture(exe,args,cwd) {
  const child=spawn(exe,args,{cwd,env:videoEnvironment(),shell:false,stdio:['ignore','pipe','pipe']});
  let stdout='',stderr='';
  child.stdout.on('data',b=>{stdout+=b});
  child.stderr.on('data',b=>{stderr+=b});
  const timer=setTimeout(()=>child.kill('SIGTERM'),180000);
  try {
    const code=await new Promise((res,rej)=>{child.once('error',rej);child.once('close',res);});
    return {code,stdout,stderr};
  } finally {clearTimeout(timer)}
}
export async function qa(ep,cwd,samples) {
  const summary=[];
  for(const [name,args] of [
    ['lint',['lint','--json']],
    ['validate',['validate']],
    ['inspect',['inspect','--at',samples,'--json']]
  ]) {
    const {code,stdout,stderr}=await capture(process.execPath,[cli,...args],cwd);
    await save(ep.id,name+(name==='validate'?'.log':'.json'),stdout+(name==='validate'?stderr:''));
    let error=code!==0;
    if(name==='inspect'){
      const result=JSON.parse(stdout);
      summary.push([name,result.errorCount,result.warningCount,result.infoCount]);
      if(result.errorCount||result.warningCount)for(const row of result.issues.filter(row=>row.severity!=='info').slice(0,6))
        console.error(ep.id,row.code,row.time,row.text?.slice(0,30),row.selector);
      error ||= result.errorCount>0 || result.warningCount>0;
    } else if(name==='validate') {
      summary.push([name,stdout.split('\n').filter(row=>/WCAG|contrast warning|console error/.test(row)).map(l=>l.slice(0,110))]);
      error ||= /contrast warnings|contrast failures|[1-9][0-9]* console errors/.test(stdout);
    } else {
      const result=JSON.parse(stdout);
      error ||= (result.errorCount||0)>0;
      summary.push([name,code]);
    }
    if(error){console.error('Needs review:',ep.id,name,stderr.slice(0,160));summary.push(['review',name]);}
  }
  console.log(ep.id,JSON.stringify(summary));
  return !summary.some(item=>item[0]==='review');
}
export async function renderMaster(id,dir,path,seconds) {
  
  await mkdir(path,{recursive:true});
  const log=await runProgram(process.execPath,[cli,'render','--fps','30','--quality','high','--workers','2','--strict',
    '--output',join(path,'video.mp4')],{cwd:dir,timeout:600000});
  await save(id,'render.log',log);
  const data=JSON.parse(await runProgram('ffprobe',['-v','error','-of','json','-show_entries',
    'stream=codec_type,codec_name,width,height,duration,nb_frames,r_frame_rate',join(path,'video.mp4')],{cwd:dir})).streams;
  const v=data.find(s=>s.codec_type==='video'),a=data.find(s=>s.codec_type==='audio');
  if(v?.width!==(portrait?1080:1920) || v?.height!==(portrait?1920:1080) || v.codec_name!=='h264' || v.r_frame_rate!=='30/1' ||
    Number(v.nb_frames)!==30*seconds ||Math.abs(Number(v.duration)-seconds)>.03 || a?.codec_name!=='aac' ||Math.abs(Number(a.duration)-seconds)>.05)
    throw new Error('Unexpected streams '+JSON.stringify(data));
  const raw=join(path,'video.mp4');
  await runProgram('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-y','-ss',id==='overview'?'1.3':'1.85','-i',raw,
    '-frames:v','1','-vf',portrait?'scale=360:640:flags=lanczos':'scale=640:360:flags=lanczos','-q:v','2',join(path,'poster.jpg')],{cwd:dir});
  await runProgram('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-y','-i',raw,'-vf',portrait?'scale=720:1280:flags=lanczos':'scale=1280:720:flags=lanczos',
    '-threads','4','-c:v','libvpx-vp9','-deadline','realtime','-row-mt','1','-cpu-used','5','-b:v','0','-crf','28','-pix_fmt','yuv420p',
    '-c:a','libopus','-b:a','112k',join(path,'preview.webm')],{cwd:dir,timeout:270000});
  if((await stat(join(path,'preview.webm'))).size>16*1024*1024)throw new Error('Proxy too large');
  console.log(id,'master ready',v.nb_frames,'frames',((await stat(raw)).size/1048576).toFixed(2),'MiB');
}
export async function mapFilm(id,folder) {
  const mapPath=join(reports,id+'-map');
  const outcome=await capture(process.execPath,[join(root,'.checks/tools/animation-map.mjs'),folder,'--frames','4','--out',mapPath,...(portrait?['--width','1080','--height','1920']:[])],folder);
  await save(id,'map.log',outcome.stdout+'\n'+outcome.stderr);
  if(outcome.code!==0)throw new Error('Animation map failed '+outcome.stderr.slice(-400));
  const data=JSON.parse(await readFile(join(mapPath,'animation-map.json')));
  const flags={}; for(const t of data.tweens)for(const key of t.flags || [])flags[key]=(flags[key]||0)+1;
  console.log(id,'motion map',data.mappedTweens,flags,'gaps',data.deadZones.length);
}
async function main(){
  const errors=[];
  for(const ep of cuts) {
    try {
      const path=join(outfile,ep.id),dir=join(path,'source');
      if(!commands.includes('--existing'))await createEpisode(ep,dir,{portrait});
      if(only||check) {
        const passed=await qa(ep,dir,'0.84,1.85,3.55,5.12,6.51,7.47,8.50,9.56,10.78,12.40,13.35,14.5,15.6,16.97,17.89');
        if(!passed){errors.push(ep.id);continue;}
      }
      if(build)await renderMaster(ep.id,dir,path,18);
      if(includeMap)await mapFilm(ep.id,dir);
    } catch(e){console.error(ep.id,String(e).slice(-680));errors.push(ep.id);}
  }
  if(errors.length){console.error('Review required:',errors.join(', '));process.exitCode=1;}
}
if(process.argv[1]===decodeURIComponent(new URL(import.meta.url).pathname))await main();
