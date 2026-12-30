import { $,label } from './icons.js';
import { el,glyph,action,press,hideMenu } from './components.js';
import { formats,duration,validId } from './model.js';
import { PreviewList } from './preview-model.js';

function poster(film){
  if(!film.poster)return glyph('film');
  const img=el('img');
  img.alt='';img.loading='lazy';img.src='data:image/jpeg;base64,'+film.poster;
  return img;
}

function pickerName(film) {
  return film.style==='showcase'&&film.title===film.originalTitle?film.title.replace(/ · 竖屏$/u,''):film.title;
}
function tabName(film) {
  if(film.style!=='showcase'||film.title!==film.originalTitle)return film.title;
  return String(film.part).padStart(2,'0')+' '+film.topic+' · '+formats[film.format];
}

export function createPreviews({layout,catalog,play,selected,onSelection}){
  const bySession=new Map();
  const picker=$('previewPicker'),tabs=$('previewTabs');
  let enabled=false,deferred=false,owner='',pending=[],editing,results=[],chosen,before;
  const ensure=id=>{
    if(!bySession.has(id))bySession.set(id,new PreviewList());
    return bySession.get(id);
  };
  const list=()=>owner?bySession.get(owner):undefined;
  const items=()=>new Map(catalog().items.map(f=>[f.id,f]));
  const available=()=>{
    const films=items();
    return (list()?.ids()||[]).map(id=>films.get(id)).filter(Boolean);
  };

  const activeFilm=films=>films.find(f=>f.id===list()?.active)||films[0];

  function paint(){
    if(!enabled)return;
    const queue=list(),films=available();
    const chosenFilm=activeFilm(films);
    const id=chosenFilm?.id||'';
    const unavailable=!id&&!!queue?.ids().length;
    const index=films.indexOf(chosenFilm);
    $('previewCount').textContent=films.length?String(films.length):'';
    $('previewSteps').hidden=films.length<2;
    $('previewPosition').textContent=(index+1)+' / '+films.length;
    $('previousPreview').disabled=index<=0;
    $('nextPreview').disabled=index<0||index>=films.length-1;
    $('chooseFilms').disabled=!queue;
    layout.media(owner,films.length);
    $('directorCompare').disabled=films.length<2;
    label($('directorCompare'),films.length<2?'选择至少两部视频后对比':'对比本次预览的视频');
    $('noPreview').hidden=!!id;
    $('viewer').hidden=!id;
    $('previewList').hidden=!id;
    $('chooseFirst').hidden=!queue;
    $('noPreviewTitle').textContent=!queue?'等待连接对话':unavailable?'关联视频暂不可用':'当前预览为空';
    $('noPreviewText').textContent=!queue?'连接后可查看这条对话的视频。':unavailable?
      '当前作品库找不到对应视频，可以重新选片。':'导演打开或制作的视频会出现在这里。你也可以自己选片。';
    $('previewSource').textContent=id?(queue.cards.has(id)?'来自对话':'手动选择'):'';
    $('clearPreviews').hidden=films.length<2;
    tabs.hidden=films.length<2;
    const left=tabs.scrollLeft;
    const old=tabs.querySelector('[aria-current=true]')?.dataset.film;
    tabs.replaceChildren(...(films.length<2?[]:films.map(f=>{
      const b=action('切换预览《'+f.title+'》',null,()=>focus(f.id),'preview-tab');
      b.dataset.film=f.id;
      b.setAttribute('aria-current',String(id===f.id));
      const cover=el('span','preview-still');cover.append(poster(f),el('time','',duration(f.seconds)));
      b.append(cover,el('strong','',tabName(f)));
      return b;
    })));
    if(films.length>1){
      tabs.scrollLeft=left;
      const active=tabs.querySelector('[aria-current=true]');
      if(old!==id&&active)tabs.scrollLeft=active.offsetLeft-(tabs.clientWidth-active.offsetWidth)/2;
    }
    // Invalidate the prior read before any late result can attach to this view.
    if(id!==selected())play(id);
    onSelection();
    if(!id)$('preview').scrollTop=0;
    if(picker.open&&editing===queue){
      for(const film of films){
        if(!before.has(film.id)&&!chosen.has(film.id)){
          before.add(film.id);chosen.add(film.id);
        }
      }
      renderPicker();
    }
  }

  function focus(id){
    list()?.select(id);paint();
    tabs.querySelector('[aria-current=true]')?.focus({preventScroll:true});
  }
  function step(n) {
    const films=available();
    const target=films[films.findIndex(f=>f.id===selected())+n];
    if(target){list().select(target.id);paint();}
  }
  $('previousPreview').onclick=()=>step(-1);
  $('nextPreview').onclick=()=>step(1);
  function include(ids){
    if(!enabled)return;
    if(!list())return;
    list().include(ids);
    paint();
  }
  function bind(id){
    if(!enabled)return;
    if(deferred)id='';
    if(owner!==id){
      if(picker.open)picker.close();
      owner=id||'';
      tabs.replaceChildren();
      if(selected())play('');
    }
    if(owner){
      const q=ensure(owner);
      if(pending.length)q.include(pending);
      pending=[];
    }
    paint();
  }
  function begin(id,refs=[],preparing=false){
    enabled=true;deferred=preparing;
    pending=refs.filter(validId);
    bind(id);
  }
  function sync(id,events){
    const q=ensure(id);
    const newest=q.sync(events);
    if(enabled)bind(id);
    return newest;
  }
  function leave(){
    if(picker.open)picker.close();
    enabled=false;deferred=false;owner='';pending=[];
    tabs.replaceChildren();
    $('previewList').hidden=$('noPreview').hidden=true;
    $('viewer').hidden=false;
  }
  function remove(ids){
    list()?.remove(ids);
    paint();
  }
  $('removePreview').onclick=()=>remove([selected()]);
  $('clearPreviews').onclick=()=>remove(list()?.ids()||[]);

  function updateButtons(){
    const all=results.length>0&&results.every(f=>chosen.has(f.id));
    $('pickVisible').textContent=all?'取消全选':'全选结果';
    $('pickVisible').disabled=!results.length;
    $('pickNone').disabled=!chosen.size;
    $('pickerTotal').textContent=results.length+' 部';
    $('pickerCount').textContent='已选 '+chosen.size+' 部';
    $('applyPicker').textContent=chosen.size?'完成':before.size?'清空预览':'完成';
    for(const b of $('pickerResults').querySelectorAll('[data-film]'))press(b,chosen.has(b.dataset.film));
  }
  function renderPicker(){
    if(!editing)return;
    const mode=$('pickerScope').value;
    const terms=$('pickerQuery').value.trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean);
    const {items:source,collections}=catalog();
    const availableIds=new Set(source.map(f=>f.id));
    for(const id of chosen)if(!availableIds.has(id))chosen.delete(id);
    results=source.filter(f=>{
      if(mode==='bot'&&!editing.cards.has(f.id))return false;
      if(mode==='selected'&&!chosen.has(f.id))return false;
      if(mode==='archived'&&!f.archived)return false;
      if(mode==='active'&&f.archived)return false;
      if(mode.startsWith('collection-')&&(!f.collectionIds.includes(mode.slice(11))||f.archived))return false;
      const text=[f.title,formats[f.format],...f.tags,...collections.filter(c=>f.collectionIds.includes(c.id)).map(c=>c.name)].join(' ').toLocaleLowerCase();
      return terms.every(t=>text.includes(t));
    });
    const nodes=results.map(f=>{
      const b=action('选择《'+f.title+'》',null,()=>{
        if(chosen.has(f.id))chosen.delete(f.id);else chosen.add(f.id);
        if(mode==='selected')renderPicker();else updateButtons();
      },'picker-film');
      b.dataset.film=f.id;
      const cover=el('span','picker-cover');
      cover.append(poster(f));
      const meta=el('span','picker-meta');
      meta.append(el('strong','',pickerName(f)),el('small','',[formats[f.format],duration(f.seconds),
        editing.cards.has(f.id)?'来自对话':null,f.archived?'已归档':null].filter(Boolean).join(' · ')));
      const mark=el('span','picker-mark');mark.append(glyph('check'));
      b.append(cover,meta,mark);
      return b;
    });
    if(!nodes.length)nodes.push(el('p','picker-empty',!source.length?'作品库还是空的，请先让导演制作视频。':mode==='selected'?'当前条件下没有已选视频':mode==='bot'?'当前条件下没有对话视频':'没有找到匹配的视频'));
    $('pickerResults').replaceChildren(...nodes);
    updateButtons();
  }
  function startPicking(){
    if(!enabled||!list()||picker.open)return;
    hideMenu();$('film').pause();
    editing=list();
    before=new Set(available().map(f=>f.id));
    chosen=new Set(before);
    $('pickerQuery').value='';
    $('pickerScope').replaceChildren(...[['active','作品库'],['bot','来自对话'],['selected','已选视频'],
      ...catalog().collections.map(c=>['collection-'+c.id,c.name]),['archived','已归档']]
      .map(([value,text])=>new Option(text,value)));
    $('pickerScope').value='active';
    renderPicker();
    $('pickerResults').scrollTop=0;
    picker.showModal();
    $('pickerQuery').focus({preventScroll:true});
  }
  $('chooseFilms').onclick=$('chooseFirst').onclick=startPicking;
  $('cancelPicker').onclick=$('dismissPicker').onclick=()=>picker.close();
  $('pickerQuery').oninput=$('pickerScope').onchange=()=>{renderPicker();$('pickerResults').scrollTop=0;};
  $('pickVisible').onclick=()=>{
    const all=results.every(f=>chosen.has(f.id));
    for(const f of results)if(all)chosen.delete(f.id);else chosen.add(f.id);
    renderPicker();
  };
  $('pickNone').onclick=()=>{chosen.clear();renderPicker();};
  $('applyPicker').onclick=()=>{
    if(!editing||editing!==list()){picker.close();return;}
    editing.apply(before,chosen);
    picker.close();
    paint();
    if(available().length)layout.showFilm();
  };
  picker.addEventListener('close',()=>{
    if(picker.open)return;
    editing=chosen=before=undefined;results=[];
    $('pickerResults').replaceChildren();
  });
  return {begin,bind,sync,leave,include,refresh:paint,
    current:()=>owner,ids:()=>available().map(f=>f.id),activeId:()=>activeFilm(available())?.id||'',
    get enabled(){return enabled;}};
}
