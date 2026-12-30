import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, mkdir, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { examples, formats, styles, themes, normalizeBrief, asFields } from '../studio/brief.mjs';
import { composition } from '../artwork/composition.mjs';
import { score } from '../artwork/score.mjs';
import { newId, catalog, detail, manage, playback, publish, videoId } from '../studio/library.mjs';
import { videoEnvironment, runProgram } from '../studio/programs.mjs';
import { directorTools } from '../studio/director-tools.ts';
import { directorPreview,previewLeaseMs,savePreviewContext } from '../studio/preview-context.mjs';

const brief = normalizeBrief(examples[0]);
const id = 'c'.repeat(32);
const sample = {id,title:'山海之间',width:1280,height:720,...brief};
const root = new URL('../',import.meta.url);

test('the manifest wires library calls to the registered workflow and includes a native Bot',async()=>{
  const spec=JSON.parse(await readFile(new URL('steamharness.json',root)));
  assert.equal(spec.defaultEntry,'main');
  assert.deepEqual(spec.entries.map(e=>e.type).sort(),['bot','kanban','workflow']);
  for(const entry of spec.entries) assert.ok((await readFile(new URL(entry.entry,root))).length>40);
  assert.deepEqual(spec.entries[0].businessMethods,{
    'videos.list':{entryId:'films',entrypointId:'catalog'},
    'videos.get':{entryId:'films',entrypointId:'detail'}
  });
});

test('every look, aspect ratio and canvas uses a deterministic three-shot HyperFrames timeline',async()=>{
  const css=await readFile(new URL('artwork/film.css',root),'utf8');
  const motion=await readFile(new URL('artwork/motion.js',root),'utf8');
  const documents = new Set();
  for (const style of Object.keys(styles)) for(const [format,[w,h]] of Object.entries(formats)) for(const theme of Object.keys(themes)) {
    const b=normalizeBrief({...examples[0],style,format,theme,music:'off'});
    const html=composition(b,css,motion);
    assert.equal(html,composition(normalizeBrief(asFields(b)),css,motion));
    assert.ok(html.includes(`data-width="${w}" data-height="${h}"`));
    assert.equal((html.match(/class="scene"/g)||[]).length,3);
    assert.match(html,/window\.__timelines\['film'\] = tl/);
    assert.doesNotMatch(html,/<audio|Math\.random|Date\.now|repeat:\s*-1|src="https?:/);
    documents.add(html);
  }
  assert.equal(documents.size,12);
});

test('untrusted text stays text and invalid options are rejected',()=>{
  const b=normalizeBrief({...examples[0],opening:'</h1><script>',middleLine:'a&b <x> "ok"'});
  const html=composition(b,'');
  assert.doesNotMatch(html,/<\/h1><script>/);
  assert.match(html,/&lt;script&gt;/);
  assert.match(html,/a&amp;b &lt;x&gt; &quot;ok&quot;/);
  for (const invalid of [{style:'constructor'},{theme:'__proto__'},{format:'4k'},{seconds:'9; exit'},{seconds:100},{opening:''},{opening:'中'.repeat(15)},{endingLine:'字'.repeat(31)},{music:'maybe'}]) {
    assert.throws(()=>normalizeBrief({...examples[0],...invalid}));
  }
  for(const bad of ['','.', 'A'.repeat(32),'../'+id,'../../.env','foo.mp4',undefined]) assert.throws(()=>videoId(bad));
});

test('music is finite, deterministic, non-silent and exactly the requested duration',()=>{
  for(const style of Object.keys(styles)) {
    const file=score(style,6);
    assert.equal(file.readUInt32LE(40),6*44100*2);
    assert.equal(file.length,file.readUInt32LE(4)+8);
    assert.ok(file.subarray(44).some(v=>v>0));
    assert.deepEqual(file,score(style,6));
  }
});

async function temporaryLibrary(t) {
  // Only file-operation fixtures. No Studio account, project, model or database is created.
  const dir=await mkdtemp(join(tmpdir(),'lumamotion-files-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  return dir;
}
async function bytes(dir) {
  await writeFile(join(dir,'video.mp4'),'original');
  await writeFile(join(dir,'poster.jpg'),'poster');
  await writeFile(join(dir,'preview.webm'),'preview');
}

test('publish once, reject mismatched repeats, never list partial or failed renders',async t=>{
  const dir=await temporaryLibrary(t);
  assert.deepEqual((await catalog(dir)).items,[]);
  const ready=Promise.withResolvers(),proceed=Promise.withResolvers();
  const first=publish(dir,brief,id,async work=>{ready.resolve();await proceed.promise;await bytes(work);});
  await ready.promise;
  assert.equal((await catalog(dir)).total,0);
  await assert.rejects(publish(dir,brief,id,bytes),/正在渲染/);
  proceed.resolve();
  await first;
  assert.equal((await publish(dir,brief,id,()=>assert.fail())).id,id);
  await assert.rejects(publish(dir,{...brief,theme:'light'},id,bytes),/新一轮/);
  await assert.rejects(publish(dir,brief,newId(),async()=>{throw new Error('cancel');}),/cancel/);
  assert.deepEqual(await readdir(join(dir,'videos')),[id]);
});

test('titles, favorites and archive flags are independent. Playback always selects the exact file',async t=>{
  const dir=await temporaryLibrary(t);
  await publish(dir,brief,id,bytes);
  const second=newId();
  await publish(dir,brief,second,bytes);
  const original=await detail(dir,id);
  assert.equal((await catalog(dir,{limit:1})).items.length,1);
  await Promise.all([manage(dir,id,'favorite'),manage(dir,id,'rename','海上的风')]);
  assert.equal((await catalog(dir,{filter:'favorite'})).items[0].title,'海上的风');
  assert.equal((await catalog(dir,{query:'海上的风'})).total,1);
  assert.equal((await catalog(dir,{query:'白帆'})).total,2);
  assert.equal((await catalog(dir,{query:'不存在'})).total,0);
  assert.equal((await detail(dir,second)).title,original.title);
  await manage(dir,id,'archive');await manage(dir,id,'archive');
  assert.equal((await catalog(dir,{filter:'active'})).total,1);
  assert.equal((await catalog(dir,{filter:'archived'})).items[0].id,id);
  const clip=await playback(dir,id);
  assert.equal(clip.info.id,id);
  assert.equal(Buffer.from(clip.bytes,'base64').toString(),'preview');
  assert.equal(clip.mime,'video/webm');
  await manage(dir,id,'restore');await manage(dir,id,'unfavorite');
  assert.equal((await detail(dir,id)).favorite,false);
  await assert.rejects(manage(dir,id,'delete'),/不支持/);
  await assert.rejects(manage(dir,id,'rename','   '),/作品名/);
  assert.equal(await readFile(join(dir,original.path),'utf8'),'original');
  assert.deepEqual((await detail(dir,id)).scenes,original.scenes);
});

test('malformed folders and links cannot expose a different file',async t=>{
  const dir=await temporaryLibrary(t);
  await publish(dir,brief,id,bytes);
  const base=join(dir,'videos');
  await symlink(join(base,id),join(base,newId()),'dir');
  const broken=newId();
  await mkdir(join(base,broken));
  await symlink(join(base,id,'film.json'),join(base,broken,'film.json'));
  const found=await catalog(dir);
  assert.equal(found.total,1);assert.equal(found.damaged,1);
  await assert.rejects(detail(dir,broken));
  await assert.rejects(playback(dir,'../'+id));
  const root2=await temporaryLibrary(t);
  await symlink(base,join(root2,'videos'),'dir');
  await assert.rejects(catalog(root2),/普通目录/);
});

test('render subprocesses inherit neither model credentials nor host settings, and honor cancellation',async()=>{
  assert.equal(Object.keys(videoEnvironment()).some(k=>/TOKEN|KEY|URL|PASSWORD|STEAMHARNESS|NODE_OPTIONS/i.test(k)),false);
  const controller=new AbortController();
  const child=runProgram(process.execPath,['-e','setInterval(()=>{},10000)'],{signal:controller.signal});
  controller.abort();
  await assert.rejects(child,/停止/);
});

function director(status='success',choices={},policy='workspace',agent='build') {
  const events=[],values={};
  const board={async call(method,values){
    events.push([method,values]);
    return method==='videos.list'?{records:[sample],total:1}:{...sample,id:values.id};
  }};
  const run={id:'run-1',async wait(){events.push(['wait']);return {status};},dispose(){events.push(['dispose']);}};
  const engine={async start(...args){events.push(['start',...args]);return run;}};
  const context={
    projectId:'film-project',entryId:'director',conversation:{conversationId:'chat-1',
      async getValue(){return {values};},async setValue(key,value){values[key]=value;}},
    entries:{
      kanban(entry){assert.equal(entry,'main');return board;},
      workflow(entry){assert.equal(entry,'films');return engine;}
    },
    ui:{async present(target,options){events.push([target===board?'presentBoard':'presentRun',options]);}}
  };
  const input={requestId:'turn-1',choices,permissionPolicy:policy,agent,preview:{status:'none'}};
  // A resident Agent can re-create the tool set on subsequent calls.
  return {events,invoke:(name,values)=>directorTools(context,input).find(tool=>tool.name===name).execute('call-1',values)};
}
test('the director respects fixed controls, awaits a durable run and presents the exact Kanban card once',async()=>{
  const {events,invoke}=director('success',{style:'pulse',theme:'light',format:'tall',seconds:'9',music:'off'});
  const result=await invoke('create_video',examples[0]);
  assert.equal(result.isError,false);
  assert.deepEqual(events.map(e=>e[0]),['start','wait','videos.get','presentBoard','dispose']);
  const [,operation,params,options]=events[0];
  assert.equal(operation,'render');
  assert.equal(params.seconds,'9');assert.equal(params.music,'off');assert.equal(params.style,'pulse');
  assert.equal(params.format,'tall');assert.equal(params.theme,'light');
  assert.equal(options.requestId,'film-'+params.job);
  assert.equal(events[2][1].id,params.job);
  assert.equal(events[3][1].params.videoId,params.job);
  assert.equal((await invoke('create_video',examples[0])).isError,true);
  assert.equal(events.filter(e=>e[0]==='start').length,1);
});

test('read-only mode, wait-for-input and failed renders cannot produce success cards',async()=>{
  const locked=director('success',{},'read-only');
  assert.equal((await locked.invoke('create_video',examples[1])).isError,true);
  assert.equal(locked.events.length,0);
  const plan=director('success',{},'workspace','plan');
  assert.equal((await plan.invoke('create_video',examples[1])).isError,true);
  assert.equal(plan.events.length,0);
  for(const status of ['failed','aborted','waiting_for_input']) {
    const {events,invoke}=director(status);
    assert.equal((await invoke('create_video',examples[1])).isError,true);
    assert.deepEqual(events.map(e=>e[0]),['start','wait','presentRun','dispose']);
  }
});
test('the director reads the current film for its own conversation without a composer parameter',async t=>{
  const dir=await temporaryLibrary(t);
  await publish(dir,brief,id,bytes);
  globalThis.steamharness={defineBot:value=>value,defineExecutor:value=>value,defineEntrypoint:value=>value,defineProject:value=>value};
  try {
    const {executor}=await import('../director.ts');
    assert.equal(executor.engine,'agent');
    assert.equal(executor.conversation.collapseIntermediate,false);
    assert.equal(executor.agent.modelSource,'user-settings');
    assert.deepEqual(executor.agent.tools,['runtime_info']);
    const {executor:films}=await import('../films.ts');
    const sync=films.entrypoints.find(item=>item.id==='preview-context');
    const session='chat-1',view=randomUUID();
    const runtimeInfo={project:{directory:dir}};
    const write=(video,entryId='main')=>sync.workflow.run(sync.createInput({paramValues:{session,view,video}}),{runtimeInfo,entries:{caller:{entryId}}});
    await assert.rejects(write(id,'director'),/只能从 AI 作品库/);
    await write(id);
    const base={prompt:'选中了哪个视频？',systemPrompt:'原有上下文'};
    const prepared=conversationId=>executor.prepareInput(base,{
      runtimeInfo,conversation:{conversationId},paramValues:{look:'pulse'}
    });
    const selected=await prepared(session);
    const toolContext={entries:{kanban:()=>({}),workflow:()=>({})}};
    const tools=executor.agent.createTools(toolContext,selected);
    assert.deepEqual(tools.map(({name})=>name).sort(),['create_video','get_current_video','list_videos','show_video']);
    for(const {name} of tools)assert.ok(executor.tools.some(policy=>policy.name===name&&policy.enabled));
    const snapshot=async value=>JSON.parse((await executor.agent.createTools(toolContext,value)
      .find(tool=>tool.name==='get_current_video').execute('call-1',{})).content[0].text);
    const expected={status:'selected',id,title:brief.scenes[0].title};
    assert.deepEqual(await snapshot(selected),expected);
    assert.equal(selected.prompt,base.prompt);
    assert.match(selected.systemPrompt,/先调用 get_current_video/);
    assert.ok(selected.systemPrompt.includes(base.systemPrompt));
    assert.deepEqual(selected.choices,{style:'pulse'});
    assert.deepEqual(await snapshot(await prepared('another-chat')),{status:'unavailable'});
    await write('none');
    assert.deepEqual(await snapshot(await prepared(session)),{status:'none'});
    assert.deepEqual(await snapshot(selected),expected,'A tool uses the prepared snapshot for its own turn');
  } finally { delete globalThis.steamharness; }
});

test('preview leases expire and conflicting windows never choose a film for one another',async t=>{
  const dir=await temporaryLibrary(t);
  const session='example',view=randomUUID(),other=randomUUID();
  const save=(window,video,now=1000)=>savePreviewContext(dir,{session,view:window,video},now);
  await save(view,'none');
  await save(other,id);
  assert.deepEqual(await directorPreview(dir,session,1001),{status:'ambiguous'});
  await save(other,'closed');
  assert.deepEqual(await directorPreview(dir,session,1001),{status:'none'});
  assert.deepEqual(await directorPreview(dir,session,1000+previewLeaseMs),{status:'unavailable'});
  await assert.rejects(savePreviewContext(dir,{session:'../other',view,video:'none'}),/对话编号/);
});

test('reopening an existing card never submits a new render',async()=>{
  const {events,invoke}=director();
  await invoke('list_videos',{filter:'active',query:'山'});
  await invoke('show_video',{id});
  assert.deepEqual(events.map(e=>e[0]),['videos.list','videos.get','presentBoard']);
  assert.equal(events.at(-1)[1].params.videoId,id);
});
