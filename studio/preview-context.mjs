import { createHash, randomUUID } from 'node:crypto';
import { readdir, rename, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { detail } from './library.mjs';
import { directory, idPattern, optional, read, videoId } from './storage.mjs';

export const previewLeaseMs=5*60*1000;
const viewPattern=/^[a-f0-9-]{36}$/u;
const sessionPattern=/^[A-Za-z0-9_-]{1,200}$/u;

async function scope(root,session,create=false){
  if(typeof session!=='string'||!sessionPattern.test(session))throw new Error('对话编号无效。');
  let dir=root;
  for(const part of ['dist','steamharness','cache','director-preview',createHash('sha256').update(session).digest('hex')]){
    dir=await directory(join(dir,part),create);
    if(!dir)return null;
  }
  return dir;
}
export async function savePreviewContext(root,{session,view,video,signal},now=Date.now()){
  if(typeof view!=='string'||!viewPattern.test(view))throw new Error('预览会话标识无效。');
  if(video!=='none'&&video!=='closed')videoId(video);
  signal?.throwIfAborted();
  const dir=await scope(root,session,video!=='closed');
  const file=view+'.json';
  if(video==='closed'){
    if(dir)await unlink(join(dir,file)).catch(error=>{if(error.code!=='ENOENT')throw error;});
    return {session,view,video};
  }
  // A private, atomic, short-lived reference, never the video or chat content.
  const expiresAt=now+previewLeaseMs;
  const temporary=join(dir,'.'+randomUUID()+'.tmp');
  await writeFile(temporary,JSON.stringify({session,view,video,expiresAt}),{flag:'wx',mode:0o600});
  try{
    signal?.throwIfAborted();
    await rename(temporary,join(dir,file));
  }finally{
    await unlink(temporary).catch(error=>{if(error.code!=='ENOENT')throw error;});
  }
  return {session,view,video,expiresAt};
}

export async function directorPreview(root,session,now=Date.now()){
  const dir=session&&await scope(root,session);
  if(!dir)return {status:'unavailable'};
  const ids=new Set();
  for(const entry of await readdir(dir,{withFileTypes:true})){
    if(!entry.isFile()||!viewPattern.test(entry.name.slice(0,-5))||!entry.name.endsWith('.json'))continue;
    let record;
    try{record=JSON.parse(await read(dir,entry.name,2048));}
    catch(error){if(!(await optional(join(dir,entry.name))))continue;throw error;}
    if(record?.session!==session||record.view+'.json'!==entry.name||!Number.isFinite(record.expiresAt)||record.expiresAt<=now)continue;
    if(record.video==='none'||idPattern.test(record.video))ids.add(record.video);
  }
  if(ids.size>1)return {status:'ambiguous'};
  const [id]=ids;
  if(!id)return {status:'unavailable'};
  if(id==='none')return {status:'none'};
  const film=await detail(root,id);
  return film?.id===id&&typeof film.title==='string'?{status:'selected',id,title:film.title}:{status:'unavailable'};
}
