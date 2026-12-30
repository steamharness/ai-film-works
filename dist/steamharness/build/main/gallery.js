import { $,icon,label } from './icons.js';
import { commonTags,styles,formats,states,sortNames,sizeLabel,duration,views,filterLibrary,facets,selectionRange,matchesView,dateLabel,inSeries } from './model.js';
import { el,button,action,glyph,press,menu,notify } from './components.js';

export function createGallery({state:s,watch,compare,forms,commit,movieMenu}) {
  let visible=[], last='', show=36, allTags=false;
  const selected=()=>visible.filter(v=>s.selection.has(v.id));
  const desktop=matchMedia('(min-width:896px)');
  const narrow=matchMedia('(max-width:740px)');
  const toggleNav=open=>{
    const overlay=open&&!desktop.matches;
    document.body.classList.toggle('nav-open',overlay);
    $('dim').hidden=!overlay;
    const visible=desktop.matches?!document.body.classList.contains('nav-folded'):overlay;
    $('showNav').setAttribute('aria-expanded',String(visible));
    label($('showNav'),visible?'收起分类':'展开分类');
  };
  function searching(active){
    const visible=active&&narrow.matches;
    document.body.classList.toggle('searching',visible);
    $('compactSearch').setAttribute('aria-expanded',String(visible));
    if(visible)$('query').focus();
  }
  $('compactSearch').onclick=()=>searching(true);
  $('finishSearch').onclick=()=>{searching(false);$('compactSearch').focus();};
  $('query').onkeydown=e=>{
    if(e.key==='Escape'&&narrow.matches&&!e.isComposing){e.preventDefault();searching(false);$('compactSearch').focus();}
  };
  narrow.addEventListener('change',()=>searching(false));
  desktop.addEventListener('change',()=>toggleNav(false));
  toggleNav(false);
  function resetSelection(){
    last='';s.selection.clear();s.multi=false;
  }
  function clearFilters(){
    s.query='';s.filters={};s.tags=[];$('query').value='';
  }
  function resetGrid(){
    resetSelection();show=36;
    $('content').scrollTop=0;render();
  }
  function go(view){
    toggleNav(false);clearFilters();s.view=view;
    $('filterPanel').hidden=true;$('filters').setAttribute('aria-expanded','false');
    resetGrid();
  }
  function groupsMenu(from,group){
    menu(from,[
      ['打开合集','folder',()=>go(group.id)],
      ['编辑合集','edit',()=>forms.collection(group)],
      ['解散合集','removeFolder',()=>forms.dissolve(group),false,true]
    ]);
  }
  function navigation(){
    const nav=$('views'),folders=$('folders');nav.replaceChildren();folders.replaceChildren();
    const totals=Object.fromEntries(Object.keys(views).map(id=>[id,0]));
    s.collections.forEach(g=>totals[g.id]=0);
    let seconds=0,bytes=0;
    const volume=Object.fromEntries(Object.keys(styles).map(key=>[key,0]));
    for(const film of s.items) {
      for(const id of Object.keys(views))if(matchesView(film,id))totals[id]++;
      if(!film.archived)for(const id of film.collectionIds)totals[id]=(totals[id]||0)+1;
      seconds+=film.seconds;bytes+=film.bytes;volume[film.style]+=film.bytes;
    }
    for(const [id,symbol] of [['active','library'],['favorite','heart'],['ungrouped','inbox'],['archived','archive']]) {
      const row=button(views[id],symbol,()=>go(id),'nav-item');
      row.dataset.view=id;row.setAttribute('aria-current',String(s.view===id));
      row.append(el('small','',totals[id]));nav.append(row);
    }
    for(const g of s.collections) {
      const line=el('div','folder-row');
      const b=button(g.name,'folder',()=>go(g.id),'nav-item');
      b.setAttribute('aria-current',String(s.view===g.id));b.dataset.color=g.color;
      b.append(el('small','',totals[g.id]));
      const options=action('管理合集「'+g.name+'」','more',from=>groupsMenu(from,g),'icon-btn folder-options');
      line.append(b,options);folders.append(line);
    }
    if(!s.collections.length)folders.append(button('创建第一个合集','plus',()=>forms.collection(),'text-button'));
    const tags=commonTags(s.items);
    $('tags').replaceChildren();
    for(const {tag,count} of (allTags?tags:tags.slice(0,12))) {
      const b=button(tag,'hash',()=>{
        if(s.tags.includes(tag))s.tags=s.tags.filter(t=>t!==tag);else s.tags.push(tag);
        toggleNav(false);resetGrid();
      },'tag-choice');
      press(b,s.tags.includes(tag));b.title=tag+' · '+count+' 部';
      $('tags').append(b);
    }
    if(tags.length>12)$('tags').append(button(allTags?'收起':'更多 '+(tags.length-12),null,()=>{allTags=!allTags;navigation();},'text-button'));
    if(!tags.length)$('tags').append(el('span','hint','在作品资料里添加标签'));
    $('resetTags').hidden=!s.tags.length;
    $('storage').textContent=sizeLabel(bytes);
    $('libraryStats').textContent=s.items.length+' 部作品 · 共 '+duration(seconds);
    $('distribution').replaceChildren(...Object.entries(volume).map(([key,n])=>{
      const portion=el('i',key);portion.style.flex=String(n/Math.max(1,bytes));portion.title=styles[key]+' · '+sizeLabel(n);return portion;
    }));
    drawShelf(totals);
  }
  function drawShelf(counts){
    $('shelf').hidden=s.view!=='active' || !!s.query || !!s.tags.length || !!Object.keys(s.filters).length || !s.collections.length;
    const strip=$('collectionRow'), old=strip.scrollLeft;
    const cards=s.collections.map(group=>{
      const wrapper=el('div','album-wrap');
      const card=action('打开合集「'+group.name+'」',null,()=>go(group.id),'album');
      card.style.backgroundImage='url("covers/'+group.color+'.webp")';
      card.dataset.color=group.color;
      const title=el('strong','',group.name);
      const note=el('small','');note.append(glyph('stack'),document.createTextNode(counts[group.id]+' 部作品'));
      card.append(title,note);
      const options=action('设置合集「'+group.name+'」','more',from=>groupsMenu(from,group),'icon-btn group-options');
      wrapper.append(card,options);return wrapper;
    });
    strip.replaceChildren(...cards);
    strip.scrollLeft=old;
    requestAnimationFrame(paging);
    const group=s.collections.find(g=>g.id===s.view);
    $('groupHeader').hidden=!group || !!s.query;
    if(group) {
      $('groupHeader').dataset.color=group.color;
      $('groupHeader').style.backgroundImage='url("covers/'+group.color+'.webp")';
      const heading=el('div','group-name');
      heading.append(el('strong','',group.name));
      const parts=inSeries(s.items,visible[0]);
      if(visible.length>1 && visible.length===parts.length && visible.every(f=>parts.includes(f))) {
        const first=parts[0];
        heading.append(button('按集连播 · '+duration(visible.reduce((n,v)=>n+v.seconds,0)),'play',
          ()=>watch(first.id,{auto:true,continuous:true}),'run-series'));
      }
      $('groupHeader').replaceChildren(button('全部作品','back',()=>go('active'),'return-home'),heading);
    }
  }
  function paging() {
    const strip=$('collectionRow');
    $('shelfPaging').hidden=strip.hidden||strip.scrollWidth<=strip.clientWidth+1;
    $('leftGroups').disabled=strip.scrollLeft<=1;
    $('rightGroups').disabled=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-1;
  }
  function setFacet(key,value) {
    if(s.filters[key]===value||!value)delete s.filters[key];else s.filters[key]=value;
    resetSelection();show=36;render();
  }
  function filterPanel() {
    $('compactSearch').classList.toggle('active',!!s.query);
    const pane=$('filterPanel');pane.replaceChildren();
    for(const [key,[title,options]] of Object.entries(facets)) {
      const line=el('div','facet');
      line.append(el('strong','',title));
      for(const [value,text] of Object.entries({'':'不限',...options})) {
        const b=button(text,null,()=>setFacet(key,value),'facet-btn');
        press(b,(s.filters[key]||'')===value);
        line.append(b);
      }
      pane.append(line);
    }
    $('filters').classList.toggle('marked',Object.keys(s.filters).length>0);
    const conditions=$('conditions');
    const chips=[];
    for(const [k,v] of Object.entries(s.filters))chips.push([facets[k][1][v],()=>setFacet(k,'')]);
    for(const tag of s.tags)chips.push(['# '+tag,()=>{s.tags=s.tags.filter(t=>t!==tag);resetGrid();}]);
    if(s.query)chips.push(['“'+s.query+'”',()=>{s.query='';$('query').value='';resetGrid();}]);
    conditions.hidden=!chips.length;
    conditions.replaceChildren(...chips.map(([text,run])=>{
      const chip=button(text,null,run,'chip');chip.append(glyph('close'));chip.title='移除 '+text;return chip;
    }));
    if(chips.length)conditions.append(button('清空条件',null,()=>{clearFilters();resetGrid();},'text-button'));
  }
  function mark(item,event){
    const add=!s.selection.has(item.id);
    const ids=event?.shiftKey && last?selectionRange(visible,last,item.id):[item.id];
    if(add&&new Set([...s.selection,...ids]).size>250)return notify('一次最多选择 250 部作品。');
    for(const id of ids)add?s.selection.add(id):s.selection.delete(id);
    last=item.id;
    if(s.selection.size)s.multi=true;
    selectionUi();
  }
  function article(f) {
    const entry=el('article','movie');entry.dataset.id=f.id;
    const poster=action('预览《'+f.title+'》',null,(_,e)=>take(e),'movie-cover');
    const take=e=>{
      if(s.multi || e.metaKey || e.ctrlKey || e.shiftKey)mark(f,e);
      else watch(f.id);
    };
    if(f.poster) {
      const src='data:image/jpeg;base64,'+f.poster;
      const img=el('img');img.alt='';img.src=src;img.loading='lazy';
      if(f.format==='tall'){
        poster.classList.add('vertical');
        const glow=img.cloneNode();glow.className='blur';poster.append(glow);
      }
      poster.append(img);
    } else poster.append(glyph('film'));
    const overlay=el('div','hover-play');overlay.append(glyph('play'));
    poster.append(overlay,el('time','',duration(f.seconds)));
    if(f.status!=='new'){
      const badge=el('span','status '+f.status,states[f.status]);poster.append(badge);
    }
    const check=action('选择《'+f.title+'》','check',(_,e)=>mark(f,e),'select-item');
    const quick=el('div','quick-actions');
    const compareBtn=action('将《'+f.title+'》与另一部作品对比','compare',()=>compare([f.id]),'over-icon');
    const star=action(f.favorite?'取消收藏《'+f.title+'》':'收藏《'+f.title+'》','heart',
      ()=>commit({action:f.favorite?'unfavorite':'favorite',ids:[f.id]}).catch(e=>notify(e.message)),'over-icon fav');
    press(star,f.favorite);quick.append(compareBtn,star);
    const coverBox=el('div','cover-box');coverBox.append(poster,check,quick);
    const info=el('div','film-data');
    const title=button(f.title,null,(_,e)=>take(e),'film-name');
    title.title=f.title;
    if(f.style==='showcase'&&f.format==='tall'&&f.title===f.originalTitle) {
      const short=f.title.replace(/ · 竖屏$/u,'');
      if($('list').classList.contains('portrait-grid')){
        const [episode,tagline]=short.split(' · ');
        title.lastElementChild.replaceChildren(document.createTextNode(episode),el('small','episode-caption',tagline));
      } else title.lastElementChild.textContent=short;
    }
    info.append(title);
    const sub=el('div','film-meta');
    const format=el('span','format');format.append(glyph(f.format),document.createTextNode(formats[f.format]));
    sub.append(format,el('span','',styles[f.style]),el('span','',sizeLabel(f.bytes)));
    const chips=el('div','film-tags');
    if(f.parentId)chips.append(el('span','derived','新版本'));
    for(const name of f.tags.slice(0,2)) {
      const chip=button(name,'hash',()=>{if(!s.tags.includes(name)) s.tags.push(name);resetGrid();},'mini-tag');
      chips.append(chip);
    }
    if(f.tags.length>2) {
      const extra=el('span','plus-tags','+'+(f.tags.length-2));extra.title=f.tags.slice(2).join('、');chips.append(extra);
    }
    info.append(sub,chips);
    const more=action('管理《'+f.title+'》','more',from=>movieMenu(from,f),'icon-btn edit-more');
    const group=el('span','column group-column',s.collections.filter(g=>f.collectionIds.includes(g.id)).map(g=>g.name).join('、')||'未分类');
    group.title=group.textContent;
    const review=button(states[f.status],null,()=>forms.metadata(f),'column status-label '+f.status);
    const date=el('time','column created',dateLabel(f.createdAt));
    entry.append(coverBox,info,group,review,date,more);
    entry.oncontextmenu=e=>{e.preventDefault();movieMenu(more,f);};
    entry.onclick=e=>{if(!e.target.closest('button'))take(e);};
    entry.draggable=true;
    entry.ondragstart=event=>{
      const ids=s.selection.has(f.id)?selected().map(item=>item.id):[f.id];
      event.dataTransfer.setData('application/x-luma-assets',JSON.stringify(ids));
      event.dataTransfer.effectAllowed='copy';
    };
    return entry;
  }
  function cards(){
    const list=$('list');
    list.className=s.layout;
    list.classList.toggle('portrait-grid',s.layout==='grid' && visible.length>0 && visible.every(f=>f.format==='tall'));
    const nodes=visible.slice(0,show).map(article);
    if(s.layout==='rows'&&nodes.length) {
      const head=el('div','list-head');
      for(const text of ['封面','作品名称','所属合集','审片状态','创建日期',''])head.append(el('span','',text));
      nodes.unshift(head);
    }
    list.replaceChildren(...nodes);
    const empty=$('empty');
    empty.hidden=!!visible.length;
    if(!visible.length) {
      const conditions=!$('conditions').hidden;
      empty.querySelector('h2').textContent=conditions?'没有符合条件的作品':s.view==='active'?'在这里收集你的第一部作品':'这里暂时没有作品';
      empty.querySelector('p').textContent=conditions?'换个关键词，或减少筛选条件。':s.view==='active'?'从一个主题开始，让 AI 导演写分镜、制作短片。':'可以从全部作品中多选整理，或者拖动封面到左侧合集。';
      const b=empty.querySelector('button');b.textContent=conditions?'清空条件':s.view==='active'?'制作视频':'查看全部作品';
      b.onclick=()=>conditions?(clearFilters(),resetGrid()):s.view==='active'?$('make').click():go('active');
    }
    $('showMore').hidden=visible.length<=show;
    $('showMore').textContent='显示更多 · 还剩 '+Math.max(0,visible.length-show)+' 部';
  }
  function selectionUi(){
    const selection=selected(), count=selection.length, ids=selection.map(v=>v.id);
    const all=visible.length===count&&count>0;
    const tools=$('batch'),summary=$('selectionSummary');
    press($('multiselect'),s.multi);
    $('multiselect').lastElementChild.textContent=s.multi?'取消多选':'多选';
    $('desk').classList.toggle('multi',s.multi);
    for(const card of $('list').querySelectorAll('article')){
      const active=s.selection.has(card.dataset.id);
      card.classList.toggle('selected',active);press(card.querySelector('.select-item'),active);
    }
    tools.hidden=!count;summary.hidden=!s.multi;
    $('make').lastElementChild.textContent=count?'带入导演 · '+count:'制作视频';
    $('make').title=count?'将选中的 '+count+' 部视频带入当前对话预览':'打开 AI 导演';
    summary.replaceChildren();
    if(!s.multi)return;
    const title=count?'已选 '+count+' 部 · '+sizeLabel(selection.reduce((a,v)=>a+v.bytes,0)):'点选封面，可按 Shift 连选';
    const check=button(all?'取消全选':visible.length>250?'选择前 250 部':'全选结果','choose',()=>{
      s.selection=new Set(all?[]:visible.slice(0,250).map(v=>v.id));selectionUi();
    },'text-button');
    check.disabled=!visible.length;
    summary.append(check,el('span','',title));
    if(!count){tools.replaceChildren();return;}
    const liked=selection.every(f=>f.favorite);
    const apply=action=>commit({action,ids}).catch(error=>notify(error.message));
    const vs=button('对比','compare',()=>compare(ids),'batch-btn featured');vs.disabled=count!==2;
    if(vs.disabled)vs.title='请选中两部作品';
    const extras=button('更多','more',b=>menu(b,[
      ['带入 AI 导演','bot',()=>$('make').click()],
      ['批量重命名','edit',()=>forms.rename(selection)],
      ['更改审片状态','review',()=>reviewSelection(selection)],
      ['移除标签','tag',()=>forms.tag(selection,true)],
      selection.some(f=>f.collectionIds.length)&&['移出合集','removeFolder',()=>forms.assign(selection,true,validGroup())],
      ['导出 MP4 和清单','export',()=>forms.transfer(selection)]
    ]),'batch-btn');
    const restore=s.view==='archived';
    tools.replaceChildren(
      el('strong','batch-count','已选 '+count),vs,button('加入合集','folderPlus',()=>forms.assign(selection),'batch-btn'),
      button('标签','tag',()=>forms.tag(selection),'batch-btn'),
      button(liked?'取消收藏':'收藏','heart',()=>apply(liked?'unfavorite':'favorite'),'batch-btn'),
      button(restore?'恢复':'归档',restore?'undo':'archive',()=>forms.archive(selection,restore),'batch-btn'),
      extras,action('退出多选','close',()=>{resetSelection();selectionUi();},'batch-btn exit'));
  }
  function reviewSelection(items) {
    const rev=s.revision;
    const anchor=$('batch').querySelector('button:nth-last-child(2)');
    menu(anchor,Object.entries(states).map(([key,name])=>[name,'review',()=>commit({action:'status',ids:items.map(f=>f.id),status:key},rev).catch(e=>notify(e.message))]));
  }
  function validGroup(){return s.collections.find(c=>c.id===s.view)?.id;}
  function render(){
    const group=s.collections.find(g=>g.id===s.view);
    if(!group&&!Object.hasOwn(views,s.view))s.view='active';
    visible=filterLibrary(s.items,s.collections,s);
    const valid=new Set(visible.map(f=>f.id));
    for(const id of s.selection)if(!valid.has(id))s.selection.delete(id);
    $('scope').textContent=group&&!s.query?'合集作品':group?.name || views[s.view];
    $('scopeEdit').hidden=!group;
    $('scopeEdit').onclick=()=>groupsMenu($('scopeEdit'),group);
    $('count').textContent=visible.length;
    $('sortBy').textContent=sortNames[s.sort];
    press($('grid'),s.layout==='grid');press($('rows'),s.layout==='rows');
    $('multiselect').disabled=!visible.length&&!s.multi;
    navigation();filterPanel();cards();selectionUi();$('list').setAttribute('aria-busy','false');
  }
  function multiselect(){
    if(s.multi)resetSelection();else s.multi=true;
    selectionUi();
  }
  function all(){
    s.multi=true;s.selection=new Set(visible.slice(0,250).map(m=>m.id));selectionUi();
  }
  $('filters').onclick=()=>{
    $('filterPanel').hidden=!$('filterPanel').hidden;$('filters').setAttribute('aria-expanded',String(!$('filterPanel').hidden));
  };
  $('sort').onclick=()=>menu($('sort'),Object.entries(sortNames).map(([key,text])=>[text,null,()=>{s.sort=key;render();},s.sort===key]));
  $('multiselect').onclick=multiselect;
  $('showMore').onclick=()=>{show+=36;cards();selectionUi();};
  $('query').oninput=()=>{s.query=$('query').value.trim();resetGrid();};
  $('resetTags').onclick=()=>{s.tags=[];resetGrid();};
  for(const id of ['grid','rows']) $(id).onclick=()=>{s.layout=id;render();};
  $('fold').onclick=()=>{
    $('collectionRow').hidden=!$('collectionRow').hidden;
    $('fold').setAttribute('aria-expanded',String(!$('collectionRow').hidden));paging();
  };
  $('leftGroups').onclick=()=>$('collectionRow').scrollBy({left:-$('collectionRow').clientWidth,behavior:'smooth'});
  $('rightGroups').onclick=()=>$('collectionRow').scrollBy({left:$('collectionRow').clientWidth,behavior:'smooth'});
  $('collectionRow').onscroll=paging;
  new ResizeObserver(paging).observe($('collectionRow'));
  $('newFolder').onclick=$('addGroup').onclick=()=>forms.collection(null,selected());
  $('showNav').onclick=()=>{
    if(desktop.matches)document.body.classList.toggle('nav-folded');
    toggleNav(!document.body.classList.contains('nav-open'));
  };
  $('closeNav').onclick=$('dim').onclick=()=>toggleNav(false);
  $('folders').ondragover=e=>{
    const group=e.target.closest('.folder-row');
    if(group&&e.dataTransfer.types.includes('application/x-luma-assets')){e.preventDefault();e.dataTransfer.dropEffect='copy';group.classList.add('drop-target');}
  };
  $('folders').ondragleave=e=>e.target.closest('.folder-row')?.classList.remove('drop-target');
  $('folders').ondrop=e=>{
    const group=e.target.closest('.folder-row');
    if(!group)return;
    e.preventDefault();group.classList.remove('drop-target');
    const groupId=s.collections[[...$('folders').children].indexOf(group)]?.id;
    const payload=e.dataTransfer.getData('application/x-luma-assets');
    if(!groupId || !payload)return;
    try {
      const ids=JSON.parse(payload);
      if(Array.isArray(ids)&&ids.every(id=>s.items.some(f=>f.id===id)))void commit({action:'assign',ids,groupId}).catch(error=>notify(error.message));
    } catch {notify('未识别作品，请使用多选加入合集。');}
  };
  return {render,go,selected,all,searching,toggleNav,resetSelection,selectionUi,visible:()=>visible};
}
