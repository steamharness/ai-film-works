import { $,label } from './icons.js';
import { styles,themes,music,states,formats,timestamp,duration,sizeLabel,chapterStart,inSeries,pairedFormat } from './model.js';
import { el,button,action,press,notify } from './components.js';
import { player } from './player.js';
import { createDirector } from './chat.js';
import { directorLayout } from './director-layout.js';
import { createPreviews } from './previews.js';

export function watchView({state:s,api,read,edit,commit,compare,watch,completed,movieMenu}) {
  let key='', record, revision=0, current=0, continuous=false;
  const layout=directorLayout();
  const previews=createPreviews({layout,catalog:()=>s,play:id=>open(id),selected:()=>key,
    onSelection:()=>director.syncPreview()});
  const director=createDirector(api,{notify,completed,previews,layout,
    lookup:id=>s.items.find(f=>f.id===id),
    exit:()=>{
      if(!key){$('back').click();return;}
      director.close();details(record);
    }
  });
  function revealVideo() {
    // The preview column scrolls independently on desktop, the page on phones.
    $('watch').scrollTop=0;
    $('preview').scrollTop=0;
  }
  function chapter(n) {
    current=n;
    [...$('chapters').children].forEach((b,i)=>b.setAttribute('aria-current',String(i===n)));
  }
  function description(item) {
    const panel=$('library');
    if(!item) {panel.replaceChildren(el('div','empty','暂无视频，请用 AI 导演制作第一部作品。'));return;}
    const heading=el('div','rail-heading');
    heading.append(el('h2','','作品资料'),button('编辑','edit',()=>edit.metadata(item),'link-btn'));
    const content=el('div','facts');
    const fields=el('dl');
    const pairs=[
      ['审片状态',states[item.status]],['影片格式','MP4  ·  H.264  ·  30 fps'],['分辨率',item.width+' × '+item.height+'  ·  '+formats[item.format]],
      ['原片大小',sizeLabel(item.bytes)],['创建时间',timestamp(item.createdAt)],['视觉风格',styles[item.style]+'  ·  '+themes[item.theme]],
      ['声音',item.music==='on'?'本地配乐  ·  AAC':'静音'],['项目内路径',item.path]
    ];
    for(const [title,value] of pairs)fields.append(el('dt','',title),el('dd',title==='项目内路径'?'path':'',value));
    const folderNames=s.collections.filter(g=>item.collectionIds.includes(g.id)).map(g=>g.name).join('、');
    const areas=[['所属合集',folderNames||'未分类'],['标签',item.tags.map(t=>'#'+t).join('  ')||'尚未添加标签'],['审片备注',item.note||'还没有备注']];
    content.append(fields);
    for(const [name,text] of areas) {
      const header=el('div','section-line');header.append(el('strong','',name));
      if(name==='所属合集')header.append(action('加入合集','folderPlus',()=>edit.assign([item])));
      if(name==='标签')header.append(action('添加标签','tag',()=>edit.tag([item])));
      if(name==='审片备注')header.append(action('编辑备注','edit',()=>edit.metadata(item)));
      content.append(header,el('p','annotation',text));
    }
    const parent=s.items.find(v=>v.id===item.parentId);
    const children=s.items.filter(v=>v.parentId===item.id);
    if(parent||children.length) {
      content.append(el('strong','section-line','关联版本'));
      for(const version of [...(parent?[parent]:[]),...children])content.append(button((parent===version?'来源 · ':'版本 · ')+version.title,'film',()=>watch(version.id),'version-link'));
    }
    const buttons=el('div','rail-actions');
    buttons.append(button(parent?'与原片对比':'加入对比','compare',()=>compare(parent?[parent.id,item.id]:[item.id])),
      button('导出原片','export',()=>edit.transfer([item])));
    panel.replaceChildren(heading,content,buttons);
  }
  function seriesNav(item) {
    const nav=$('seriesNav');
    if(previews.enabled){nav.hidden=true;nav.replaceChildren();return;}
    const films=inSeries(s.items,item);
    const i=films.findIndex(v=>v.id===item.id);
    const pair=pairedFormat(s.items,item);
    nav.hidden=i<0||(!pair&&films.length<2);
    nav.replaceChildren();
    if(nav.hidden)return;
    const go=target=>watch(target.id,{auto:true,continuous});
    const select=el('select','series-select');
    select.setAttribute('aria-label','选择系列影片');
    for(const f of films)select.add(new Option(f.title+' · '+duration(f.seconds),f.id));
    select.value=item.id;
    select.onchange=()=>go(films[select.selectedIndex]);
    const prev=action('上一支','left',()=>go(films[i-1]),'icon-btn');
    const next=action('下一支','right',()=>go(films[i+1]),'icon-btn');
    prev.disabled=i===0;next.disabled=i===films.length-1;
    const sequence=button('连播','play',b=>{continuous=!continuous;press(b,continuous);},'series-play');
    sequence.title='播放结束后自动打开下一支';
    press(sequence,continuous);
    nav.append(prev,select,next);
    if(pair)nav.append(button('切到'+formats[pair.format],pair.format,()=>{
      watch(pair.id,{auto:player.busy(),position:player.position(),continuous});
    },'series-switch'));
    nav.append(sequence);
  }
  $('film').addEventListener('ended',()=>{
    if(previews.enabled||!continuous||s.card||s.page!=='watch'||document.hidden||!record||!$('film').ended)return;
    const next=inSeries(s.items,record).find(f=>f.part>record.part);
    if(next)watch(next.id,{auto:true,continuous:true});
    else {continuous=false;seriesNav(record);}
  });
  function details(item) {
    record=item;
    $('details').hidden=!item||s.card;
    if(s.card)return;
    description(item);
    if(!item){
      $('title').textContent=$('properties').textContent='';
      $('breadcrumb').textContent='作品预览';
      $('chapters').replaceChildren();$('seriesNav').replaceChildren();$('seriesNav').hidden=true;
      return;
    }
    seriesNav(item);
    const special=item.style==='showcase';
    $('version').hidden=special;
    $('remixLabel').textContent=special?'引用文案':'再做一版';
    $('remix').title=special?'将宣传片文案填入 AI 导演草稿':'将原分镜填入 AI 导演草稿';
    $('title').textContent=item.title;
    $('breadcrumb').textContent=item.title;
    $('properties').textContent=[styles[item.style],themes[item.theme],formats[item.format],item.seconds+' 秒',music[item.music],...(item.archived?['已归档']:[])].join('  ·  ');
    press($('star'),item.favorite);label($('star'),item.favorite?'取消收藏':'收藏');
    $('chapters').replaceChildren(...item.scenes.map(({title,line},i)=>{
      const at=chapterStart(item,i);
      const stamp=duration(at)+(Number.isInteger(at)?'':(at%1).toFixed(2).slice(1));
      const b=action('从 '+stamp+' 播放 '+title,null,()=>{
        revealVideo();
        void player.play(at);
      },'chapter');
      b.append(el('time','',stamp),el('strong','',title));
      if(line)b.append(el('p','',line));
      return b;
    }));
    chapter(current);
  }
  function open(id,{force=false,auto=false,continuous:sequence=false,position=0}={}) {
    continuous=!!sequence&&!s.card;
    if(!force&&key===id&&record) { details(s.items.find(f=>f.id===id) || record);return; }
    const token=++revision;
    key=id;current=0;
    const entry=s.items.find(v=>v.id===id);
    details(entry);revealVideo();
    player.status(id?'正在读取视频':'没有选中的视频。',{waiting:!!id,poster:entry?.poster});
    if(!id)return;
    const fail=()=>{if(token===revision)player.status('预览不可用。请检查本地文件或重试。',{retry:true});};
    void read(id).then(value=>{
      if(token!==revision)return;
      details(s.items.find(v=>v.id===id)||value.info);
      player.load(value,chapter,fail,auto&&!s.card,position);
    }).catch(fail);
  }
  function close(){
    revision++;key='';record=undefined;continuous=false;
    player.stop();director.close();
  }
  async function create(draft='',options={}) {
    continuous=false;player.pause();
    try {if(draft) await director.draft(draft,true,options.references);else await director.open(options);}
    catch {notify('AI 导演未连接。请检查本地 Studio。');}
  }
  $('star').onclick=()=>{if(record)void commit({action:record.favorite?'unfavorite':'favorite',ids:[record.id]}).catch(e=>notify(e.message));};
  $('editMovie').onclick=()=>{if(record)edit.metadata(record);};
  $('retry').onclick=()=>open(key,{force:true});
  $('more').onclick=()=>{if(record)movieMenu($('more'),record);};
  $('version').onclick=()=>{if(record)edit.version(record);};
  function remixText(film) {
    const text=film.scenes.map(step=>[step.title,step.line].filter(Boolean).join('，')).join('；');
    if(film.style==='showcase')return '参考《'+film.title+'》的文案，用现有三幕模板制作一部新的'+formats[film.format]+'短片。\n'+text+'\n希望改动的地方是';
    return '以《'+film.title+'》为参考，另做一版'+[styles[film.style],themes[film.theme],formats[film.format],film.seconds+' 秒',music[film.music]].join('、')+
      '的短片。原分镜仅用作创作素材。\n'+text+'\n希望改动的地方是';
  }
  $('remix').onclick=()=>{if(record) void create(remixText(record),{references:[record.id]});};
  return {open,close,create,remixText,pause:player.pause,selected:()=>key,
    directing:()=>previews.enabled,session:previews.current,previewIds:previews.ids,previewStatus:director.previewStatus,
    addPreview:id=>{previews.include([id]);director.showFilm();},
    refresh:()=>{
      if(previews.enabled){director.refresh();previews.refresh();}
      if(record)details(s.items.find(f=>f.id===key)||record);
    },
    dispose:()=>{close();director.release();}};
}
