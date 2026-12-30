import {join} from 'node:path';
import {readFile,stat,copyFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {publish,organize,detail} from '../../../studio/library.mjs';
import {libraryState} from '../../../studio/organizer.mjs';
import {optional} from '../../../studio/storage.mjs';
import {runProgram} from '../../../studio/programs.mjs';
import {root,proofs} from './composer.mjs';
import {edition} from './series.mjs';

const portrait=process.argv.includes('--portrait');
const narrated=process.argv.includes('--narrated');
const {films,collectionName,color}=edition(portrait,narrated);

const master=key=>join(proofs,(narrated?'narrated-':'')+(portrait?'portrait-masters':'masters'),key);
const sources=key=>narrated
  ? ['index.html','mark.svg','hyperframes.json','gsap.min.js','picture.mp4','score.wav','voice.wav','cues.json','zh.vtt','en.vtt']
  : ['index.html','mark.svg','hyperframes.json','gsap.min.js','music.wav',...(key==='overview'?
  films.slice(1).flatMap(f=>[f.key+'.mp4',f.key+'.jpg']):['object.mp4',...(key==='link'?['sample.mp4']:[])])];
const entries=key=>['video.mp4','preview.webm','poster.jpg',...sources(key).map(name=>join('source',name))];
const digest=async file=>createHash('sha256').update(await readFile(file)).digest('hex');
const ids=films.map(f=>f.id);
const library=await libraryState(root);
const group=library.collections.find(g=>g.name===collectionName);
const already=new Set();
// Preflight every source and every destination before adding the first cut.
for(const {key,id,brief} of films) {
  const from=master(key),to=join(root,'videos',id);
  const exists=await optional(to);
  if (exists) {
    const saved=await detail(root,id);
    if(saved.series!==brief.series || saved.part!==brief.part) throw new Error('作品编号已被占用 '+id);
    already.add(id);
  }
  for (const file of entries(key)) {
    const path=join(from,file);
    const info=await stat(path);
    if(!info.isFile() || !info.size || (file==='preview.webm'&&info.size>16777216)) throw new Error('素材异常 '+path);
    if(exists && await digest(path)!==await digest(join(to,file)))throw new Error('已有不同版本，请先为新一版分配独立编号 '+id);
  }
  const probe=JSON.parse(await runProgram('ffprobe',['-v','error','-of','json','-show_streams',join(from,'video.mp4')],{cwd:root}));
  const video=probe.streams.find(s=>s.codec_type==='video'),audio=probe.streams.find(s=>s.codec_type==='audio');
  if(video?.width!==brief.width || video?.height!==brief.height || video.codec_name!=='h264' || video.r_frame_rate!=='30/1' ||
    Number(video.nb_frames)!==brief.seconds*30 || audio?.codec_name!=='aac')throw new Error('原片格式异常 '+key);
}
if(group && !already.size)throw new Error('已有同名合集，请使用另外一个名称。');
for (const {key,id,brief} of [...films].reverse()) {
  const entry=await publish(root,brief,id,async dir=>{
    await mkdir(join(dir,'source'),{mode:0o700});
    for(const file of entries(key))await copyFile(join(master(key),file),join(dir,file));
  });
  console.log(already.has(id)?'保留':'入库',entry.title,entry.id);
}
if (!group) {
  if(already.size===films.length && !process.argv.includes('--restore-collection')) {
    console.log('全部原片均已存在，保留当前分类。');
  } else {
    await organize(root,{action:'create',name:collectionName,color,ids,revision:library.revision});
    console.log('已创建',collectionName,ids.length,'部');
  }
} else console.log('保留已有合集和用户编辑。');
