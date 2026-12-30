import { join } from 'node:path';
import { open, writeFile, rename, rm, mkdir } from 'node:fs/promises';
import { constants } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import { plainText, themes } from './brief.mjs';
import { libraryStyles } from './showcase.mjs';
import { directory, read, folder, optional, newId, videoId } from './storage.mjs';

const fileName = '.library.json';
const maxSize = 16*1024*1024;
const covers = ['coast','glass','vinyl','violet','sand','fjord','studio','mobile'];
const statuses = ['new','review','approved','changes'];
const titleFor = {
  create:'新建合集', editCollection:'修改合集', deleteCollection:'解散合集',
  archive:'归档', restore:'恢复作品', favorite:'收藏', unfavorite:'取消收藏',
  setInfo:'更新作品资料', rename:'重命名', serial:'批量改名', status:'更改审片状态',
  addTags:'添加标签',removeTags:'移除标签',assign:'加入合集',remove:'移出合集'
};
const tagKey = tag => tag.toLowerCase();
function tags(values) {
  if (!Array.isArray(values)) throw new Error('请检查标签。');
  const unique=new Map();
  for(const value of values) {
    const text=plainText(value,18,'标签').replace(/^#+/,'').trim();
    if (!text || /[,，#、]/u.test(text)) throw new Error('请用逗号分隔标签。');
    unique.set(tagKey(text),text);
  }
  if (unique.size>20) throw new Error('每部作品最多 20 个标签。');
  return [...unique.values()];
}
function status(value) {
  if(!statuses.includes(value)) throw new Error('审片状态不正确。');
  return value;
}
function collectionInfo({ name, color }) {
  if(!covers.includes(color)) throw new Error('请选择一种封面。');
  return {name:plainText(name,26,'合集名'), color};
}
function checkSnapshot(snapshot) {
  if (!Array.isArray(snapshot?.collections) || !snapshot.assets || Array.isArray(snapshot.assets) ||
    typeof snapshot.assets!=='object') throw new Error('资料结构异常。');
  const ids = new Set();
  for (const group of snapshot.collections) {
    collectionInfo(group);
    videoId(group.id);
    if(ids.has(group.id)) throw new Error('合集编号重复。');
    ids.add(group.id);
  }
  for (const [id,item] of Object.entries(snapshot.assets)) {
    videoId(id);
    if(!item || typeof item!=='object' || Array.isArray(item)) throw new Error('作品资料异常。');
    if (item.tags!==undefined) tags(item.tags);
    if (item.status!==undefined) status(item.status);
    if (item.collectionIds!==undefined && (!Array.isArray(item.collectionIds) || !item.collectionIds.every(value=>ids.has(value))))
      throw new Error('作品所属合集不存在。');
    if(item.title!==undefined) plainText(item.title,60,'作品名');
    if(item.note!==undefined) plainText(item.note,500,'备注',true);
    for(const flag of ['favorite','archived']) if(item[flag]!==undefined && typeof item[flag]!=='boolean') throw new Error('状态异常。');
  }
}
export async function libraryState(root) {
  const dir=await directory(join(root,'videos'));
  if (!dir || !await optional(join(dir,fileName))) return {version:1,revision:'initial',collections:[],assets:{}};
  try {
    const state=JSON.parse((await read(dir,fileName,maxSize)).toString());
    if(state?.version!==1) throw new Error('版本不兼容。');
    videoId(state.revision);
    checkSnapshot(state);
    if(state.previous) checkSnapshot(state.previous);
    return state;
  } catch {
    throw new Error('作品资料文件 videos/.library.json 无效。请检查文件或从备份恢复，原片没有改变。');
  }
}
export function withOrganization(info,state) {
  const item=state.assets[info.id] || {};
  return {...info,title:item.title??info.title,favorite:item.favorite??info.favorite,archived:item.archived??info.archived,
    tags:item.tags??info.tags??[],collectionIds:item.collectionIds??info.collectionIds??[],note:item.note??'',status:item.status??'new',
    editedAt:item.editedAt??info.createdAt};
}

function selected(command,optionalIds=false) {
  const ids=command.ids;
  if(!Array.isArray(ids) || (!optionalIds && ids.length===0) || ids.length>250 || new Set(ids).size!==ids.length)
    throw new Error('请选择 1 至 250 部不同的作品。');
  return ids.map(videoId);
}
function getCollection(state,id) {
  const group=state.collections.find(c=>c.id===id);
  if(!group) throw new Error('找不到这个合集，请刷新作品库。');
  return group;
}
function changeAsset(asset, command, at, i, count) {
  const {action}=command;
  switch (action) {
    case 'rename':asset.title=plainText(command.name,60,'作品名');break;
    case 'serial':
      asset.title=plainText(command.name,48,'名称前缀')+' '+String(i+1).padStart(Math.max(2,String(count).length),'0');
      break;
    case 'favorite':case 'unfavorite':asset.favorite=action==='favorite';break;
    case 'archive':case 'restore':asset.archived=action==='archive';break;
    case 'status':asset.status=status(command.status);break;
    case 'create':case 'assign':case 'remove': {
      const groups=new Set(asset.collectionIds??[]);
      if(action==='remove') groups.delete(command.groupId);
      else groups.add(command.groupId);
      asset.collectionIds=[...groups];
      break;
    }
    case 'addTags':case 'removeTags': {
      const names=tags(command.tags);
      if(!names.length) throw new Error('请先选择标签。');
      const drop=new Set(names.map(tagKey));
      asset.tags=action==='addTags'?tags([...(asset.tags??[]),...names]):(asset.tags??[]).filter(t=>!drop.has(tagKey(t)));
      break;
    }
    case 'setInfo':
      asset.title=plainText(command.name,60,'作品名');
      asset.note=plainText(command.note,500,'备注',true);
      asset.tags=tags(command.tags);
      asset.status=status(command.status);
      asset.collectionIds=[...new Set(command.collectionIds)];
      break;
    default:throw new Error('不支持这项管理操作。');
  }
  asset.editedAt=at;
}

async function prepare(state, cmd, load) {
  const action=cmd.action;
  if (action==='undo') {
    if (!state.previous) throw new Error('没有可以撤销的操作。');
    return {next:{version:1,revision:newId(),...state.previous},message:'已撤销'+state.undoLabel};
  }
  if (!Object.hasOwn(titleFor,action)) throw new Error('不支持这项管理操作。');
  const next={version:1,revision:newId(), assets:structuredClone(state.assets),collections:structuredClone(state.collections),
    previous:{assets:state.assets,collections:state.collections},undoLabel:titleFor[action]};
  let groupId=cmd.groupId;
  if(action==='create' || action==='editCollection') {
    const fields=collectionInfo(cmd);
    if(next.collections.some(g=>g.name.toLowerCase()===fields.name.toLowerCase() && (action==='create'||g.id!==groupId)))
      throw new Error('同名合集已经存在。');
    if(action==='editCollection') Object.assign(getCollection(next,groupId),fields);
    else {
      groupId=newId();
      next.collections.unshift({id:groupId,...fields});
    }
  }
  if(action==='deleteCollection') {
    getCollection(next,groupId);
    next.collections=next.collections.filter(g=>g.id!==groupId);
    for(const item of Object.values(next.assets)) if(item.collectionIds)
      item.collectionIds=item.collectionIds.filter(id=>id!==groupId);
  }
  if(action==='editCollection'||action==='deleteCollection') return {next,groupId,message:action==='deleteCollection'?'合集已解散，作品全部保留':'合集已更新'};
  const ids=selected(cmd,action==='create');
  if(['setInfo','rename'].includes(action)&&ids.length!==1) throw new Error('请只选择一部作品。');
  if(action==='setInfo') {
    if(!Array.isArray(cmd.collectionIds))throw new Error('请选择作品所属合集。');
    for(const id of cmd.collectionIds) getCollection(next,id);
  }
  if(['assign','remove'].includes(action)) getCollection(next,groupId);
  const at=Date.now();
  for(let i=0;i<ids.length;i++) {
    const id=ids[i];
    const existing=await load(id,state);
    const patch=next.assets[id]??={};
    patch.tags??=[...existing.tags];
    patch.collectionIds??=[...existing.collectionIds];
    changeAsset(patch,{...cmd,groupId},at,i,ids.length);
  }
  return {next,groupId,message:action==='create'?'已新建合集':`${titleFor[action]}完成 · ${ids.length} 部`};
}

// An entire group edit is a single replacement. A stale window cannot undo
// another user's later edit. Crashes before rename leave the old catalog intact.
async function acquire(path) {
  for(let attempt=0;attempt<60;attempt++) {
    try {return await open(path,'wx',0o600);}
    catch(error) {
      if(error.code!=='EEXIST') throw error;
      await wait(35);
    }
  }
  throw new Error('作品库正在保存，请刷新后再操作。');
}
export async function changeLibrary(root,command,load,legacySingle=false) {
  if (!command || typeof command!=='object'||Array.isArray(command) || typeof command.action!=='string' ||
    JSON.stringify(command).length>65536) throw new Error('整理请求无效。');
  const dir=await directory(join(root,'videos'),true);
  if(command.action==='export') {
    const state=await libraryState(root);
    if(!legacySingle && state.revision!==command.revision) throw new Error('作品库已更新，请刷新后重新选择。');
    return exportCopies(root,dir,selected(command),state,load);
  }
  const lockPath=join(dir,'.library.lock');
  const lock=await acquire(lockPath);
  const tmp=join(dir,'.library-'+newId()+'.tmp');
  try {
    await lock.writeFile(String(process.pid));
    const state=await libraryState(root);
    if(!legacySingle && state.revision!==command.revision) throw new Error('作品库已更新，请刷新后重新选择。');
    const {next,message,groupId}=await prepare(state,command,load);
    checkSnapshot(next);
    const raw=JSON.stringify(next,null,2)+'\n';
    if(Buffer.byteLength(raw)>maxSize) throw new Error('作品资料超过本机容量限制。');
    await writeFile(tmp,raw,{flag:'wx',mode:0o600,flush:true});
    await rename(tmp,join(dir,fileName));
    return {message,groupId,revision:next.revision,undoLabel:next.undoLabel??''};
  } finally {
    await lock.close();
    await rm(tmp,{force:true}).catch(()=>{});
    await rm(lockPath,{force:true});
  }
}

function safeName(name) {
  return [...name.replace(/[<>:"/\\|?*]/g,'_').replace(/^[. ]+|[. ]+$/g,'')].slice(0,47).join('') || '视频';
}
const csvCell = value => {
  const text=String(value).replaceAll('"','""');
  return '"'+(/^[=+\-@\t\r\n]/.test(text)?"'":'')+text+'"';
};
async function exportCopies(root,dir,ids,state,load) {
  const base=await directory(join(dir,'exports'),true);
  const name=new Date().toISOString().slice(0,19).replace(/[T:]/g,'-')+'-'+newId().slice(0,6);
  const temporary=join(base,'.transfer-'+newId());
  await mkdir(temporary,{mode:0o700});
  const rows=[['文件','作品名称','合集','标签','审片状态','风格','画布','分辨率','时长（秒）','音乐','作品编号']];
  try {
    for(const id of ids) {
      const item=await load(id,state);
      const source=await folder(root,id);
      const file=String(rows.length).padStart(3,'0')+' '+safeName(item.title)+'.mp4';
      const fd=await open(join(source,'video.mp4'),constants.O_RDONLY | (constants.O_NOFOLLOW||0));
      try {
        const stat=await fd.stat();
        if (!stat.isFile() || stat.nlink!==1 || stat.size!==item.bytes) throw new Error('原片缺失或大小已变化，请检查原片。');
        await writeFile(join(temporary,file),fd.createReadStream({autoClose:false}),{flag:'wx',mode:0o600});
      } finally { await fd.close(); }
      rows.push([file,item.title,state.collections.filter(g=>item.collectionIds.includes(g.id)).map(g=>g.name).join('、'),
        item.tags.join('、'),['未标记','待审核','已定稿','待修改'][statuses.indexOf(item.status)],libraryStyles[item.style],
        themes[item.theme],item.width+'×'+item.height,item.seconds,item.music==='on'?'有':'无',item.id]);
    }
    await writeFile(join(temporary,'作品清单.csv'),'\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n',{flag:'wx'});
    await rename(temporary,join(base,name));
  } catch(error) {
    await rm(temporary,{recursive:true,force:true}).catch(()=>{});
    throw error;
  }
  return {message:'已导出 '+ids.length+' 部原片和作品清单',path:'videos/exports/'+name,revision:state.revision};
}
