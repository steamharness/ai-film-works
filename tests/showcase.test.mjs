import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mkdtemp,writeFile,rm,readFile,readdir} from 'node:fs/promises';
import {normalizeBrief,asFields,examples} from '../studio/brief.mjs';
import {storedBrief,libraryStyles} from '../studio/showcase.mjs';
import {catalog,detail,publish,organize,playback,newId} from '../studio/library.mjs';
import {chapterAt,chapterStart,inSeries,pairedFormat,filterLibrary,renderStyles,styles} from '../dist/steamharness/build/main/model.js';
import {films,vertical,edition} from '../campaigns/studio/source/series.mjs';

test('a complete campaign has two independently identified editions of each feature',()=>{
  const records=[...films,...vertical];
  assert.equal(new Set(records.map(f=>f.id)).size,18);
  for(const {brief,id} of records){
    assert.match(id,/^[a-f0-9]{32}$/);
    assert.deepEqual(storedBrief(brief),brief);
    assert.equal(brief.scenes.length,brief.part===0?9:3);
    assert.equal(brief.seconds,brief.part===0?30:18);
    assert.deepEqual([brief.width,brief.height],brief.format==='wide'?[1920,1080]:[1080,1920]);
    assert.throws(()=>normalizeBrief(asFields(brief)));
  }
  assert.equal(Object.keys(renderStyles).length,3);
  assert.equal(styles.showcase,libraryStyles.showcase);
  assert.equal(films.reduce((n,f)=>n+f.brief.seconds,0),174);
  assert.deepEqual(films.map(f=>f.brief.scenes),vertical.map(f=>f.brief.scenes));
});
test('a malformed showcase cannot impersonate another project, aspect ratio or duration',()=>{
  const e=films[1].brief;
  for (const patch of [
    {series:'unknown'},{part:9},{part:-1},{part:1.5},{part:0},{seconds:17},{music:'off'},
    {format:'square'},{format:'tall'},{width:1280},{topic:'#bad'},{theme:'blue'},{originalTitle:''},
    {scenes:e.scenes.slice(1)}, {scenes:e.scenes.map((s,i)=>({...s,at:i===1?-2:s.at}))},
    {scenes:e.scenes.map(s=>({...s,at:0}))},{scenes:e.scenes.map(s=>({...s,at:Infinity}))},
    {scenes:e.scenes.map((s,i)=>({...s,at:i===2?18:s.at}))}
  ])assert.throws(()=>storedBrief({...e,...patch}));
  assert.equal(storedBrief({...e,path:'/tmp/other.mp4'}).path,undefined);
});
test('chapter clocks follow the authored cuts and retain the ordinary three-act renderer',()=>{
  const overview=films[0].brief,episode=vertical[3].brief;
  assert.deepEqual(overview.scenes.map((_,i)=>chapterStart(overview,i)),[0,3,6,9,12,15,18,21,24]);
  assert.equal(chapterAt(overview,14.999),4);
  assert.equal(chapterAt(overview,15),5);
  assert.equal(chapterAt(overview,30),8);
  assert.equal(chapterAt(episode,5.5),1);
  assert.equal(chapterAt(episode,11.159),1);
  assert.equal(chapterAt(episode,11.16),2);
  const plain=normalizeBrief(examples[0]);
  assert.equal(chapterStart(plain,2),8);
  assert.equal(chapterAt(plain,7.95),1);
  assert.equal(chapterAt(plain,12),2);
});
test('series playback respects orientation, episode order and archive state',()=>{
  const list=[...films,...vertical].map(({brief,id})=>({...brief,id})).reverse();
  const one=list.find(f=>f.id===films[2].id);
  assert.deepEqual(inSeries(list,one).map(f=>f.id),films.map(f=>f.id));
  const alt=pairedFormat(list,one);
  assert.equal(alt.id,vertical[2].id);
  alt.archived=true;
  assert.equal(pairedFormat(list,one),undefined);
  assert.deepEqual(inSeries(list,alt),[]);
  assert.equal(inSeries(list,list.find(f=>f.id===vertical[5].id)).length,8);
  assert.deepEqual(inSeries(list,{}),[]);
});
test('both editions can coexist with template films, retain edits and export accurate metadata',async t=>{
  const root=await mkdtemp(join(tmpdir(),'showcase-test-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  const copy=async dir=>Promise.all(['video.mp4','preview.webm','poster.jpg'].map(f=>writeFile(join(dir,f),f)));
  const old=await publish(root,normalizeBrief(examples[0]),newId(),copy);
  const snap=()=>catalog(root,{limit:24});
  const apply=async fields=>organize(root,{revision:(await snap()).revision,...fields});
  for(const flag of [false,true]){
    const {films,collectionName,color}=edition(flag);
    const ids=[];
    for(const {brief,id} of films.slice(0,2)){
      await publish(root,brief,id,copy);ids.push(id);
    }
    await apply({action:'create',name:collectionName,color,ids});
  }
  const library=await snap();
  assert.equal(library.total,5);assert.equal(library.damaged,0);
  const selected=filterLibrary(library.items,library.collections,{filters:{style:'showcase',format:'tall'},query:'Studio 工作台'});
  assert.equal(selected.length,2);
  assert.deepEqual(await detail(root,old.id),old);
  const {id,brief}=films[0];
  await apply({action:'rename',name:'第一版',ids:[id]});
  const saved=await publish(root,brief,id,()=>assert.fail('must not render again'));
  assert.equal(saved.title,'第一版');
  assert.deepEqual(saved.tags,['总览','Studio','宣传片']);
  await assert.rejects(publish(root,vertical[0].brief,id,copy),/新一轮/);
  assert.equal((await playback(root,id)).mime,'video/webm');
  const {path}=await apply({action:'export',ids:[id,vertical[0].id]});
  const csv=await readFile(join(root,path,'作品清单.csv'),'utf8');
  assert.match(csv,/功能宣传片/);assert.match(csv,/1920×1080/);assert.match(csv,/1080×1920/);
  assert.equal((await readdir(join(root,path))).length,3);
});

test('narrated editions preserve the original IDs and only pair with the matching soundtrack',()=>{
  const zh=edition(false,true),tall=edition(true,true);
  const records=[...films,...vertical,...zh.films,...tall.films].map(({id,brief})=>({...brief,id}));
  assert.equal(new Set(records.map(item=>item.id)).size,36);
  for (const [i,entry] of zh.films.entries()) {
    assert.equal(entry.key,films[i].key);
    assert.deepEqual(entry.brief.scenes,films[i].brief.scenes);
    assert.deepEqual(storedBrief(entry.brief),entry.brief);
    assert.match(entry.brief.originalTitle,/中文解说/);
    assert.equal(pairedFormat(records,entry.brief).id,tall.films[i].id);
    assert.equal(pairedFormat(records,films[i].brief).id,vertical[i].id);
  }
  assert.deepEqual(inSeries(records,zh.films[0].brief).map(f=>f.id),zh.films.map(f=>f.id));
});
