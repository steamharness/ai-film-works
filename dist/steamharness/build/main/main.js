import { $,label } from './icons.js';
import { validId,pairedFormat } from './model.js';
import { el,button,action,hint,notify,menu,hideMenu,openDialog } from './components.js';
import { forms } from './forms.js';
import { createGallery } from './gallery.js';
import { watchView } from './watch.js';
import { compareView } from './comparison.js';

const api=window.steamHarnessKanban;
const workflow=api?.entries.workflow('films');
const state={
  items:[], collections:[], comparisonScope:null, revision:'', undoLabel:'', selection:new Set(), multi:false,
  view:'active', layout:'grid', sort:'recent', query:'', filters:{},tags:[],card:false,page:'desk'
};
let currentRead=0,writing=false,rendering=false,activeRun,ready=false,unregister=[],held='',returnTo='',lastSignature='',heldScope=null;
const read=async id=>{
  if(!validId(id))throw new Error('作品编号无效。');
  const payload=await workflow.call('playback',{id});
  if(payload?.info?.id!==id)throw new Error('播放回执不匹配。');
  return payload;
};
const edit=forms({state,commit,renderVersion,exported});
const deck=watchView({state,api,read,edit,commit,compare,watch,movieMenu,completed});
const pair=compareView({state,read,edit:edit.metadata,watch});
const library=createGallery({state,watch,compare,forms:edit,commit,movieMenu});
function page(name) {
  library.toggleNav(false);library.searching(false);
  hideMenu();
  if(state.page==='compare' && name!=='compare'){
    pair.close();
    state.comparisonScope=null;
  }
  if(state.page==='watch' && name!=='watch')deck.close();
  state.page=name;document.body.dataset.page=name;
  for(const key of ['desk','watch','compare']) $(key).hidden=name!==key;
  $('searchBox').hidden=name!=='desk';$('back').hidden=name==='desk';$('breadcrumb').hidden=name==='desk';
  $('versus').hidden=name==='compare';$('undo').hidden=name!=='desk';
  label($('back'),'返回作品库');
  if(name!=='desk')$('breadcrumb').textContent=name==='compare'?'对比台':'作品预览';
}
function home(reset=false) {
  page('desk');
  if(reset)library.go('active');
  if(state.items.length===0)void refresh();
}
function watch(id,options) {
  if(!validId(id))return;
  if(deck.directing()&&!state.card){deck.addPreview(id);return;}
  page('watch');deck.open(id,options);
}
function create(film) {
  if (!api||state.card) return;
  const fromDesk=state.page==='desk';
  const references=film?[film.id]:fromDesk?library.selected().map(f=>f.id):
    state.page==='watch'&&deck.selected()?[deck.selected()]:[];
  if(fromDesk&&references.length){library.resetSelection();library.selectionUi();}
  page('watch');
  void deck.create(film?deck.remixText(film):'',{references});
}
function back(){
  if(state.page==='compare'&&state.comparisonScope){
    page('watch');
    void deck.create();
  }else home();
}
function compare(ids=[],resumeScope=null) {
  if(state.card)return;
  if(deck.directing()||resumeScope){
    const scope=resumeScope||deck.previewIds();
    // The user explicitly chose the source and its rendered version.
    if(!resumeScope&&ids.length===2)for(const id of ids){
      if(!scope.includes(id)&&state.items.some(f=>f.id===id))scope.push(id);
    }
    if(scope.length<2){notify('请先在当前对话选择两部视频。');return;}
    const first=scope.includes(ids[0])?ids[0]:scope[0];
    const second=ids[1]!==first&&scope.includes(ids[1])?ids[1]:scope.find(id=>id!==first);
    state.comparisonScope=scope;
    page('compare');$('compare').scrollTop=0;
    label($('back'),'返回 AI 导演');
    void pair.open([first,second]);
    return;
  }
  state.comparisonScope=null;
  if(ids.length>2){notify('请选择两部作品进行对比。');return;}
  let first=state.items.find(f=>f.id===ids[0]) || library.visible()[0] || state.items[0];
  if(!first || state.items.length<2){notify('至少需要两部作品才能开始对比。');return;}
  let second=state.items.find(f=>f.id===ids[1]) || state.items.find(f=>f.id===first.parentId)
    || state.items.find(f=>!f.archived && f.parentId===first.id)
    || pairedFormat(state.items,first)
    || library.visible().find(f=>f.id!==first.id && f.format===first.format && f.style!==first.style)
    || library.visible().find(f=>f.id!==first.id) || state.items.find(f=>f.id!==first.id);
  if(ids.length<2 && first.parentId===second.id)[first,second]=[second,first];
  page('compare');$('compare').scrollTop=0;
  void pair.open([first.id,second.id]);
}
function movieMenu(from,item) {
  const one=[item];
  const apply=action=>commit({action,ids:[item.id]}).catch(e=>notify(e.message));
  menu(from,[
    state.page!=='watch'&&['打开预览','play',()=>watch(item.id)],
    (!deck.directing()||deck.previewIds().length>1)&&['与其他作品对比','compare',()=>compare([item.id])],
    ['编辑作品资料','edit',()=>edit.metadata(item)],
    ['重命名','edit',()=>edit.rename(one)],
    [item.favorite?'取消收藏':'收藏作品','heart',()=>apply(item.favorite?'unfavorite':'favorite')],
    ['加入合集','folderPlus',()=>edit.assign(one)],
    item.collectionIds.length>0&&['移出合集','removeFolder',()=>edit.assign(one,true,item.collectionIds.includes(state.view)?state.view:undefined)],
    '-',
    item.style!=='showcase'&&['调整分镜并生成','cut',()=>edit.version(item)],
    [item.style==='showcase'?'将文案填入导演草稿':'让导演再做一版','bot',()=>create(item)],
    ['导出原片','export',()=>edit.transfer(one)],
    [item.archived?'恢复到作品库':'移入归档',item.archived?'undo':'archive',()=>edit.archive(one,item.archived)]
  ]);
}
function errorStrip(message=''){
  $('syncError').hidden=!message;
  $('syncText').textContent=message;
}
async function refresh() {
  if(!workflow||state.card)return false;
  const token=++currentRead;
  $('refresh').classList.add('busy');$('list').setAttribute('aria-busy','true');
  const next=[];
  try {
    let source;
    // One consistent revision across pages; never submit a batch built from mixed revisions.
    for(;;) {
      const data=await workflow.call('catalog',{filter:'all',posters:'yes',offset:next.length,limit:24});
      if(token!==currentRead||state.card)return false;
      if(!Array.isArray(data?.records) || !Number.isInteger(data.total) || !data.revision ||
        (source && (source.revision!==data.revision || source.total!==data.total)))throw new Error('目录正在更新');
      source=data;
      next.push(...data.records);
      if(next.length>=data.total)break;
      if(!data.records.length)throw new Error('目录不完整');
    }
    if(next.some(f=>!validId(f.id)) || new Set(next.map(f=>f.id)).size!==next.length)throw new Error('编号重复');
    if (state.revision && source.revision!==state.revision) library.resetSelection();
    state.items=next;state.collections=source.collections||[];
    state.revision=source.revision;state.undoLabel=source.undoLabel||'';
    $('undo').disabled=!state.undoLabel;
    label($('undo'),state.undoLabel?'撤销「'+state.undoLabel+'」':'暂时没有可以撤销的整理');
    errorStrip(source.damaged?'有 '+source.damaged+' 部作品缺少完整资料，请检查项目内的 videos 目录。':'');
    library.render();
    if(state.page==='watch')deck.refresh();
    if(state.page==='compare')pair.replaceRecords();
    return true;
  } catch {
    if(token!==currentRead)return false;
    errorStrip('无法取得完整作品库。请检查 AI 制片线与项目目录，再刷新。');
    return false;
  } finally{
    if(token===currentRead){
      $('refresh').classList.remove('busy');$('list').setAttribute('aria-busy','false');
    }
  }
}

async function commit(command,revision=state.revision) {
  if(!api || state.card || !revision)throw new Error('请先加载本地作品库。');
  if(writing)throw new Error('正在保存上一次整理。');
  if(revision!==state.revision)throw new Error('作品库已变化，请关闭后重新选择。');
  writing=true;
  $('refresh').disabled=true;
  $('desk').classList.add('saving');
  try {
    const result=await workflow.call('organize',{command:JSON.stringify({...command,revision})});
    if(!result?.revision || !result?.message)throw new Error('未取得操作回执。');
    if(command.action==='export')return result;
    library.resetSelection();
    const updated=await refresh();
    if(!updated) {
      notify('已保存，请刷新查看结果。');
      return result;
    }
    notify(result.message,result.undoLabel && state.revision===result.revision ? {
      label:'撤销',run:()=>undo(result.revision)
    }:undefined);
    return result;
  } catch (error) {
    const before=state.revision;
    await refresh();
    const details=error?.message || '';
    if(state.revision!==before)throw new Error('作品资料已更新，请核对当前结果。');
    if(/同名|无效|最多|标签|文件夹|请选择|正在保存|检查原片/.test(details))throw new Error(details);
    throw new Error('未能确认整理结果。请检查原片或点 Studio 工具栏的「刷新项目」后再试。');
  } finally {
    $('refresh').disabled=false;
    $('desk').classList.remove('saving');writing=false;
  }
}
function undo(revision=state.revision) {
  if(!state.undoLabel||writing)return;
  void commit({action:'undo'},revision).catch(e=>notify(e.message));
}
function exported(result) {
  const code=el('code','export-path',result.path);
  openDialog('导出完成',[el('p','',result.message),hint('文件夹位于当前项目内。可选中下面的路径复制。'),code],'完成');
}
async function completed(id,session){
  if(!validId(id)||state.card)return;
  // Refresh only the catalog. The currently bound conversation alone controls
  // which film is displayed, even when a previous refresh finishes late.
  const ok=await refresh();
  if(!ok||state.card||deck.session()!==session||!deck.previewIds().includes(id))return;
  notify('对话视频已加入预览');
}

function taskStatus(text,actions=[]) {
  const bar=$('renderTask');
  bar.hidden=!text;
  if(!text) {bar.replaceChildren();return;}
  bar.replaceChildren(el('span','',text),...actions);
}
async function renderVersion(film,values) {
  if(rendering)throw new Error('上一版还在制作中。');
  if(!workflow||state.card)throw new Error('请在完整看板中操作。');
  rendering=true;
  const id=crypto.randomUUID().replaceAll('-','');
  try {
    activeRun=await workflow.start('render',{...values,job:id,parentId:film.id},{title:values.opening+' · 新版本',requestId:'film-'+id});
  } catch {
    rendering=false;throw new Error('没有收到任务回执。请先在 AI 制片线核对运行记录，避免重复创建。');
  }
  const run=activeRun;
  const cancel=button('停止',null,async b=>{
    b.disabled=true;
    try {await run.stop();}catch{notify('请在 AI 制片线确认运行状态。');}
  },'text-button');
  taskStatus('正在制作《'+values.opening+'》',[cancel]);
  const close=action('关闭', 'close',()=>taskStatus(''));
  void run.wait().then(async end=>{
    if(end.status==='success'){
      await refresh();
      taskStatus('新版本已保存',[
        button('与原片对比','compare',()=>{taskStatus('');compare([film.id,id]);},'text-button'),
        button('播放',null,()=>{taskStatus('');watch(id);},'text-button'),close]);
    } else taskStatus(end.status==='aborted'?'已停止制片':end.status==='waiting_for_input'?'请前往 AI 制片线确认':'制作未完成，请查看 AI 制片线的运行记录。',[close]);
  }).catch(()=>taskStatus('已中断等待，请在 AI 制片线查看本次运行。',[close]))
    .finally(()=>{run.dispose();activeRun=undefined;rendering=false;});
}

function register() {
  for(const off of unregister.splice(0))off();
  if(state.card || !api?.methods)return;
  unregister.push(api.methods.register({name:'currentVideo',description:'读取当前预览、选中作品或对比台的编号。',readOnly:true,
    inputSchema:{type:'object',properties:{},additionalProperties:false}},(_,ctx)=>{
      ctx.signal.throwIfAborted();
      const id=deck.selected();
      return {page:state.page,videoId:id,title:state.items.find(f=>f.id===id)?.title||'',playing:!!id&&!$('film').paused,
        selectedIds:state.page==='compare'?pair.selected():deck.directing()?deck.previewIds():library.selected().map(f=>f.id),
        ...(deck.directing()&&{directorSync:deck.previewStatus()})};
    }));
  unregister.push(api.methods.register({name:'selectVideo',description:'在此看板打开一部本地作品，不自动播放。',
    inputSchema:{type:'object',properties:{videoId:{type:'string',pattern:'^[a-f0-9]{32}$'}},required:['videoId'],additionalProperties:false}},
    async(input,ctx)=>{
      if(!validId(input.videoId)||Object.keys(input).length!==1||state.card)throw new Error('作品编号无效。');
      ctx.signal.throwIfAborted();
      const session=deck.session();
      if(deck.directing()&&!session)throw new Error('对话正在切换，请稍后再试。');
      const item=await workflow.call('detail',{id:input.videoId});
      if(!state.items.some(f=>f.id===input.videoId))await refresh();
      ctx.signal.throwIfAborted();
      if(session!==deck.session())throw new Error('当前对话已切换。');
      if(item?.id!==input.videoId||state.card||(deck.directing()&&!state.items.some(f=>f.id===input.videoId)))throw new Error('无法打开指定作品。');
      watch(item.id);return {videoId:item.id,title:item.title};
    }));
}
async function present(){
  const {mode,params}=api.getPresentation();
  const id=validId(params?.videoId)?params.videoId:'';
  const card=mode==='card', prevCard=state.card,first=!ready;
  const signature=JSON.stringify([card,id]);
  if(!first && lastSignature===signature)return;
  ready=true;lastSignature=signature;
  if(card&&!prevCard){
    returnTo=document.body.classList.contains('composing')?'director':state.page;
    heldScope=state.comparisonScope;
    held=deck.selected() || (state.page==='desk'?library.selected()[0]?.id:'') || '';
  }
  state.card=card;
  document.body.classList.toggle('card',card);
  if(first||prevCard!==card)register();
  if(card){
    currentRead++;
    $('modal').close();deck.dispose();page('watch');
    deck.open(id||held||'');
    return;
  }
  if(id)watch(id);
  else if(prevCard) {
    if(returnTo==='director'){
      page('watch');deck.open('');void deck.create();
    }else if(returnTo==='watch'&&held)watch(held);
    else if(returnTo==='compare'&&pair.selected().length===2)compare(pair.selected(),heldScope);
    else home();
  }
  if(first||prevCard)await refresh();
}

$('versus').onclick=()=>compare(state.page==='watch'&&deck.selected()?[deck.selected()]:library.selected().map(v=>v.id));
$('home').onclick=()=>home(true);$('back').onclick=back;
$('make').onclick=()=>document.body.classList.contains('composing')?home():create();
$('syncRetry').onclick=$('refresh').onclick=()=>refresh();
$('undo').onclick=()=>undo();
document.addEventListener('keydown',event=>{
  if(state.card || $('modal').open || $('prompts').open || $('previewPicker').open || event.defaultPrevented || event.isComposing)return;
  const editing=event.target.closest('input,textarea,select,[contenteditable=true]');
  if(event.key==='Escape') {
    if(editing){event.target.blur();return;}
    if(document.body.classList.contains('nav-open'))library.toggleNav(false);
    else if(state.page!=='desk')back();
    else if(state.multi){library.resetSelection();library.selectionUi();}
    else if(!$('filterPanel').hidden)$('filters').click();
    return;
  }
  if(editing)return;
  const modifier=event.metaKey||event.ctrlKey;
  if(state.page==='desk'){
    if(event.key==='/'){event.preventDefault();library.searching(true);$('query').focus();}
    if(modifier&&event.key.toLowerCase()==='a'){event.preventDefault();library.all();}
    if(modifier&&!event.shiftKey&&event.key.toLowerCase()==='z'){event.preventDefault();undo();}
  }
  if(state.page==='compare'&&!event.target.closest('button')){
    if(event.key===' '){event.preventDefault();void pair.toggle();}
    if(['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();pair.step(event.key==='ArrowLeft'?-1:1);}
  }
});
if(!api) {
  errorStrip('本页需要本地 SteamHarness Studio 的项目连接。请在工作台打开 AI 作品库。');
  $('list').setAttribute('aria-busy','false');$('syncRetry').hidden=true;
  for(const control of document.querySelectorAll('button,input,select'))control.disabled=true;
} else {
  let reloadTimer;
  addEventListener('steamharness:kanban-presentation-change',()=>void present());
  addEventListener('steamharness:kanban-configuration-change',()=>{register();void refresh();});
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden && !state.card && !$('modal').open && !writing){
      clearTimeout(reloadTimer);reloadTimer=setTimeout(refresh,300);
    }
  });
  window.addEventListener('pagehide',()=>{
    currentRead++;clearTimeout(reloadTimer);activeRun?.dispose();
    for(const off of unregister)off();
    deck.dispose();
  },{once:true});
  void present();
}
