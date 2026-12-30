import {join} from 'node:path';
import {mkdir,readFile,writeFile,copyFile,rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {strict as assert} from 'node:assert';
import {source,root,campaign} from './composer.mjs';
import {edition} from './series.mjs';
import {directory,optional,folder,newId} from '../../../studio/storage.mjs';
import {runProgram} from '../../../studio/programs.mjs';
import {detail} from '../../../studio/library.mjs';
import sharp from 'sharp';
import Zip from 'adm-zip';

const base=await directory(join(root,'videos','exports'),true);
const portrait=process.argv.includes('--portrait');
const narrated=process.argv.includes('--narrated');
const {films,kit:stem}=edition(portrait,narrated);
let name=stem;
for(let sequence=2;await optional(join(base,name))||await optional(join(base,name+'.zip'));sequence++)name=stem+'-'+sequence;
const out=join(base,'.delivery-'+newId());
const destination=join(base,name);
await mkdir(out,{mode:0o700});await mkdir(join(out,'封面'));
const extras=[];
if(narrated)await mkdir(join(out,'字幕'));
const hash=data=>createHash('sha256').update(data).digest('hex');
const list=[],mosaic=[],rows=[['序号','功能','片名','时长（秒）','分辨率','文件','SHA-256']];
const tileW=portrait?360:576,tileH=portrait?640:324,gap=8;
for (const {brief:b,id} of films){
  const {originalTitle:title,part,topic,seconds,scenes}=b;
  const entry=await detail(root,id);
  assert.equal(entry.part,part);
  const src=join(await folder(root,id),'video.mp4');
  const file=title+'.mp4',poster='封面/'+title+'.jpg';
  if(narrated) {
    for(const language of ['zh','en']){
      const track='字幕/'+title+'.'+language+'.vtt';
      await copyFile(join(root,'videos',id,'source',language+'.vtt'),join(out,track));
      extras.push(track);
    }
  }
  const checksum=hash(await readFile(src));
  await copyFile(src,join(out,file));
  assert.equal(hash(await readFile(join(out,file))),checksum);
  await runProgram('ffmpeg',['-nostdin','-v','error','-ss',part===0?'1.3':'1.85','-i',src,'-frames:v','1',
    '-vf',portrait?'scale=720:1280:flags=lanczos':'scale=1280:720:flags=lanczos','-q:v','2',join(out,poster)],{cwd:out});
  const tile=await sharp(join(out,poster)).resize(tileW,tileH).png().toBuffer();
  mosaic.push({input:tile,top:Math.floor(part/3)*(tileH+gap),left:(part%3)*(tileW+gap)});
  const [label,hint]=title.split(' · ');
  list.push({name:label,hint,title,seconds,scenes,desc:scenes[0].line,file,poster});
  rows.push([String(part).padStart(2,'0'),topic,title,seconds,b.width+' × '+b.height,file,checksum]);
}
await sharp({create:{width:tileW*3+gap*2,height:tileH*3+gap*2,channels:3,background:'#71839A'}})
  .composite(mosaic).jpeg({quality:95,chromaSubsampling:'4:4:4'}).toFile(join(out,'九宫格预览.jpg'));
let t=await readFile(join(source,'theater.html'),'utf8');
if(portrait)t=t.replace('</style>',await readFile(join(source,'theater-portrait.css'),'utf8')+'\n</style>')
  .replaceAll('功能宣传片','竖屏宣传片').replace('1080p · 30 fps','9∶16 · 30 fps');
if(narrated)t=t.replaceAll(portrait?'竖屏宣传片':'功能宣传片',portrait?'竖屏解说版':'横屏解说版')
  .replace('画面按 Studio 功能重绘，使用示例数据。','中文 AI 解说 · 原创配乐 · 画面为界面示意。');
const mark=(await readFile(join(campaign,'assets/mark.svg'))).toString('base64');
const web=t.replace('MARK_DATA',mark).replace('FILMS_DATA',()=>JSON.stringify(list).replaceAll('<','\\u003c'));
await writeFile(join(out,'index.html'),web);
await writeFile(join(out,'影片清单.csv'),'\ufeff'+rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n');
const archive=new Zip();
for(const path of ['index.html','九宫格预览.jpg','影片清单.csv',...list.flatMap(f=>[f.file,f.poster]),...extras]){
  archive.addFile(name+'/'+path,await readFile(join(out,path)));
}
const zip=out+'.zip';
await writeFile(zip,archive.toBuffer(),{flag:'wx',mode:0o600});
const check=new Zip(zip);
assert.equal(check.getEntries().length,narrated?39:21);
for(const e of check.getEntries())assert.equal(hash(e.getData()),hash(await readFile(join(out,e.entryName.slice(name.length+1)))));
await rename(out,destination);await rename(zip,destination+'.zip');
console.log('交付包已核验',destination);
