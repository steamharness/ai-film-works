import { readdir, mkdir, rename, rm, writeFile, lstat } from 'node:fs/promises';
import { join } from 'node:path';
import { formats, plainText } from './brief.mjs';
import { storedBrief } from './showcase.mjs';
import { optional, directory, folder, read, videoId, newId, idPattern } from './storage.mjs';
import { libraryState, withOrganization, changeLibrary } from './organizer.mjs';
export { videoId, newId } from './storage.mjs';

async function readEntry(root, id, state, withPoster = false) {
  const dir = await folder(root,id);
  const meta = JSON.parse((await read(dir,'film.json',16384)).toString());
  if (meta.id !== id || !Number.isSafeInteger(meta.createdAt) || !Number.isSafeInteger(meta.bytes))
    throw new Error('作品元数据不完整。');
  const brief = storedBrief(meta.brief);
  const [width,height] = formats[brief.format];
  const name = await optional(join(dir,'title.txt'));
  const title = name ? plainText((await read(dir,'title.txt',512)).toString(),60,'作品名') : (brief.originalTitle ?? brief.scenes[0].title);
  const favorite = !!(await optional(join(dir,'favorite')))?.isFile();
  const archived = !!(await optional(join(dir,'archived')))?.isFile();
  const info = {id, title, createdAt:meta.createdAt, width, height, bytes:meta.bytes, favorite, archived,
    ...brief, path:`videos/${id}/video.mp4`};
  if (brief.style==='showcase') info.tags=[brief.topic,'Studio','宣传片'];
  if (brief.series==='steamharness-studio-narrated') info.tags.push('中文解说');
  if (withPoster) info.poster = (await read(dir,'poster.jpg',300000)).toString('base64');
  if (meta.parentId) {
    info.parentId=videoId(meta.parentId);
    // The original classification is copied only once. Later edits to either
    // version are independent. A dissolved collection must stay gone.
    info.tags=(meta.inherited?.tags??[]).slice(0,20).map(tag=>plainText(tag,18,'标签'));
    const present=new Set(state.collections.map(c=>c.id));
    info.collectionIds=(meta.inherited?.collectionIds??[]).filter(id=>present.has(videoId(id)));
  }
  return withOrganization(info,state);
}

export async function detail(root, id, withPoster = false) {
  return readEntry(root,id,await libraryState(root),withPoster);
}

export async function catalog(root, { posters = false, offset = 0, limit = 16, filter = 'active', query = '' } = {}) {
  const base = await directory(join(root,'videos'));
  const state = await libraryState(root);
  const organization={revision:state.revision,collections:state.collections,undoLabel:state.undoLabel || ''};
  const empty = { ...organization, items:[], total:0, counts:{ active:0, favorite:0, archived:0 }, damaged:0 };
  if (!base) return empty;
  if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > 24 ||
      !['active','favorite','archived','all'].includes(filter)) throw new Error('作品筛选方式无效。');
  const keyword = plainText(query, 60, '关键词', true).toLowerCase();
  const ids = (await readdir(base,{withFileTypes:true})).filter(row=>row.isDirectory() && idPattern.test(row.name)).map(row=>row.name);
  const records = [];
  let damaged = 0;
  for (let i=0; i<ids.length; i+=12) {
    const results = await Promise.allSettled(ids.slice(i,i+12).map(id => readEntry(root,id,state)));
    for (const result of results) {
      if (result.status==='fulfilled') records.push(result.value);
      else damaged++;
    }
  }
  const counts = { active:0, favorite:0, archived:0 };
  const matches = records.filter(item => {
    if (item.archived) counts.archived++;
    else { counts.active++; if (item.favorite) counts.favorite++; }
    if (filter!=='all' && (item.archived !== (filter==='archived') || (filter==='favorite' && !item.favorite))) return false;
    return !keyword || [item.title, ...item.scenes.flatMap(s=>[s.title,s.line]),...item.tags,...state.collections.filter(c=>item.collectionIds.includes(c.id)).map(c=>c.name)].some(value => value.toLowerCase().includes(keyword));
  }).sort((a,b)=>b.createdAt-a.createdAt || a.id.localeCompare(b.id));
  const items=matches.slice(offset,offset+limit);
  if (posters) await Promise.all(items.map(async item=>{
    try { item.poster=(await read(join(base,item.id),'poster.jpg',300000)).toString('base64'); }
    catch { item.poster=''; }
  }));
  return { ...organization, items, total:matches.length, counts, damaged };
}

export async function organize(root, command) {
  return changeLibrary(root, command, (id,state)=>readEntry(root,id,state));
}

// The original single-film contract also writes through the shared transaction.
export async function manage(root, id, action, name) {
  if (!['rename','archive','restore','favorite','unfavorite'].includes(action)) throw new Error('不支持这项管理操作。');
  await changeLibrary(root,{action,ids:[id],name},(id,state)=>readEntry(root,id,state),true);
  return detail(root,id);
}

export async function playback(root, id) {
  const dir=await folder(root,id);
  const info=await detail(root,id);
  const file = (await optional(join(dir,'preview.webm')))?.isFile() ? 'preview.webm' : 'video.mp4';
  const bytes=await read(dir,file,16*1024*1024);
  return { info, mime:file.endsWith('webm')?'video/webm':'video/mp4', bytes:bytes.toString('base64') };
}

export async function publish(root, brief, id, produce, parentId = undefined) {
  videoId(id);
  brief=storedBrief(brief);
  if (id===parentId) throw new Error('不能将自己设为来源。');
  const base = await directory(join(root,'videos'),true);
  const dest = join(base,id);
  if (await optional(dest)) {
    const previous=await detail(root,id);
    if (previous.parentId !== parentId || JSON.stringify(storedBrief(previous))!==JSON.stringify(brief)) throw new Error('同一请求已生成其他内容，请开启新一轮制作。');
    return previous;
  }
  const original=parentId?await detail(root,parentId):null;
  const inherited=original?{tags:original.tags,collectionIds:original.collectionIds}:undefined;
  const temp=join(base,'.render-'+id);
  await mkdir(temp,{mode:0o700}).catch(error=>{
    if(error.code==='EEXIST') throw new Error('这个任务正在渲染，请检查原运行记录。');
    throw error;
  });
  try {
    if (await optional(dest)) throw new Error('该任务已完成，请刷新作品库。');
    await produce(temp);
    const movie=await lstat(join(temp,'video.mp4'));
    const poster=await lstat(join(temp,'poster.jpg'));
    if (!movie.isFile() || !movie.size || !poster.isFile() || !poster.size) throw new Error('视频或封面生成失败。');
    await writeFile(join(temp,'film.json'),JSON.stringify({id,brief,parentId,inherited,createdAt:Date.now(),bytes:movie.size},null,2)+'\n',{mode:0o600});
    await rename(temp,dest);
  } catch (error) {
    await rm(temp,{recursive:true,force:true}).catch(()=>{});
    throw error;
  }
  return detail(root,id);
}
