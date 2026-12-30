// Headless component test for this project's own files. Only two read-only
// workflow calls are exposed. No accounts, chat sessions or writing tools.
import puppeteer from 'puppeteer-core';
import {readFile,mkdir} from 'node:fs/promises';
import {join,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {strict as assert} from 'node:assert';
import {edition} from './series.mjs';
import {root,proofs} from './composer.mjs';
import {videoEnvironment} from '../../../studio/programs.mjs';
import {catalog,playback} from '../../../studio/library.mjs';
const portrait=process.argv.includes('--portrait');
const narrated=process.argv.includes('--narrated');
const [cli,override]=process.argv.slice(2).filter(v=>v!=='--portrait'&&v!=='--narrated');
const {films,kit,collectionName}=edition(portrait,narrated);
const ui=join(root,'dist/steamharness/build/main');
const out=join(proofs,(narrated?'narrated-':'')+(portrait?'portrait-acceptance':'acceptance'));
await mkdir(out,{recursive:true});
async function readWorkflow(name,params){
  if(!['catalog','playback'].includes(name))throw new Error('Unexpected operation '+name);
  if(cli) {
    const args=Object.entries(params).flatMap(([name,value])=>['--'+name,String(value)]);
    const {stdout}=await promisify(execFile)(process.execPath,[cli,'json','.', '--entry','films','--entrypoint',name,...args],
      {cwd:root,env:{...videoEnvironment(),STEAMHARNESS_STUDIO_RUNTIME:'1'},maxBuffer:54*1024*1024});
    const report=JSON.parse(stdout);
    const c=report.result?.data?.output?.items?.[0]?.content;
    assert.equal(report.status,'success');assert.equal(c.errCode,0);return c;
  }
  if(name==='playback')return playback(root,params.id);
  const {items,...rest}=await catalog(root,{...params,posters:params.posters==='yes'});
  return {records:items,...rest};
}
const browser=await puppeteer.launch({executablePath:videoEnvironment().HYPERFRAMES_BROWSER_PATH,headless:true,env:videoEnvironment(),
  args:['--mute-audio','--disable-background-networking']});
const errors=[];
try{
  const page=await browser.newPage();
  function collect(page){
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,160));});
  }
  collect(page);
  const width=1440,height=950;
  const capture=async(page,name)=>{
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:join(out,name+'.jpg'),quality:91,type:'jpeg'});
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
    assert.ok(overflow<=1,name+' overflow '+overflow);
  };
  await page.setViewport({width,height});
  await page.setRequestInterception(true);
  page.on('request',async request=>{
    const u=new URL(request.url());
    if(['blob:','data:'].includes(u.protocol))return request.continue();
    if(u.pathname==='/favicon.ico')return request.respond({status:204});
    if(u.hostname!=='board.invalid'||!/^\/(?:covers\/)?[a-z-]+\.(?:html|js|css|webp|svg)$/.test(u.pathname))return request.abort();
    const type={'.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.svg':'image/svg+xml'}[extname(u.pathname)];
    await request.respond({contentType:type,body:await readFile(join(ui,u.pathname))});
  });
  await page.exposeFunction('readOnlyWorkflow',readWorkflow);
  await page.evaluateOnNewDocument(()=>{
    window.presentation={mode:'full',params:{}};
    window.steamHarnessKanban={getPresentation:()=>window.presentation,
      entries:{workflow:id=>{if(id!=='films')throw new Error('Wrong entry');return {call:window.readOnlyWorkflow};}}};
  });
  await page.goto('https://board.invalid/index.html');
  await page.waitForSelector('.movie',{timeout:12000});
  while (await page.$eval("#showMore",button=>!button.hidden)) await page.click("#showMore");
  const ids=films.concat(edition(!portrait,narrated).films).map(f=>f.id);
  await page.waitForFunction(ids=>ids.every(id=>document.querySelector('.movie[data-id="'+id+'"]')),{},ids);
  assert.equal(await page.$$eval('.movie', (nodes,ids)=>nodes.filter(n=>ids.includes(n.dataset.id)&&n.textContent.includes('功能宣传片')).length,ids),18);
  await capture(page,'gallery');
  await page.click('.album[aria-label="打开合集「'+collectionName+'」"]');
  await page.waitForSelector('.run-series');
  await capture(page,'collection');
  const coverRatio=await page.$eval('.movie-cover',e=>e.clientWidth/e.clientHeight);
  assert.ok(Math.abs(coverRatio-(portrait?9/16:16/9))<.02);
  assert.deepEqual(await page.$$eval('.movie',items=>items.map(v=>v.dataset.id)),films.map(v=>v.id));
  await page.click('.run-series');
  await page.waitForFunction(()=>!document.querySelector('#film').paused && document.querySelector('#film').currentTime>.15);
  assert.equal(await page.$$eval('#chapters button',b=>b.length),9);
  assert.equal(await page.$eval('#version',b=>b.hidden),true);
  await page.setViewport({width:1240,height:690});
  await page.click('#chapters button:nth-child(6)');
  assert.ok(await page.evaluate(()=>document.querySelector('#player').getBoundingClientRect().top>=document.querySelector('#watch').getBoundingClientRect().top));
  await page.waitForFunction(()=>document.querySelector('#film').currentTime>=15&&!document.querySelector('#film').seeking);
  await page.evaluate(()=>document.querySelector('#film').pause());
  assert.equal(await page.$eval('#chapters [aria-current=true] strong',n=>n.textContent),'入口互调');
  await page.evaluate(()=>{const v=document.querySelector('#film');v.currentTime=29.7;return v.play();});
  await page.waitForFunction(()=>document.querySelector('#title').textContent.startsWith('01 ')&&!document.querySelector('#film').paused);
  await page.setViewport({width,height});
  await page.click('.series-play');
  await page.select('.series-select',films[5].id);
  await page.waitForFunction(()=>document.querySelector('#title').textContent.startsWith('05 ')&&!document.querySelector('#film').paused);
  await page.click('#chapters button:nth-child(3)');
  await page.waitForFunction(()=>document.querySelector('#film').currentTime>=13.5);
  await page.evaluate(()=>document.querySelector('#film').pause());
  await capture(page,'watch');
  const now=await page.$eval('#film',v=>v.currentTime);
  const dimensions=portrait?[720,1280]:[1280,720];
  for(const expected of [dimensions[1],dimensions[0]]){
    await page.click('.series-switch');
    await page.waitForFunction((w,t)=>{const v=document.querySelector('#film');
      return v.readyState>=2&&v.videoWidth===w&&Math.abs(v.currentTime-t)<.08&&v.paused&&!v.seeking;
    },{},expected,now);
    assert.equal(await page.$$eval('#seriesNav select option',n=>n.length),9);
  }
  await page.click('#versus');
  await page.waitForSelector('#abPlay:not(:disabled)');
  assert.equal(await page.$eval('#filmB',n=>n.value),edition(!portrait,narrated).films[5].id);
  await page.click('#abPlay');
  await page.waitForFunction(()=>document.querySelector('#a').currentTime>1.7&&!document.querySelector('#b').paused);
  await page.click('#abPlay');
  await capture(page,'paired');
  await page.select('#filmA',films[0].id);
  await page.waitForSelector('#abPlay:not(:disabled)');
  await page.waitForSelector('#compareChapters select');
  assert.equal(await page.$$eval('#compareChapters option',n=>n.length),9);
  await page.select('#compareChapters select','3');
  await page.waitForFunction(()=>!document.querySelector('#a').seeking&&document.querySelector('#a').currentTime>=8.9);
  await page.click('#abPlay');
  await page.waitForFunction(()=>!document.querySelector('#a').paused&&!document.querySelector('#b').paused);
  await page.waitForFunction(()=>document.querySelector('#a').currentTime>=10.28);
  await page.click('#abPlay');
  await capture(page,'comparison');
  await page.click('#back');
  await page.setViewport({width:390,height:844});
  await capture(page,'mobile');
  await page.click('.movie .movie-cover');
  await page.waitForSelector('#bigPlay:not([hidden])');
  await page.click('#chapters button:nth-child(9)');
  await page.waitForFunction(()=>document.querySelector('#film').currentTime>=24);
  await page.evaluate(()=>document.querySelector('#film').pause());
  assert.equal(await page.$eval('#watch',v=>v.scrollTop),0);
  await page.evaluate(id=>{window.presentation={mode:'card',params:{videoId:id}};window.dispatchEvent(new Event('steamharness:kanban-presentation-change'));},films[4].id);
  await page.waitForSelector('body.card #bigPlay:not([hidden])');
  await page.click('#bigPlay');
  await page.waitForFunction(()=>document.querySelector('#film').currentTime>.25&&!document.querySelector('#film').paused);
  assert.ok((await page.$eval('#film',v=>v.getAttribute('aria-label'))).startsWith('04 '));
  console.log('看板通过 · 集合排序、连播、选集、分镜定位、双片对比、卡片播放',cli?'Dev CLI':'本地读取');
  const offline=await browser.newPage();collect(offline);
  await offline.setViewport({width,height});
  await offline.goto(pathToFileURL(join(root,'videos/exports',override||kit,'index.html')).href);
  await offline.waitForSelector('#playlist>.row');
  assert.equal(await offline.$$eval('#playlist>.row',n=>n.length),9);
  await offline.waitForFunction(()=>document.querySelector('#movie').readyState>=1&&[...document.images].every(img=>img.complete&&img.naturalWidth));
  await capture(offline,'offline');
  for(const {brief} of films){
    await offline.click('#playlist>.row:nth-child('+(brief.part+1)+')');
    await offline.waitForFunction((t,w)=>{const v=document.querySelector('#movie');return v.videoWidth===w&&Math.abs(v.duration-t)<.08&&!v.paused&&v.currentTime>.03;},{},brief.seconds,brief.width);
    assert.equal(await offline.$eval('#title',n=>n.textContent),brief.originalTitle);
  }
  await offline.click('#playlist>.row:first-child');
  await offline.waitForFunction(()=>document.querySelector('#movie').currentTime>=1.45);
  await offline.setViewport({width:390,height:844});
  await offline.evaluate(()=>{document.querySelector('#movie').pause();window.scrollTo(0,0);});
  await capture(offline,'offline-mobile');
  console.log('离线播放器通过 · 全部 9 支原片');
  assert.deepEqual(errors,[]);
}finally{
  if(errors.length)console.error(errors);
  await browser.close();
}
