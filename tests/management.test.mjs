import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,readdir,writeFile,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {catalog,detail,publish,newId,organize} from '../studio/library.mjs';
import {examples,normalizeBrief} from '../studio/brief.mjs';

async function library(t){
  const root=await mkdtemp(join(tmpdir(),'luma-organizer-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const ids=[newId(),newId(),newId()];
  const produce=dir=>Promise.all(['video.mp4','preview.webm','poster.jpg'].map(name=>writeFile(join(dir,name),'sample-'+name)));
  for(const [i,id] of ids.entries()) await publish(root,normalizeBrief(examples[i]),id,produce);
  const get=()=>catalog(root,{filter:'all'});
  const change=async(action,options={})=>organize(root,{action,revision:(await get()).revision,ids,...options});
  return {root,ids,get,change,produce,film:id=>detail(root,id)};
}

test('creating, renaming and dissolving a collection keeps films and allows one-step undo',async t=>{
  const {change,get,ids,film}=await library(t);
  const a=await change('create',{ids:[ids[0]],name:'产品',color:'glass'});
  await change('assign',{ids:[ids[0],ids[1]],groupId:a.groupId});
  await change('editCollection',{groupId:a.groupId,name:'旅行',color:'coast'});
  assert.equal((await get()).collections[0].name,'旅行');
  await assert.rejects(change('create',{name:'旅行',color:'glass'}),/同名/);
  assert.deepEqual((await film(ids[1])).collectionIds,[a.groupId]);
  const b=await change('create',{name:'精选',color:'sand'});
  await change('deleteCollection',{groupId:a.groupId});
  assert.deepEqual((await film(ids[1])).collectionIds,[b.groupId]);
  await change('undo');
  assert.deepEqual((await film(ids[1])).collectionIds,[a.groupId,b.groupId]);
  await assert.rejects(change('undo'),/撤销/);
  assert.equal((await get()).items.length,3);
  await change('remove',{ids:[ids[0]],groupId:b.groupId});
  assert.deepEqual((await film(ids[0])).collectionIds,[a.groupId]);
});
test('batch validation and stale writes never leak partial state',async t=>{
  const {root,change,ids,get}=await library(t);
  const v=(await get()).revision;
  await assert.rejects(change('archive',{ids:[ids[0],newId()]}),/找不到/);
  await assert.rejects(change('archive',{ids:[ids[0],ids[0]]}));
  await assert.rejects(change('create',{name:'别名',color:'../../test'}));
  await assert.rejects(change('assign',{groupId:'ignored'}));
  assert.equal((await get()).revision,v);
  const a=await Promise.allSettled(['favorite','archive'].map(action=>organize(root,{action,ids,revision:v})));
  assert.equal(a.filter(r=>r.status==='fulfilled').length,1);
  const current=await get();
  assert.ok(current.items.every(f=>f.archived) !== current.items.every(f=>f.favorite));
  await assert.rejects(organize(root,{action:'undo',ids,revision:v}),/已更新/);
  await change('undo');
  assert.ok((await get()).items.every(f=>!f.favorite&&!f.archived));
});
test('tags, notes, named reviews, bulk naming and archive state survive reopening',async t=>{
  const {change,ids,get,film,root}=await library(t);
  const {groupId}=await change('create',{name:'夜航',color:'vinyl'});
  await change('setInfo',{ids:[ids[0]],status:'review',name:'一叶轻舟',collectionIds:[groupId],tags:['  #海上  ','Night','night'],note:'检查 00:03 转场'});
  assert.deepEqual((await film(ids[0])).tags,['海上','night']);
  await change('addTags',{tags:['海上','日落']});
  await change('removeTags',{tags:['海上']});
  await change('status',{status:'approved'});
  await change('serial',{name:'海岸计划'});
  assert.equal((await film(ids[1])).title,'海岸计划 02');
  assert.equal((await film(ids[0])).note,'检查 00:03 转场');
  assert.equal((await catalog(root,{query:'日落'})).total,3);
  assert.equal((await catalog(root,{query:'夜航'})).total,3);
  await change('archive');
  assert.equal((await catalog(root)).total,0);
  await change('restore');
  assert.ok((await get()).items.every(f=>f.status==='approved'&&f.tags.includes('日落')));
});
test('bulk exports are independent safe MP4 copies with a spreadsheet-safe manifest',async t=>{
  const {root,change,ids,get}=await library(t);
  await change('rename',{ids:[ids[0]],name:'=2+3 /「A」'});
  const rev=(await get()).revision;
  const a=await change('export');
  assert.match(a.path,/^videos\/exports\/[0-9a-f-]+$/);
  const files=await readdir(join(root,a.path));
  assert.equal(files.filter(f=>f.endsWith('.mp4')).length,3);
  assert.ok(files.includes('作品清单.csv'));
  const csv=await readFile(join(root,a.path,'作品清单.csv'),'utf8');
  assert.match(csv,/"'=2\+3/);
  assert.equal((await get()).revision,rev);
  const before=await readdir(join(root,'videos','exports'));
  await assert.rejects(change('export',{ids:[ids[0],newId()]}));
  assert.deepEqual(await readdir(join(root,'videos','exports')),before);
});
test('an invalid library or a linked metadata file never triggers replacement',async t=>{
  const {root,change,ids}=await library(t);
  const source=join(root,'videos',ids[0],'film.json');
  const original=await readFile(source);
  await symlink(source,join(root,'videos','.library.json'));
  await assert.rejects(change('favorite'),/资料文件/);
  assert.deepEqual(await readFile(source),original);
});
test('new versions link to their originals without mutating the originals',async t=>{
  const {root,ids,produce,film,change}=await library(t);
  const id=newId();
  await change('create',{name:'电影',color:'coast'});
  await change('addTags',{tags:['旅行']});
  await change('status',{status:'approved'});
  const before=await film(ids[0]);
  const version=await publish(root,normalizeBrief(examples[1]),id,produce,ids[0]);
  assert.equal(version.parentId,ids[0]);
  assert.deepEqual(version.tags,before.tags);
  assert.deepEqual(version.collectionIds,before.collectionIds);
  assert.equal(version.status,'new');
  await change('addTags',{ids:[id],tags:['第二版']});
  assert.deepEqual((await film(id)).tags,['旅行','第二版']);
  assert.deepEqual(await film(ids[0]),before);
  await assert.rejects(publish(root,normalizeBrief(examples[0]),id,produce,ids[1]));
  await assert.rejects(publish(root,normalizeBrief(examples[0]),newId(),produce,newId()));
});

import {filterLibrary, splitTags, selectionRange, comparisonPlan, timecode, commonTags} from '../dist/steamharness/build/main/model.js';

test('gallery combines folders, tags, metadata, text and format without including archived work',async t=>{
  const {get, change, ids}=await library(t);
  const {groupId}=await change('create',{name:'海岸风景',color:'coast',ids:ids.slice(0,2)});
  await change('addTags',{tags:['品牌','旅行'],ids:ids.slice(0,2)});
  await change('status',{status:'review',ids:[ids[0]]});
  const available=await get();
  const find=options=>filterLibrary(available.items,available.collections,options).map(v=>v.id);
  assert.deepEqual(find({view:groupId,tags:['品牌','旅行'],filters:{format:'wide',length:'medium',style:'cinema',status:'review'},query:'海岸 白帆'}),[ids[0]]);
  assert.deepEqual(find({view:'ungrouped'}),[ids[2]]);
  assert.deepEqual(find({filters:{format:'tall',length:'short'}}),[ids[2]]);
  assert.deepEqual(find({sort:'long'}),ids);
  assert.equal(commonTags(available.items).length,2);
  assert.deepEqual(splitTags(' #海岛，#海岛、白帆,    展会\n '),['海岛','白帆','展会']);
  await change('archive',{ids:[ids[0]]});
  const final=await get();
  assert.deepEqual(filterLibrary(final.items,final.collections,{view:groupId}).map(item=>item.id),[ids[1]]);
  assert.equal(filterLibrary(final.items,final.collections,{view:'archived'}).length,1);
});

test('range selection follows the visible sort in both directions',()=>{
  const rows=['a','b','c','d'].map(id=>({id}));
  assert.deepEqual(selectionRange(rows,'c','a'),['a','b','c']);
  assert.deepEqual(selectionRange(rows,'b','d'),['b','c','d']);
  assert.deepEqual(selectionRange(rows,'outside','b'),['b']);
});
test('synchronized playback keeps a consistent time ruler and frame-resolution timecode',()=>{
  assert.deepEqual(comparisonPlan(9,12,true),{seconds:12,rates:[.75,1]});
  assert.deepEqual(comparisonPlan(12,9,false),{seconds:9,rates:[1,1]});
  assert.deepEqual(comparisonPlan(30,6,true),{seconds:30,rates:[1,.2]});
  assert.equal(timecode(1+1/30),'00:01:01');
  assert.equal(timecode(6.5),'00:06:15');
  assert.equal(timecode(60),'01:00:00');
});
