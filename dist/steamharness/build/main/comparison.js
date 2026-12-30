import { $,icon,label } from './icons.js';
import { styles,formats,themes,music,states,duration,sizeLabel,objectUrl } from './model.js';
import { el,button,press,notify } from './components.js';

import { comparisonPlan, timecode, chapterStart, chapterAt } from './model.js';
export function compareView({state,read,watch,edit}) {
  const players=[$('a'),$('b')],selects=[$('filmA'),$('filmB')];
  let current=[], urls=[], loaded=false, playing=false, poster=false, time=0, generation=0, frame, pendingPlay=0;
  const plan=()=>comparisonPlan(current[0].seconds,current[1].seconds,$('align').value==='relative');
  const selected=()=>current.map(f=>f.id);
  const choices=()=>state.comparisonScope?state.comparisonScope.map(id=>state.items.find(f=>f.id===id)).filter(Boolean):state.items;
  function showTransport() {
    const {seconds}=plan();
    $('abTime').value=duration(Math.min(seconds,time+0.001));
    const {rates}=plan();
    for(let i=0;i<2;i++)$(i?'stampB':'stampA').value=timecode(time*rates[i]);
    $('abEnd').value=duration(seconds);
    const per=time/seconds;
    $('abRange').value=Math.round(per*1000);
    $('abRange').style.setProperty('--played',100*per+'%');
    $('abRange').setAttribute('aria-valuetext',duration(time)+' / '+duration(seconds));
    const clipIndex=chapterAt(current[0],time*rates[0]);
    const jump=$('compareChapters').querySelector('select');
    if(jump)jump.value=String(clipIndex);
    [...$('compareChapters').querySelectorAll('button')].forEach((b,i)=>press(b,i===clipIndex));
  }
  function setAudio() {
    const choice=$('listen').value;
    for(const video of players)video.muted=video.id!==choice;
  }
  function reflect() {
    icon($('abPlay'),playing?'pause':'play');
    label($('abPlay'),playing?'同步暂停':'同步播放');
  }
  function pause(){
    ++pendingPlay;playing=false;cancelAnimationFrame(frame);
    for(const video of players)video.pause();
    reflect();
  }
  function seek(t) {
    poster=false;
    const {seconds,rates}=plan();
    time=Math.max(0,Math.min(seconds,t));
    if(loaded)players.forEach((video,i)=>{video.currentTime=Math.min(time*rates[i],video.duration);});
    showTransport();
  }
  function updateSpeed(){
    if (current.length!==2)return;
    const {rates}=plan();
    const multiplier=Number($('speed').value);
    // Chromium supports 0.0625–16×. For very short clips, 0.5× relative playback may be silent.
    players.forEach((video,i)=>{video.playbackRate=multiplier*rates[i];});
  }
  function animate() {
    if(!playing || !loaded)return;
    const {seconds,rates}=plan();
    const main=rates[0]===1?0:1;
    const slave=1-main;
    time=players[main].currentTime;
    if (time>=seconds-.016 || players.some(video=>video.ended)) {pause();seek(seconds);return;}
    const wanted=time*rates[slave];
    if(!players[slave].seeking&&Math.abs(players[slave].currentTime-wanted)>.085)players[slave].currentTime=wanted;
    showTransport();
    frame=requestAnimationFrame(animate);
  }
  async function toggle() {
    if(!loaded)return;
    if(playing){pause();return;}
    const {seconds}=plan();
    if(poster || time>=seconds-.02)seek(0);
    updateSpeed();setAudio();
    const token=++pendingPlay;
    playing=true;reflect();
    try {
      await Promise.all(players.map(video=>video.play()));
      if(token!==pendingPlay)return;
      animate();
    } catch {
      if(token!==pendingPlay)return;
      pause();notify('无法同时播放，请检查两部作品的预览文件。');
    }
  }
  function step(delta) {if(loaded){pause();seek(time+delta/30);}}
  function mode(wipe) {
    $('duo').classList.toggle('wipe',wipe);
    $('split').hidden=$('edge').hidden=!wipe;
    press($('parallel'),!wipe);press($('wipe'),wipe);
  }
  function resetMedia() {
    ++generation;pause();loaded=false;
    for(const video of players){video.removeAttribute('src');video.removeAttribute('poster');video.load();}
    for(const url of urls) URL.revokeObjectURL(url);
    urls=[];
  }
  function summary() {
    if(current.length!==2)return;
    const table=el('table','compare-table');
    const header=el('thead');
    const row=el('tr');row.append(el('th','','项目'));
    for(const [i,film] of current.entries()) {
      const cell=el('th');
      cell.append(button((i?'B · ':'A · ')+film.title,'film',()=>watch(film.id),'text-button'));
      row.append(cell);
    }
    header.append(row);table.append(header);
    const body=el('tbody');
    const info=[
      ['片长',v=>v.seconds+' 秒'],['画幅',v=>formats[v.format]+' · '+v.width+' × '+v.height],
      ['原片大小',v=>sizeLabel(v.bytes)],['视觉风格',v=>styles[v.style]],['画布',v=>themes[v.theme]],['音乐',v=>music[v.music]],
      ['所属合集',v=>state.collections.filter(g=>v.collectionIds.includes(g.id)).map(g=>g.name).join('、')||'未分类'],
      ['标签',v=>[...v.tags].sort().join('、')||'—'],['状态',v=>states[v.status]],['审片备注',v=>v.note||'—'],
      ...Array.from({length:Math.max(...current.map(v=>v.scenes.length))},(_,i)=>['分镜 '+(i+1),
        v=>v.scenes[i]?[v.scenes[i].title,v.scenes[i].line].filter(Boolean).join(' · '):'—'])
    ];
    for(const [name,read] of info) {
      const values=current.map(read);
      const different=values[0]!==values[1];
      if(!different && $('differences').checked)continue;
      const tr=el('tr',different?'different':'');
      const th=el('th','',name);th.scope='row';
      tr.append(th,...values.map(value=>el('td','',value)));
      body.append(tr);
    }
    const actions=el('tr');actions.append(el('th','','管理'));
    for(const film of current) {
      const cell=el('td');cell.append(button('编辑资料','edit',()=>{pause();edit(film);},'link-btn'));
      actions.append(cell);
    }
    body.append(actions);table.append(body);$('comparisonTable').replaceChildren(table);
  }
  function populate() {
    const names=new Map();
    const films=choices();
    for(const film of films)names.set(film.title,(names.get(film.title)||0)+1);
    $('duo').classList.toggle('both-tall',current.every(f=>f.format==='tall'));
    $('duo').classList.toggle('both-wide',current.every(f=>f.format==='wide'));
    for(const [index,sel] of selects.entries()){
      sel.replaceChildren(...films.map(film=>new Option((film.archived?'[归档] ':'')+film.title+' · '+film.seconds+' 秒'+(names.get(film.title)>1?' · '+film.id.slice(-4):''),film.id)));
      sel.value=current[index].id;
    }
    $('compareChapters').replaceChildren();
    const ref=current[0], {rates,seconds}=plan();
    const start=i=>chapterStart(ref,i)/rates[0];
    if(ref.scenes.length>3) {
      const picker=el('select','series-select');
      picker.setAttribute('aria-label','按 A 片章节定位');
      ref.scenes.forEach((scene,i)=>{
        const option=new Option('A · '+duration(chapterStart(ref,i))+' '+scene.title,String(i));
        option.disabled=start(i)>=seconds;
        picker.add(option);
      });
      picker.onchange=()=>{pause();seek(start(Number(picker.value)));};
      $('compareChapters').append(picker);
    } else for(let i=0;i<ref.scenes.length;i++) {
      const b=button('第'+['一','二','三'][i]+'幕',null,()=>{
        const end=i+1<ref.scenes.length?start(i+1):seconds;
        pause();seek(start(i)+.37*(Math.min(end,seconds)-start(i)));
      },'scene-jump');
      b.disabled=start(i)>=seconds;
      b.title='A · '+ref.scenes[i].title;
      $('compareChapters').append(b);
    }
    const sync=el('span','sync-note',$('align').value==='relative'?'进度对齐，分别调整播放速度':'原速对齐，播到较短一侧结束');
    $('compareChapters').append(sync);
    summary();
  }
  function replaceRecords(){
    if(current.length!==2)return;
    current=current.map(f=>state.items.find(item=>item.id===f.id)??f);
    populate();showTransport();
  }
  function target(index,value) {
    const pair=selected();
    if(pair[1-index]===value)pair.reverse();else pair[index]=value;
    void open(pair);
  }
  function fail(message) {
    resetMedia();$('compareStatus').hidden=false;
    $('compareStatus').replaceChildren(el('p','',message),button('重新读取','refresh',()=>open(selected())));
    $('abPlay').disabled=true;
  }
  async function open(ids) {
    const films=choices();
    const pair=ids.map(id=>films.find(f=>f.id===id));
    if(pair.length!==2 || pair.includes(undefined) || pair[0].id===pair[1].id)return;
    resetMedia();
    const token=generation;
    current=pair;
    populate();time=0;showTransport();
    $('abPlay').disabled=true;
    $('compareStatus').hidden=false;
    $('compareStatus').replaceChildren(el('span','spinner'),el('span','','正在准备两部作品'));
    players.forEach((v,i)=>{ if(pair[i].poster)v.poster='data:image/jpeg;base64,'+pair[i].poster; });
    try {
      const media=await Promise.all(ids.map(id=>read(id)));
      if(token!==generation)return;
      for(const item of media)urls.push(objectUrl(item));
      await Promise.all(players.map((video,i)=>new Promise((resolve,reject)=>{
        let timeout;
        function clear(){
          clearTimeout(timeout);
          video.removeEventListener('loadedmetadata',success);
          video.removeEventListener('error',failure);
          video.removeEventListener('emptied',empty);
        }
        function success(){clear();resolve();}
        function failure(){clear();reject(new Error('无法解码视频。'));}
        function empty(){if(token!==generation)failure();}
        timeout=setTimeout(failure,12000);
        video.addEventListener('loadedmetadata',success);
        video.addEventListener('error',failure);
        video.addEventListener('emptied',empty);
        video.src=urls[i];video.load();
      })));
      if(token!==generation)return;
      loaded=true;updateSpeed();setAudio();
      // A representative still is more informative than two title-less first frames.
      // Play and stepping always start at the indicated position on the shared ruler.
      poster=true;
      players.forEach((v,i)=>{v.currentTime=Math.min(1.85,current[i].seconds*.22);});
      $('compareStatus').hidden=true;$('abPlay').disabled=false;
    } catch {if(token===generation)fail('有作品无法预览，请选择其他作品或重试。');}
  }
  $('parallel').onclick=()=>mode(false);$('wipe').onclick=()=>mode(true);
  $('split').oninput=()=>$('duo').style.setProperty('--cut',$('split').value+'%');
  selects.forEach((s,i)=>s.onchange=()=>target(i,s.value));
  $('swap').onclick=()=>open(selected().reverse());
  $('abPlay').onclick=toggle;
  $('prevFrame').onclick=()=>step(-1);$('nextFrame').onclick=()=>step(1);
  $('rewind').onclick=()=>{pause();seek(0);};
  $('abRange').oninput=()=>{if(loaded)seek(Number($('abRange').value)/1000*plan().seconds);};
  $('speed').onchange=updateSpeed;
  $('align').onchange=()=>{pause();updateSpeed();populate();seek(0);};
  $('listen').onchange=setAudio;
  $('differences').onchange=summary;
  for(const v of players) {
    v.onclick=toggle;
    v.addEventListener('error',()=>{if(loaded)fail('无法读取这部影片。');});
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  window.addEventListener('pagehide',resetMedia,{once:true});
  return {open,close:resetMedia,pause,replaceRecords,selected,toggle,step};
}
