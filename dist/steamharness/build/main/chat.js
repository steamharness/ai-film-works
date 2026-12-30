import { $,label } from './icons.js';
import { el,action,button,menu,openDialog,field,textbox,issue,glyph } from './components.js';
import { duration,formats } from './model.js';
import { groupedSessions,sessionCopy,videoCards } from './session-model.js';

const starters = {
  cinema:'帮我做一部 12 秒横屏海岸旅行短片，以傍晚出海为主题。深色电影感，字幕简短诗意，配上音乐。',
  fluid:'为一款叫「微光」的耳机制作 9 秒浅色产品短片。文案轻快，最后邀请大家来试听。',
  pulse:'做一条 6 秒竖屏音乐节预告，片名「周末开场」，深色强节奏，给出一句有力的收尾。'
};

export function createDirector(api,{notify,completed,lookup,previews,layout,exit}) {
  const rows=$('sessionRows'),query=$('sessionQuery');
  const outputs=new Map(),drafts=new Set();
  let cardSignature='',switching=false;
  let client,view,unsubscribe,controller,selection='',pending,revision=0;
  let previewJob,previewAck,previewOwner='',previewError='',renewTimer;
  const viewId=crypto.randomUUID();
  let sessions=[],current,connected=false,changing=false,error='',initialized=false;

  function connection(text='',retry=false) {
    $('connection').hidden=!text;
    $('connectionText').textContent=text;
    $('reconnect').hidden=!retry;
  }
  function controls(){
    for(const id of ['newChat','ideas','sessionMenu'])$(id).disabled=!connected||changing;
    $('reloadSessions').disabled=!connected||changing;
    rows.setAttribute('aria-busy',String(changing));
    rows.inert=changing||!connected;
    $('sessionOutput').inert=changing||!connected;
    const status=previewStatus();
    $('chat').dataset.previewSync=status;
    const badge=$('previewContextStatus');
    badge.hidden=!previews.activeId()||status==='inactive';
    badge.textContent=status==='synced'?'已同步给导演':status==='failed'?'未同步给导演':'正在同步给导演…';
    $('chat').inert=layout.active&&(switching||!connected);
    $('previewSyncError').hidden=status!=='failed'||!previews.activeId();
  }
  function targetPreview(){
    const session=previews.current();
    if(!connected||!view||!layout.active||switching||!session||client?.conversationId!==session||client.snapshot().readOnly)return null;
    return {session,view:viewId,video:previews.activeId()||'none'};
  }
  function previewStatus(){
    const target=targetPreview();
    if(!target)return 'inactive';
    if(previewAck?.session===target.session&&previewAck.video===target.video&&previewAck.expiresAt>Date.now())return 'synced';
    return previewError===target.session+':'+target.video?'failed':'pending';
  }
  function syncPreview(){
    clearTimeout(renewTimer);
    const target=targetPreview();
    controls();
    if(previewJob)return;
    // A change of selection is acknowledged by the same store the director reads.
    // Retire only this view's reference, never a different window's selection.
    const leaving=previewOwner&&previewOwner!==target?.session;
    if(!target&&!leaving)return;
    const key=target&&target.session+':'+target.video;
    const refreshAt=previewAck?.expiresAt-60_000;
    if(!leaving&&previewStatus()==='synced'&&(previewError===key||refreshAt>Date.now())){
      renewTimer=setTimeout(syncPreview,Math.max(1,(previewError===key?previewAck.expiresAt:refreshAt)-Date.now()));
      return;
    }
    if(!leaving&&previewError===key)return;
    const values=leaving?{session:previewOwner,view:viewId,video:'closed'}:target;
    if(leaving){previewOwner='';previewAck=undefined;previewError='';}
    else {
      if(previewAck?.session!==target.session||previewAck.video!==target.video)previewAck=undefined;
      previewOwner=target.session;previewError='';
    }
    controls();
    previewJob=Promise.resolve().then(()=>api.entries.workflow('films').call('preview-context',values)).then(receipt=>{
      if(leaving)return;
      if(receipt?.session!==values.session||receipt.view!==viewId||receipt.video!==values.video||!(receipt.expiresAt>Date.now()))throw new Error('选片同步回执无效。');
      previewAck=receipt;
    }).catch(()=>{if(!leaving)previewError=key;}).finally(()=>{
      previewJob=undefined;
      syncPreview();
    });
  }
  $('retryPreviewSync').onclick=()=>{previewError='';syncPreview();};
  function historyError(text=''){
    error=text;
    $('sessionNotice').textContent=text;
    $('sessionNotice').hidden=!text;
  }
  function activateFilm(id){
    if(changing||selection!==previews.current()||!lookup(id))return;
    previews.include([id]);
    layout.showFilm();
  }
  function sessionActions(anchor){
    if(!client||!current||changing)return;
    const id=selection,pinned=current.pinned;
    const copy=sessionCopy(current);
    const title=copy.description&&copy.full.includes('《'+copy.title+'》')?copy.title:copy.full||copy.title;
    const pin=()=>{
      if(client?.conversationId!==id)return;
      void act(handle=>handle.pin(!pinned),'置顶状态未更新，请重试。');
    };
    const rename=()=>{
      const input=textbox('对话名称',title,200);
      openDialog('重命名对话',[field('对话名称',input)],'保存',async()=>{
        const name=input.value.trim();
        if(!name||/[\u0000-\u001f]/u.test(name))issue('请填写有效的对话名称。');
        if(!client||client.conversationId!==id||changing)issue('会话已变化，请重新选择。');
        const saved=await act(handle=>handle.rename(name),'对话名称未保存，请重试。',true);
        if(!saved)issue('对话名称未保存，请重试。');
      },{focus:input});
    };
    menu(anchor,[
      [pinned?'取消置顶':'置顶对话','pin',pin],
      ['重命名对话','edit',rename],
      ['刷新对话列表','refresh',()=>void history()]
    ]);
  }
  function render() {
    if(!layout.active)return;
    const active=current?.conversationId;
    const data=new Map(sessions.map(s=>[s.conversationId,s]));
    if(active)data.set(active,{...data.get(active),...current});
    const values=[...data.values()].map(s=>({...s,draft:drafts.has(s.conversationId),films:(outputs.get(s.conversationId)||[]).map(lookup).filter(Boolean)}));
    const groups=groupedSessions(values,query.value);
    const results=groups.reduce((n,[,list])=>n+list.length,0);
    $('sessionCount').textContent=query.value.trim()?results+' / '+values.length:String(values.length);
    const fragment=document.createDocumentFragment();
    const focused=rows.contains(document.activeElement)?document.activeElement.closest('[data-key]')?.dataset.key:null;
    const before=rows.scrollTop;
    for(const [name,items] of groups){
      const section=el('section','session-group');
      const heading=el('h3','',name);
      if(name==='置顶')heading.prepend(glyph('pin'));
      section.append(heading);
      for(const item of items){
        const id=item.conversationId;
        const selected=id===active;
        const line=el('div','session-row');
        line.dataset.key=id;
        line.classList.toggle('current',selected);
        const b=action('打开对话「'+item.copy.title+'」',null,()=>choose(id),'session-link');
        b.setAttribute('aria-current',String(selected));
        b.title=item.copy.full||item.copy.title;
        const top=el('div','session-row-top');
        const title=el('strong','',item.copy.title);
        top.append(title,el('time','',item.time));
        const detail=el('div','session-excerpt');
        if(item.running)detail.append(el('span','live-indicator','制作中'));
        if(item.draft&&!item.running)detail.append(el('span','draft-label','草稿'));
        const sub=item.copy.description || (item.films.length?item.films.at(-1).title:'');
        if(sub)detail.append(el('span','',sub));
        b.append(top);
        if(detail.childElementCount)b.append(detail);
        line.append(b);
        if(selected)line.append(action('当前对话选项','more',sessionActions,'icon-btn session-more'));
        section.append(line);
      }
      fragment.append(section);
    }
    if(!results){
      const blank=el('div','session-empty');
      blank.append(el('p','',query.value.trim()?'没有匹配的对话':connected?'还没有对话':error?'暂时无法读取对话':'正在读取对话…'));
      if(query.value.trim())blank.append(button('清除搜索',null,()=>{query.value='';render();query.focus();},'text-button'));
      fragment.append(blank);
    }
    rows.replaceChildren(fragment);
    rows.scrollTop=before;
    if(focused)[...rows.querySelectorAll('.session-row')].find(el=>el.dataset.key===focused)?.querySelector('button')?.focus({preventScroll:true});
    const title=current?sessionCopy(current).title:(error?'未连接':'正在连接');
    $('sessionTitle').textContent=title;
    label($('sessionMenu'),title+' · 对话选项');
    $('sessionLive').hidden=!current?.running;
    const related=values.find(s=>s.conversationId===active)?.films||[];
    $('sessionFilms').hidden=!related.length;
    $('sessionOutput').replaceChildren(...related.slice().reverse().map(f=>{
      const b=action('预览《'+f.title+'》',null,()=>activateFilm(f.id),'session-film');
      if(f.poster){
        const img=el('img');img.alt='';img.src='data:image/jpeg;base64,'+f.poster;b.append(img);
      }else b.append(glyph('film'));
      const copy=el('div');
      copy.append(el('strong','',f.title),el('small','',formats[f.format]+' · '+duration(f.seconds)));
      b.append(copy,glyph('play'));
      return b;
    }));
  }
  function revealCurrent(){
    if(!layout.active||$('sessions').hidden||query.value)return;
    rows.querySelector('.session-row.current')?.scrollIntoView({block:'nearest'});
  }
  async function history(){
    const token=++revision;
    if(!client)return;
    try{
      const next=await api.entries.bot('director').list();
      if(!client||token!==revision)return;
      sessions=next;
      historyError();render();
    }catch{
      if(token===revision)historyError('列表刷新失败，已保留上次结果。');
    }
  }
  function observe(state){
    const id=state.conversationId,same=initialized&&selection===id;
    if(switching&&same)return;
    const wasRunning=same&&current?.running;
    const cards=videoCards(state.messages);
    const signature=JSON.stringify(cards.map(card=>card.event));
    const referencesChanged=!same||signature!==cardSignature;
    const ids=[...new Set(cards.map(card=>card.id))];
    const title=state.title||state.messages?.find(m=>m.role==='user')?.content||'';
    const next={conversationId:id,title,pinned:!!state.pinned,running:!!state.running,
      updatedAt:state.updatedAt,draft:!!state.draft?.trim()};
    const dirty=!same || ['title','pinned','running','draft'].some(field=>current[field]!==next[field])
      || referencesChanged;
    if(!same&&current)sessions=[current,...sessions.filter(s=>s.conversationId!==current.conversationId)];
    if(next.draft)drafts.add(id);else drafts.delete(id);
    selection=id;current=next;initialized=true;outputs.set(id,ids);
    if(referencesChanged) {
      cardSignature=signature;
      const latest=previews.sync(id,cards);
      if(latest&&!lookup(latest))void completed(latest,id);
    }
    if(dirty)render();
    syncPreview();
    if(wasRunning&&!state.running)void history();
  }
  function release(){
    revision++;controller?.abort();
    unsubscribe?.();view?.dispose();client?.dispose();
    unsubscribe=view=client=controller=pending=undefined;
    previewError='';
    connected=changing=initialized=switching=false;
    $('chat').replaceChildren();
    syncPreview();
  }
  async function connect(){
    if(connected&&view){await history();return;}
    release();
    connection('正在连接 AI 导演…');
    historyError();
    const ticket=new AbortController();
    controller=ticket;
    const signal=ticket.signal;
    try{
      const bot=api.entries.bot('director');
      const list=await bot.list();
      if(signal.aborted)return;
      sessions=list;
      const selected=list.find(v=>v.conversationId===selection)||list.slice().sort((a,b)=>b.updatedAt-a.updatedAt)[0];
      const handle=await bot.open({conversationId:selected?.conversationId||crypto.randomUUID(),locale:'zh-CN',signal});
      if(signal.aborted){handle.dispose();return;}
      client=handle;
      unsubscribe=handle.subscribe(observe,()=>{
        if(signal.aborted)return;
        connected=false;syncPreview();connection('AI 导演连接已中断。',true);
      });
      const mounted=await handle.mount($('chat'),{mode:'conversation',ui:{placeholder:'描述想做的视频，或继续修改分镜…'}});
      if(signal.aborted){mounted.dispose();return;}
      view=mounted;connected=true;
      connection();syncPreview();render();
      await history();revealCurrent();
    }catch(e){
      if(signal.aborted)return;
      release();
      historyError('无法连接 AI 导演。');
      connection('连接失败，请检查 Studio 的项目和模型权限。',true);
      render();
      throw e;
    }
  }
  async function open({references=[],preparing=false}={}){
    const entering=!layout.active;
    layout.display(true);
    if(entering)previews.begin(connected?selection:'',references,preparing);
    else if(references.length)previews.include(references);
    render();
    if(!pending){
      const task=connect();
      pending=task;
      try{await task;}finally{if(pending===task)pending=undefined;}
    }else await pending;
    if(connected&&layout.active&&!previews.current())previews.bind(selection);
  }
  function close(){
    if($('prompts').open)$('prompts').close();
    layout.display(false);previews.leave();
    syncPreview();
    if(!view)release();
  }
  async function act(operation,problem,quiet=false){
    if(!connected||!client||changing)return false;
    const handle=client;
    changing=true;controls();
    try{
      await operation(handle);
      if(client!==handle)return false;
      observe(handle.snapshot());
      await history();revealCurrent();
      return client===handle;
    }catch{
      if(client===handle&&!quiet)notify(problem);
      return false;
    }finally{
      if(client===handle){changing=false;controls();}
    }
  }
  // Clear the previous player synchronously, including during a slow native
  // navigation. Failed selections restore the still-active session only.
  async function switchConversation(handle,id){
    switching=true;previews.bind('');syncPreview();
    try{
      if(handle!==client)return;
      previewError='';
      if(id)await handle.select(id);else await handle.create();
    }finally{
      if(handle===client){
        switching=false;
        observe(handle.snapshot());
        if(!previews.current())previews.bind(selection);
      }
    }
  }
  async function choose(id){
    if(!client||changing)return;
    if(id===selection){layout.closeDrawer();return;}
    if(await act(handle=>switchConversation(handle,id),'暂时不能打开这条对话，请刷新列表。'))layout.closeDrawer();
  }
  async function draft(text,fresh=false,references=[]){
    // A remix can create a different native conversation. Never preload the
    // previous conversation's films while waiting for that draft to be ready.
    const preparing=fresh&&!layout.active;
    let filled=false;
    try{
      await open({preparing});
      if(!layout.active||!client||!view||!connected||changing){
        if(layout.active)notify('对话还在切换，请稍后再填入草稿。');
        return;
      }
      const state=client.snapshot();
      filled=await act(async handle=>{
        if(state.draft?.trim()||state.running||(fresh&&state.messages.length))await switchConversation(handle);
        await handle.setDraft(text);
      },'草稿未填入，请重新打开 AI 导演。');
    }finally{
      if(preparing&&layout.active)previews.begin(connected?selection:'',filled?references:[]);
    }
    if(filled&&layout.active){
      if(!preparing&&references.length)previews.include(references);
      query.value='';render();revealCurrent();layout.closeDrawer();
    }
  }
  $('historyToggle').addEventListener('click',()=>{if(connected&&!$('sessions').hidden)void history();});
  document.addEventListener('visibilitychange',()=>{
    if(layout.active&&connected&&!document.hidden){syncPreview();void history();}
  });
  $('sessionMenu').onclick=()=>sessionActions($('sessionMenu'));
  $('closeChat').onclick=exit;
  $('reloadSessions').onclick=()=>void history();
  $('reconnect').onclick=()=>void open().catch(()=>{});
  $('newChat').onclick=async()=>{
    const ok=await act(handle=>switchConversation(handle),'新建对话失败，请稍后重试。');
    if(ok){
      query.value='';render();revealCurrent();
      layout.closeDrawer();
    }
  };
  query.oninput=()=>{render();rows.scrollTop=0;};
  $('sessions').addEventListener('keydown',e=>{
    if(e.isComposing||e.defaultPrevented)return;
    const items=[...rows.querySelectorAll('.session-link')];
    if(!items.length)return;
    if(e.target===query&&e.key==='Enter'){e.preventDefault();items[0].click();return;}
    if(e.target!==query&&!items.includes(e.target))return;
    if(!['ArrowDown','ArrowUp'].includes(e.key))return;
    e.preventDefault();
    const currentIndex=items.indexOf(e.target);
    const next=currentIndex+(e.key==='ArrowUp'?-1:1);
    if(currentIndex===0&&next<0)query.focus();
    else items[next<0?items.length-1:next%items.length].focus();
  });
  const prompts=$('prompts');
  $('ideas').onclick=()=>{prompts.showModal();$('ideas').setAttribute('aria-expanded','true');};
  prompts.onclose=()=>$('ideas').setAttribute('aria-expanded','false');
  $('closeIdeas').onclick=()=>prompts.close();
  for(const b of prompts.querySelectorAll('[data-example]')){
    b.onclick=()=>{prompts.close();void draft(starters[b.dataset.example]).catch(()=>notify('未能填入示例草稿。'));};
  }
  window.addEventListener('pagehide',release,{once:true});
  return {open,close,draft,release,refresh:render,showFilm:layout.showFilm,syncPreview,previewStatus};
}
