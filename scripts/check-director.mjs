// Project-level layout and interaction checks. The board reads this project's
// actual catalog. The Bot lifecycle is simulated; the real preview Workflow
// and input hook share a temporary project directory. Never connect a model.
import puppeteer from 'puppeteer-core';
import {copyFile,readFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join,extname} from 'node:path';
import {strict as assert} from 'node:assert';
import {catalog,playback,detail} from '../studio/library.mjs';
import {videoEnvironment} from '../studio/programs.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const src=join(root,'dist/steamharness/build/main');
const out=join(process.env.STEAMHARNESS_BOT_TEMP_DIR||join(root,'.checks'),'director-ui');
await mkdir(out,{recursive:true});
const browser=await puppeteer.launch({headless:true,executablePath:videoEnvironment().HYPERFRAMES_BROWSER_PATH,env:videoEnvironment(),args:['--mute-audio','--disable-background-networking']});
const faults=[];
const testRoot=await mkdtemp(join(out,'preview-context-'));
try{
 globalThis.steamharness={defineBot:v=>v,defineExecutor:v=>v,defineEntrypoint:v=>v,defineProject:v=>v};
 const {executor:director}=await import('../director.ts');
 const {executor:films}=await import('../films.ts');
 delete globalThis.steamharness;
 const sync=films.entrypoints.find(entry=>entry.id==='preview-context');
 const runtimeInfo={project:{directory:testRoot}};
 const page=await browser.newPage();
 page.setDefaultTimeout(8000);
 page.on('pageerror',e=>faults.push(e.message));
 page.on('console',m=>{if(m.type()==='error')faults.push(m.text().slice(0,150));});
 await page.setRequestInterception(true);
 page.on('request',async req=>{
   const u=new URL(req.url());
   if(u.protocol==='blob:'||u.protocol==='data:')return req.continue();
   if(u.pathname==='/favicon.ico')return req.respond({status:204});
   if(u.hostname!=='board.invalid'||!/^\/(?:covers\/)?[a-z-]+\.(?:html|js|css|webp|svg)$/.test(u.pathname))return req.abort();
   const type={'.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.svg':'image/svg+xml'}[extname(u.pathname)];
   return req.respond({contentType:type,body:await readFile(join(src,u.pathname))});
 });
 const list=await catalog(root,{posters:false,limit:24});
 const film=list.items.find(v=>v.format==='wide')||list.items[0];
 const others=list.items.filter(v=>v.id!==film?.id&&!v.archived);
 assert.ok(others.length>=3,'The preview checks require at least four existing videos.');
 assert.ok(film,'An existing movie is needed for the player regression test.');
 // The input hook reads exact titles from an isolated library without media.
 for(const item of list.items){
   const dest=join(testRoot,'videos',item.id);
   await mkdir(dest,{recursive:true});
   await copyFile(join(root,'videos',item.id,'film.json'),join(dest,'film.json'));
   await copyFile(join(root,'videos',item.id,'title.txt'),join(dest,'title.txt')).catch(error=>{if(error.code!=='ENOENT')throw error;});
 }
 await page.exposeFunction('readWorkflow',async(name,params)=>{
   if(name==='playback')return playback(root,params.id);
   if(name==='detail')return detail(root,params.id);
   if(name==='preview-context')return sync.workflow.run(sync.createInput({paramValues:params}),{runtimeInfo,entries:{caller:{entryId:'main'}}});
   if(name!=='catalog')throw new Error('Unexpected workflow '+name);
   const {items,...rest}=await catalog(root,{...params,posters:params.posters==='yes'});
   return {records:items,...rest};
 });
 await page.evaluateOnNewDocument(id=>{
   // An old Aa preference must not scale the native conversation anymore.
   localStorage.setItem('luma.director.scale','1.4');
   const now=Date.now(),day=86400000;
   const list=[
     {conversationId:'1',title:'请直接制作一支名为《蓝莓市集》的 12 秒横屏短片，电影感，深色画布，带原创配乐。',updatedAt:now},
     {conversationId:'2',title:'新品发布会宣传片',updatedAt:now-day,pinned:true},
     {conversationId:'3',title:'春日画展 · 片头',updatedAt:now-day,params:{look:'pulse'}},
     {conversationId:'4',title:'城市与声音',updatedAt:now-2*day,running:true},
     {conversationId:'5',title:'周末音乐节',updatedAt:now-11*day}
   ];
   const counters=window.counters={mounted:0,released:0,created:0,opened:0,failList:false,failSelect:false,failOpen:false};
   let state=list[0],listener;
   const output=new Map([['1',[id]]]);
   const params=()=>({...state.params});
   window.botFixture={
     reads:[],previewWrites:[],submissions:[],params,async call(name,params){
       if(name==='preview-context'){
         if(params.video!=='closed'&&this.holdParams){
           this.holdParams=false;
           await new Promise(resolve=>{this.releaseParams=()=>{delete this.releaseParams;resolve();};});
         }
         if(params.video!=='closed'&&this.failParams)throw new Error('offline');
         const receipt=await window.readWorkflow(name,params);
         this.previewWrites.push(receipt);
         return receipt;
       }
       if(name==='detail'&&this.holdDetail){
         this.holdDetail=false;
         await new Promise(resolve=>this.releaseDetail=resolve);
       }
       if(name==='playback'){
         this.reads.push(params.id);
         if(this.hold){
           this.hold=false;
           await new Promise(resolve=>this.release=resolve);
         }
       }
       const response=await window.readWorkflow(name,params);
       if(name==='playback')this.last=params.id;
       return response;
     },
     present(videoId){
       const key=state.conversationId;
       output.set(key,[...(output.get(key)||[]),videoId]);
       notify();
     },
     redraw(){notify();}
   };
   function snapshot(){
     return {...state,params:params(),messages:(output.get(state.conversationId)||[]).map((videoId,i)=>({
       role:'assistant',id:'turn-'+i,items:[{metadata:{kind:'entry-card'},content:{entryId:'main',params:{videoId}}}]
     }))};
   }
   const notify=()=>listener?.(snapshot());
   const bot={
     async list(){if(counters.failList)throw new Error('offline');return structuredClone(list);},
     async open({conversationId}){
       if(counters.failOpen)throw new Error('offline');
       counters.opened++;state=list.find(s=>s.conversationId===conversationId);
       return {
         get conversationId(){return state.conversationId;},snapshot,
         subscribe(callback){listener=callback;notify();return ()=>{listener=undefined;};},
         async mount(container,settings){
           if(settings.mode!=='conversation')throw new Error('Unsupported mode');
           counters.mounted++;
           const frame=document.createElement('iframe');
           frame.title='对话尺寸检测';frame.style.cssText='height:100%;width:100%;border:0;display:block';
           frame.srcdoc='<style>body{font:14px system-ui;color:#80848b;padding:12px}input{position:absolute;inset:auto 72px 16px 16px;padding:15px;border:1px solid #8886;background:transparent;border-radius:14px}button{position:absolute;right:16px;bottom:16px}</style>对话组件尺寸检查<form><input placeholder="草稿"><button type="submit">发送</button></form>';
           frame.addEventListener('load',()=>{
             const form=frame.contentDocument.querySelector('form');
             form.onsubmit=event=>{
               event.preventDefault();
               window.botFixture.submissions.push({conversationId:state.conversationId,text:form.elements[0].value,params:params()});
             };
           },{once:true});
           container.append(frame);
           return {dispose(){frame.remove();counters.released++;}};
         },
         async select(id){if(counters.failSelect)throw new Error('missing');state=list.find(s=>s.conversationId===id);notify();},
         async rename(name){state.title=name;notify();},
         async pin(value){state.pinned=value;notify();},
         async create(){state={conversationId:'new'+ ++counters.created,title:'',updatedAt:Date.now()};list.push(state);notify();},
         async setDraft(text){state.draft=text;notify();},
         dispose(){}
       };
     }
   };
   window.presentation={mode:'fullscreen',params:{}};
   window.steamHarnessKanban={getPresentation:()=>window.presentation,entries:{workflow:()=>({call:(name,params)=>window.botFixture.call(name,params)}),bot:()=>bot},
     methods:{register(def,fn){
       window.botFixture[def.name]=payload=>fn(payload||{},{signal:new AbortController().signal});
       return ()=>{delete window.botFixture[def.name];};
     }}};
 },film.id);
 const size=(width,height)=>page.setViewport({width,height,deviceScaleFactor:1});
 const current=()=>page.$eval('#sessionTitle',e=>e.textContent);
 const shot=async name=>{
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
   const metrics=await page.evaluate(()=>{
     const rect=id=>{const el=document.querySelector(id);const r=el.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round);};
     const overflowing=[...document.querySelectorAll('body,.topbar,#directorBar,#sessions,#sessionRows,#preview,#rail,#watch,#chatStage,.director-actions,#seriesNav,#referenceHead,.sessions-top,#chapters,#desk,#content,.toolbar')]
       .filter(n=>n.clientWidth>0&&n.scrollWidth>n.clientWidth+2).map(n=>[n.id||n.className,n.scrollWidth-n.clientWidth]);
     const chat=rect('#chatStage');
     const nativeChat=getComputedStyle(document.querySelector('#chat')).transform==='none'&&
       rect('#chat').every((value,i)=>value===chat[i]);
     return {width:innerWidth,bar:rect('#directorBar'),rail:rect('#rail'),screen:rect('#preview'),history:rect('#sessions'),chat,nativeChat,overflowing};
   });
   console.log(name,JSON.stringify(metrics));
   await page.screenshot({path:join(out,name+'.png')});
   assert.deepEqual(metrics.overflowing,[],name);
   if(metrics.chat[2]>0)assert.ok(metrics.nativeChat,name+': conversation renders at 100%');
   return metrics;
 };
 const preview=()=>page.evaluate(()=>window.botFixture.currentVideo());
 const previewParam=(expected,session)=>page.waitForFunction((value,owner)=>{
   const last=window.botFixture.previewWrites.at(-1);
   return document.querySelector('#chat').dataset.previewSync==='synced'&&last?.video===value&&(!owner||owner===last.session);
 },{},expected||'none',session);
 const submissionContext=async entry=>{
   const prepared=await director.prepareInput({prompt:entry.text},{runtimeInfo,conversation:{conversationId:entry.conversationId},paramValues:entry.params});
   assert.equal(prepared.prompt,entry.text);
   const context={entries:{kanban:()=>({}),workflow:()=>({})}};
   const tool=director.agent.createTools(context,prepared).find(tool=>tool.name==='get_current_video');
   return JSON.parse((await tool.execute('preview-check',{})).content[0].text);
 };
 const empty=async()=>{
   const current=await preview();
   assert.equal(current.videoId,'');
   assert.deepEqual(current.selectedIds,[]);
   assert.equal(current.playing,false);
   assert.equal(await page.$eval('#film',n=>n.hasAttribute('src')||n.hasAttribute('poster')),false);
   assert.equal(await page.$eval('#viewer',n=>n.hidden),true);
   assert.equal(await page.$eval('#sessionFilms',n=>n.hidden),true);
 };
 const navigate=async key=>{
   await page.click('.session-row[data-key="'+key+'"] .session-link');
   await page.waitForFunction(k=>document.querySelector('.session-row.current')?.dataset.key===k&&
     !document.querySelector('#sessionMenu').disabled,{},key);
 };
 const choose=async id=>page.click('.picker-film[data-film="'+id+'"]');
 const switchTo=async id=>page.click('.preview-tab[data-film="'+id+'"]');
 const present=id=>page.evaluate(value=>window.botFixture.present(value),id);
 await size(1512,793);
 await page.goto('https://board.invalid/index.html');
 await page.waitForSelector('.movie');
 await shot('desk');
 await page.click('#showNav');assert.equal(await page.$eval('#nav',el=>el.clientWidth),0);
 await page.click('#showNav');assert.ok(await page.$eval('#nav',el=>el.clientWidth)>120);
 await page.click('#make');
 await page.waitForSelector('#sessionMenu:not(:disabled)');
 await page.waitForSelector('#film[src]');
 let m=await shot('wide');
 await previewParam(film.id);
 assert.equal(await page.$('#chatSize'),null);
 assert.deepEqual(await page.evaluate(()=>window.botFixture.reads),[film.id]);
 assert.equal(await page.$eval('#seriesNav',n=>n.hidden),true);
 assert.equal(await page.$eval('#directorCompare',n=>n.disabled),true);
 assert.ok(m.bar[3]<=48&&m.chat[2]>760&&m.chat[3]>720&&m.history[2]>180);
 assert.equal(await current(),'蓝莓市集');
 assert.equal(await page.$$eval('.session-row',n=>n.length),5);
 assert.equal(await page.$$eval('.session-film',n=>n.length),1);
 assert.equal(await page.$eval('#title',el=>el.textContent),film.title);
 await page.click('.session-film');
 await page.waitForFunction(id=>document.querySelector('#title').textContent===id,{},film.title);
 await page.type('#sessionQuery','画展');
 assert.equal(await page.$$eval('.session-row',n=>n.length),1);
 await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.querySelector('#sessionTitle').textContent==='春日画展 · 片头');
 await page.keyboard.press('Escape');
 assert.equal(await page.$$eval('.session-row',n=>n.length),5);
 await empty();
 assert.equal(await page.$eval('#preview',n=>n.hidden),true);
 assert.deepEqual(await page.evaluate(()=>window.botFixture.reads),[film.id]);
 await page.click('#sessionMenu');await page.click('#popover button:first-child');
 assert.equal(await page.$eval('.session-row.current',r=>r.parentNode.querySelector('h3').textContent),'置顶');
 await page.click('#sessionMenu');await page.click('#popover button:nth-child(2)');
 await page.waitForSelector('#modal[open] input');
 await page.keyboard.type('三月画展');await page.click('#confirm');
 await page.waitForFunction(()=>document.querySelector('#sessionTitle').textContent==='三月画展');
 await page.evaluate(()=>window.counters.failSelect=true);
 await page.click('[data-key="1"] button');
 assert.equal(await current(),'三月画展');
 await page.evaluate(()=>{window.counters.failSelect=false;window.counters.failList=true;});
 await page.click('#reloadSessions');await page.waitForSelector('#sessionNotice:not([hidden])');
 assert.equal(await page.$$eval('.session-row',n=>n.length),5);
 await page.evaluate(()=>window.counters.failList=false);await page.click('#reloadSessions');
 await page.waitForSelector('#sessionNotice[hidden]');
 await navigate('1');
 assert.equal((await preview()).videoId,film.id);
 await page.evaluate(()=>{window.botFixture.hold=true;});
 await present(others[2].id);
 await page.waitForFunction(()=>!!window.botFixture.release);
 assert.equal((await preview()).videoId,others[2].id);
 await page.evaluate(()=>{window.botFixture.failParams=true;});
 await page.click('#newChat');
 await page.waitForFunction(()=>document.querySelector('#sessionTitle').textContent==='新对话');
 await empty();
 await page.waitForSelector('#chat[data-preview-sync="failed"]');
 assert.equal(await page.$eval('#previewSyncError',el=>el.hidden),true);
 assert.equal(await page.$eval('#chat',el=>el.inert),false);
 const emptyComposer=await (await page.$('#chat iframe')).contentFrame();
 await emptyComposer.type('input','你好');await emptyComposer.click('button');
 await page.waitForFunction(()=>window.botFixture.submissions.length===1);
 assert.deepEqual(await page.evaluate(()=>window.botFixture.submissions.pop()),{conversationId:'new1',text:'你好',params:{}});
 await emptyComposer.$eval('input',el=>{el.value='';});
 await page.evaluate(()=>{window.botFixture.failParams=false;});
 const blank=await shot('new-empty');
 assert.equal(blank.screen[2],0);
 assert.ok(blank.chat[2]>1200);
 await page.evaluate(()=>window.botFixture.release());
 await page.waitForFunction(id=>window.botFixture.last===id,{},others[2].id);
 await empty();
 await page.click('#previewToggle');
 await page.waitForSelector('#previewPicker[open]');
 const group=await page.$eval('#pickerScope',e=>[...e.options].find(o=>o.value.startsWith('collection-'))?.value);
 if(group){
   await page.select('#pickerScope',group);
   await page.click('#pickVisible');
   assert.ok(await page.$$eval('.picker-film[aria-pressed=true]',els=>els.length));
   await page.click('#pickNone');
   await page.select('#pickerScope','active');
 }
 await choose(others[0].id);
 await page.click('#cancelPicker');await empty();
 await page.click('#previewToggle');
 await choose(others[0].id);
 await choose(others[1].id);
 await page.select('#pickerScope','selected');
 await page.type('#pickerQuery','不存在的片名XYZ');
 assert.equal(await page.$$eval('.picker-film',n=>n.length),0);
 await page.$eval('#pickerQuery',n=>{n.value='';n.dispatchEvent(new Event('input'));});
 assert.equal(await page.$$eval('.picker-film',n=>n.length),2);
 await page.select('#pickerScope','active');
 await shot('multi-picker');
 await page.click('#applyPicker');
 await page.waitForSelector('#film[src]');
 const picked=others.slice(0,2).map(f=>f.id);
 await previewParam(picked[0],'new1');
 const composer=await (await page.$('#chat iframe')).contentFrame();
 const question='选中了哪个视频？';
 await composer.type('input',question);
 assert.deepEqual((await preview()).selectedIds,picked);
 assert.equal((await preview()).videoId,picked[0]);
 await page.evaluate(()=>{window.botFixture.holdParams=true;});
 await page.click('#nextPreview');
 assert.equal((await preview()).videoId,picked[1]);
 await page.waitForFunction(()=>!!window.botFixture.releaseParams);
 assert.equal(await page.$eval('#chat',el=>el.inert),false);
 await composer.click('button');
 await page.waitForFunction(()=>window.botFixture.submissions.length===1);
 await page.click('#previousPreview');assert.equal((await preview()).videoId,picked[0]);
 await page.evaluate(()=>window.botFixture.releaseParams());
 await previewParam(picked[0]);
 await page.evaluate(()=>{window.botFixture.failParams=true;});
 await switchTo(picked[1]);assert.equal((await preview()).videoId,picked[1]);
 await page.waitForSelector('#previewSyncError:not([hidden])');
 assert.equal(await page.$eval('#chat',el=>el.inert),false);
 await composer.click('button');
 await page.waitForFunction(()=>window.botFixture.submissions.length===2);
 await page.evaluate(()=>{window.botFixture.failParams=false;});
 await page.click('#retryPreviewSync');
 await previewParam(picked[1],'new1');
 await composer.click('button');
 await page.waitForFunction(()=>window.botFixture.submissions.length===3);
 const submitted=await page.evaluate(()=>window.botFixture.submissions.at(-1));
 assert.deepEqual(submitted,{conversationId:'new1',text:question,params:{}});
 assert.deepEqual(await submissionContext(submitted),{status:'selected',id:picked[1],title:others[1].title});
 await navigate('3');await empty();await previewParam('','3');
 assert.equal(await page.evaluate(()=>window.botFixture.params().look),'pulse');
 await navigate('new1');await previewParam(picked[1]);
 assert.deepEqual((await preview()).selectedIds,picked);
 assert.equal((await preview()).videoId,picked[1]);
 await page.click('#chooseFilms');
 await present(film.id);
 await page.click('#applyPicker');
 assert.deepEqual((await preview()).selectedIds,[film.id,...picked]);
 assert.equal((await preview()).videoId,film.id);
 await switchTo(picked[0]);
 await page.evaluate(()=>window.botFixture.redraw());
 assert.equal((await preview()).videoId,picked[0]);
 await page.waitForSelector('#bigPlay:not([hidden])');
 await shot('multi-preview');
 await page.click('#directorCompare');
 await page.waitForSelector('#abPlay:not(:disabled)');
 assert.equal(await page.$eval('#filmA',n=>n.value),picked[0]);
 assert.equal(await page.$eval('#filmB',n=>n.value),film.id);
 assert.equal(await page.$$eval('#filmA option',n=>n.length),3);
 await page.click('#back');
 await page.waitForSelector('#sessionMenu:not(:disabled)');
 assert.equal((await preview()).videoId,picked[0]);
 await page.click('#removePreview');
 assert.deepEqual((await preview()).selectedIds,[film.id,picked[1]]);
 await page.click('#clearPreviews');
 assert.equal((await preview()).videoId,'');
 await previewParam();
 await page.evaluate(()=>window.botFixture.redraw());
 assert.deepEqual((await preview()).selectedIds,[]);
 await page.click('.session-film');
 assert.deepEqual((await preview()).selectedIds,[film.id]);
 await page.click('#removePreview');
 await present(film.id);
 assert.deepEqual((await preview()).selectedIds,[film.id]);
 await page.click('#chooseFilms');await choose(picked[0]);await page.click('#applyPicker');
 assert.equal((await preview()).videoId,picked[0]);
 await page.click('#ideas');await page.click('[data-example=pulse]');
 assert.equal(await page.$$eval('.draft-label',els=>els.length),1);
 const grip=await page.$eval('#screenGrip',e=>{const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+88};});
 await page.mouse.move(grip.x,grip.y);await page.mouse.down();
 await page.mouse.move(grip.x-75,grip.y,{steps:8});await page.mouse.up();
 assert.ok((await page.$eval('#preview',e=>e.clientWidth))>m.screen[2]+70);
 await page.mouse.click(grip.x-75,grip.y,{count:2});
 assert.equal(await page.$eval('#preview',e=>e.clientWidth),m.screen[2]);
 await page.focus('#screenGrip');await page.keyboard.press('ArrowLeft');
 assert.ok((await page.$eval('#preview',el=>el.clientWidth))>m.screen[2]);
 await page.keyboard.press('Enter');
 await page.click('#focusChat');m=await shot('focus');assert.equal(m.chat[2],1512);
 await page.keyboard.press('Escape');await page.click('#historyToggle');
 assert.equal(await page.$eval('#sessions',e=>e.hidden),true);
 await page.click('#historyToggle');
 await page.click('#previewToggle');m=await shot('without-preview');assert.equal(m.screen[2],0);
 await page.click('#previewToggle');
 await page.evaluate(()=>document.documentElement.dataset.theme='dark');
 for(const [w,h] of [[1260,680],[1235,793],[1180,710],[1120,640],[1119,640],[980,590],[768,1024],[720,620],[390,844],[360,600],[320,490]]){
   await size(w,h);
   m=await shot('chat-'+w);
   assert.ok(m.chat[2]>=Math.min(w,545));
   if(w>=1120){
     assert.equal(m.history[2],m.chat[0]);
     assert.equal(m.screen[0],m.chat[0]+m.chat[2]);
     assert.ok(m.history[2]>190&&m.screen[2]>=330);
     if(w===1235)assert.ok(m.chat[2]>=680);
   } else {
     await page.click('#historyToggle');
     m=await shot('sessions-'+w);
     assert.ok(m.history[2]>=Math.min(w*.8,285)&&m.history[0]>=0);
     await page.click('#hideSessions');
   }
   if(w<980){
     await page.click('#previewToggle');m=await shot('preview-'+w);
     if(w===390||w===320){
       await page.click('#chooseFilms');
       await shot('multi-picker-'+w);
       assert.ok(await page.$eval('#previewPicker',e=>e.scrollWidth<=e.clientWidth+1));
       await page.click('#cancelPicker');
     }
     assert.ok(m.screen[2]>280&&m.screen[0]>=0);
     await page.click('#hidePreview');
   }
 }
 await page.click('#directorBack');
 await page.waitForSelector('#desk:not([hidden])');
 await shot('phone-desk');
 await page.click('#compactSearch');await page.type('#query','Studio');await page.click('#finishSearch');
 await shot('phone-search');
 await page.click('#make');await page.waitForSelector('#directorBar:not([hidden])');
 const stats=await page.evaluate(()=>window.counters);
 assert.equal(stats.mounted,1);assert.equal(stats.created,1);
 await page.evaluate(()=>{window.presentation={mode:'card',params:{}};window.dispatchEvent(new Event('steamharness:kanban-presentation-change'));});
 await size(360,200);await page.waitForSelector('body.card #player');m=await shot('card');
 assert.equal(m.bar[3],0);assert.equal(m.history[2],0);
 assert.equal(await page.evaluate(()=>window.counters.released),1);
 await page.evaluate(()=>{window.counters.failOpen=true;window.presentation={mode:'fullscreen',params:{}};window.dispatchEvent(new Event('steamharness:kanban-presentation-change'));});
 await size(1340,768);
 await page.waitForSelector('#directorBar:not([hidden])');
 await page.waitForSelector('#reconnect:not([hidden])');
 await page.evaluate(()=>window.counters.failOpen=false);await page.click('#reconnect');
 await page.waitForSelector('#sessionMenu:not(:disabled)');
 assert.equal(await current(),'新对话');
 assert.equal(await page.$$eval('.draft-label',els=>els.length),1);
 await page.click('#ideas');await page.click('[data-example=cinema]');
 await page.waitForFunction(()=>window.counters.created===2);
 assert.equal(await page.$$eval('.draft-label',els=>els.length),2);
 await empty();
 await page.click('#closeChat');
 await page.waitForSelector('#desk:not([hidden])');
 await page.click('#multiselect');
 await page.click('#list article:nth-child(1) .movie-cover');await page.click('#list article:nth-child(2) .movie-cover');
 const selected=await page.$$eval('#list .movie.selected',nodes=>nodes.map(n=>n.dataset.id));
 assert.equal(selected.length,2);
 await page.click('#make');
 await page.waitForSelector('#sessionMenu:not(:disabled)');
 assert.equal(await page.evaluate(()=>window.counters.mounted),2);
 assert.deepEqual((await preview()).selectedIds,selected);
 await page.click('#newChat');
 await page.waitForFunction(()=>window.counters.created===3);
 await empty();
 await page.click('#directorBack');await page.click('#make');
 await page.waitForSelector('#sessionMenu:not(:disabled)');
 await empty();
 // A completed selectVideo from the previous session may not bleed into another one.
 await page.evaluate(id=>{
   window.botFixture.holdDetail=true;
   window.delayedChoice=window.botFixture.selectVideo({videoId:id}).then(()=>false,()=>true);
 },film.id);
 await page.waitForFunction(()=>!!window.botFixture.releaseDetail);
 await navigate('3');
 assert.equal(await page.evaluate(()=>{window.botFixture.releaseDetail();return window.delayedChoice;}),true);
 await empty();
 await page.evaluate(id=>window.botFixture.selectVideo({videoId:id}),film.id);
 assert.deepEqual((await preview()).selectedIds,[film.id]);
 await navigate('1');
 await page.click('#directorBack');
 // A remix started from a gallery menu must not preload the previously open
 // conversation's films while the native client prepares a fresh draft.
 const previousReads=await page.evaluate(()=>window.botFixture.reads.length);
 await page.click('.movie[data-id="'+others[0].id+'"] .edit-more');
 await page.evaluate(()=>{
   const option=[...document.querySelectorAll('#popover button')].find(b=>/导演草稿|让导演再做/.test(b.textContent));
   option.click();
 });
 await page.waitForFunction(()=>window.counters.created===4&&!document.querySelector('#sessionMenu').disabled);
 await page.waitForSelector('#film[src]');
 assert.deepEqual((await preview()).selectedIds,[others[0].id]);
 assert.deepEqual(await page.evaluate(n=>window.botFixture.reads.slice(n),previousReads),[others[0].id]);
 await navigate('new3');await empty();
 await page.evaluate(()=>{window.presentation={mode:'card',params:{}};window.dispatchEvent(new Event('steamharness:kanban-presentation-change'));});
 await page.waitForSelector('body.card');
 assert.equal(await page.$eval('#film',n=>n.hasAttribute('src')),false);
 assert.deepEqual(faults,[]);
 console.log('Director checks passed');
} catch(e) {
 for(const page of await browser.pages())if(page.url().startsWith('https://board.invalid/'))await page.screenshot({path:join(out,'failure.png')});
 console.error(faults);throw e;
} finally {await browser.close();await rm(testRoot,{recursive:true,force:true});}
