import {$,icon,label} from './icons.js';
import {press,hideMenu} from './components.js';

const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
export function directorLayout(){
  const watch=$('watch'),grip=$('screenGrip'),shade=$('directorShade');
  const wide=matchMedia('(min-width: 1120px)'),split=matchMedia('(min-width: 980px)');
  let open=false,focus=false,drawer='',showHistory=true,showPreview=true,desired=0,start;
  let bound='',movieCount=0,emptyOpen=false;
  const hasPane=()=>movieCount>0||emptyOpen;
  const pinned=()=>wide.matches||(split.matches&&(!showPreview||!hasPane()));
  function bounds() {
    const space=watch.clientWidth-($('sessions').hidden||!pinned()?0:$('sessions').offsetWidth);
    return [330,Math.max(330,Math.min(Math.floor(watch.clientWidth*.57),space-540))];
  }
  function width(){
    const [min,max]=bounds();
    const w=watch.clientWidth;
    // In Studio with its own side bar expanded, give chat priority over the reference pane.
    const initial=wide.matches?Math.min(.31*w,.44*w-196):.35*w;
    const value=clamp(desired||Math.round(initial),min,max);
    watch.style.setProperty('--reference',value+'px');
    for(const [key,n] of [['min',min],['max',max],['now',value]])grip.setAttribute('aria-value'+key,n);
  }
  function layout(){
    const history=open&&!focus&&(pinned()?showHistory:drawer==='history');
    const screen=open&&!focus&&hasPane()&&(split.matches?showPreview:drawer==='preview');
    document.body.classList.toggle('composing',open);
    $('directorBar').hidden=$('director').hidden=!open;
    $('library').hidden=open;
    $('sessions').hidden=!history;
    $('referenceHead').hidden=!open;
    $('preview').hidden=open&&!screen;
    grip.hidden=!(screen&&split.matches);
    shade.hidden=!open||!drawer;
    watch.classList.toggle('history-docked',!!history&&pinned());
    watch.classList.toggle('preview-docked',!!screen&&split.matches);
    watch.classList.toggle('history-float',drawer==='history');
    watch.classList.toggle('preview-float',drawer==='preview');
    $('rail').inert=!!drawer;
    $('preview').inert=drawer==='history';
    if((!screen||drawer==='history')&&open)$('film').pause();
    grip.inert=!!drawer;
    $('historyToggle').setAttribute('aria-expanded',String(!!history));
    $('previewToggle').setAttribute('aria-expanded',String(!!screen));
    $('historyToggle').title=history?'收起对话列表':'展开对话列表';
    const trigger=$('previewToggle');
    trigger.disabled=!bound;
    const pick=!hasPane();
    const name=pick?'选择预览视频':screen?'收起视频预览':'打开视频预览';
    label(trigger,name);
    trigger.setAttribute('aria-controls',pick?'previewPicker':'preview');
    trigger.lastElementChild.textContent=pick?'选片':movieCount>1?'预览 · '+movieCount:'预览';
    icon(trigger.firstElementChild,pick?'addFilm':'panelRight');
    label($('focusChat'),focus?'还原分栏':'专注对话');
    press($('focusChat'),focus);
    icon($('focusChat'),focus?'reduce':'expand');
    $('make').setAttribute('aria-expanded',String(open));
    if(open)width();
  }
  function cancelDrawer(restore=false) {
    if(!drawer)return;
    const anchor=drawer==='history'?'historyToggle':'previewToggle';
    drawer='';layout();
    if(restore)$(anchor).focus({preventScroll:true});
  }
  function toggleHistory(){
    const show=$('sessions').hidden;
    focus=false;
    if(pinned()){showHistory=show;drawer='';}
    else drawer=show?'history':'';
    layout();
    if(show)$('sessionQuery').focus({preventScroll:true});
    else $('historyToggle').focus({preventScroll:true});
  }
  function preview(show){
    focus=false;
    if(!show&&!movieCount)emptyOpen=false;
    if(split.matches){if(movieCount)showPreview=show;drawer='';}
    else drawer=show?'preview':'';
    layout();
    if(!show)$('previewToggle').focus({preventScroll:true});
    else if(drawer)$('hidePreview').focus({preventScroll:true});
  }
  function toggleFocus(){focus=!focus;drawer='';layout();}
  $('historyToggle').onclick=$('hideSessions').onclick=toggleHistory;
  $('previewToggle').onclick=()=>{
    if(!hasPane())$('chooseFilms').click();
    else preview($('preview').hidden);
  };
  $('hidePreview').onclick=()=>preview(false);
  $('directorBack').onclick=()=>$('back').click();
  $('directorCompare').onclick=()=>$('versus').click();
  $('focusChat').onclick=toggleFocus;
  shade.onclick=()=>cancelDrawer(true);
  document.addEventListener('keydown',e=>{
    if(!open||e.defaultPrevented||$('modal').open||$('prompts').open||$('previewPicker').open||!$('popover').hidden||
       document.body.classList.contains('expanded')||e.isComposing)return;
    if(e.key==='Escape'){
      if(e.target===$('sessionQuery')&&e.target.value){
        e.target.value='';e.target.dispatchEvent(new Event('input'));
      } else if(drawer)cancelDrawer(true);
      else if(focus)toggleFocus();
      else return;
      e.preventDefault();e.stopImmediatePropagation();
    }
  },true);
  function done(){
    if(!start)return;
    start=undefined;
    watch.classList.remove('resizing');
  }
  grip.onpointerdown=e=>{
    if(e.button!==0)return;
    e.preventDefault();
    start={x:e.clientX,width:$('preview').offsetWidth};
    grip.setPointerCapture(e.pointerId);
    watch.classList.add('resizing');
  };
  grip.onpointermove=e=>{
    if(!start)return;
    desired=clamp(start.width+start.x-e.clientX,...bounds());width();
  };
  grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=done;
  grip.ondblclick=()=>{desired=0;width();};
  grip.onkeydown=e=>{
    const [min,max]=bounds(),current=$('preview').offsetWidth;
    const sizes={ArrowLeft:current+28,ArrowRight:current-28,Home:min,End:max,Enter:0};
    if(!Object.hasOwn(sizes,e.key))return;
    e.preventDefault();desired=sizes[e.key]===0?0:clamp(sizes[e.key],min,max);width();
  };
  const change=()=>{drawer='';done();if(!split.matches)focus=false;if(open)layout();};
  wide.addEventListener('change',change);split.addEventListener('change',change);
  window.addEventListener('resize',()=>{if(open&&!grip.hidden)width();});
  window.addEventListener('blur',()=>{if(open&&document.activeElement?.tagName==='IFRAME')hideMenu();});
  return {
    display(value){
      if(!value){drawer='';focus=false;bound='';movieCount=0;emptyOpen=false;done();hideMenu();}
      open=value;layout();
    },
    media(id,count){
      if(bound===id&&count===movieCount)return;
      // A fresh conversation starts with a full-width chat. Only keep the
      // empty chooser on screen if the user just removed the last visible clip.
      emptyOpen=!!id&&id===bound&&!count&&movieCount>0&&!$('preview').hidden;
      if(id!==bound&&drawer==='preview')drawer='';
      bound=id;movieCount=count;
      if(open)layout();
    },
    showFilm:()=>preview(true),
    closeDrawer:()=>cancelDrawer(),
    get active(){return open;}
  };
}
