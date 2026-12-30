import { objectUrl,chapterAt } from './model.js';
import { $, icon, label } from './icons.js';
export const clock = time => {
  const whole=Math.max(0,Math.floor(time || 0));
  return String(Math.floor(whole/60)).padStart(2,'0')+':'+String(whole%60).padStart(2,'0');
};

const film=$('film'), box=$('player'), slider=$('timeline');
let url, loadedFilm, autoStart=false, resumeAt=0, cue=0, initial=true, idle, current=-1, onChapter, onFailure;
function progress() {
  const seconds=Number.isFinite(film.duration) ? film.duration : 0;
  const t=initial ? 0 : film.currentTime;
  $('elapsed').value=clock(t);
  $('total').value=clock(Math.round(seconds));
  slider.max=seconds || 1;
  slider.value=t;
  slider.setAttribute('aria-valuetext',clock(t)+' / '+clock(Math.round(seconds)));
  slider.style.setProperty('--played', (seconds ? (100*t/seconds) : 0)+'%');
  const index=loadedFilm ? chapterAt(loadedFilm,t) : 0;
  if(current!==index) {current=index;onChapter?.(index);}
}
function visible() {
  box.classList.remove('quiet');
  clearTimeout(idle);
  if(!film.paused) idle=setTimeout(()=>box.classList.add('quiet'),2100);
}
function state() {
  const stopped=film.paused || film.ended;
  $('bigPlay').hidden=!stopped || $('controls').hidden || (!initial && !film.ended);
  icon($('play'),stopped?'play':'pause');
  label($('play'),stopped?'播放':'暂停');
  visible();
}
function sound() {
  icon($('audio'),film.muted?'mute':'sound');
  label($('audio'),film.muted?'取消静音':'静音');
}
function stop() {
  onFailure=null;onChapter=null;loadedFilm=null;autoStart=false;resumeAt=0;
  film.pause();
  film.removeAttribute('src');
  film.removeAttribute('poster');
  film.removeAttribute('aria-label');
  box.classList.remove('vertical');
  film.load();
  if(url) URL.revokeObjectURL(url);
  url=undefined;
  $('bigPlay').hidden=$('controls').hidden=true;
  current=-1; initial=true;
  clearTimeout(idle);
  box.classList.remove('quiet');
  if(document.body.classList.contains('expanded'))expand(false);
}
function status(message, {waiting=false,retry=false,poster}={}) {
  stop();
  $('stageLabel').textContent=message;
  $('stageStatus').hidden=false;
  $('stageStatus').querySelector('.spinner').hidden=!waiting;
  $('retry').hidden=!retry;
  if(poster) film.poster='data:image/jpeg;base64,'+poster;
}
function load(payload, chapter, fail,auto=false,position=0) {
  stop();
  const {info}=payload;
  url=objectUrl(payload);
  onChapter=chapter; onFailure=fail;loadedFilm=info;autoStart=auto;resumeAt=position;
  box.classList.toggle('vertical',info.format==='tall');
  film.setAttribute('aria-label',info.title);
  cue=Math.min(1.85,info.seconds*.22);
  film.src=url;
  $('audio').hidden=info.music==='off';
  film.load();
}
function seek(time) {
  if(!url || !Number.isFinite(film.duration)) return;
  initial=false;
  $('bigPlay').hidden=true;
  film.currentTime=Math.max(0,Math.min(time,film.duration));
  progress(); visible();
}
async function play(at) {
  if (!url || $('controls').hidden) return;
  if(at!==undefined || initial || film.ended) seek(at ?? 0);
  try { await film.play(); }
  catch (error) { if(error.name==='NotAllowedError'){initial=true;state();}
    else if(error.name!=='AbortError') onFailure?.('播放失败，请重新加载这部作品。'); }
}
function toggle() {
  if (film.paused || film.ended) void play();
  else film.pause();
}
function expand(value) {
  if (document.body.classList.contains('card')) return;
  document.body.classList.toggle('expanded',value);
  icon($('expand'),value?'reduce':'expand');
  label($('expand'),value?'还原预览':'放大预览');
  visible();
}
film.addEventListener('loadedmetadata',()=>{
  if(film.currentSrc!==url) return;
  // Show the settled opening frame while idle, then start playback at frame zero.
  if(resumeAt>0)seek(resumeAt);
  else if(!autoStart)film.currentTime=cue;
  progress();
});
film.addEventListener('canplay',()=>{
  if(film.currentSrc!==url) return;
  $('stageStatus').hidden=true;
  $('controls').hidden=false;
  progress();state();sound();
  if(autoStart){autoStart=false;if(!document.hidden)void play();}
});
film.addEventListener('error',()=>{if(url) onFailure?.('暂时无法解码此视频。请重试或打开原始 MP4。');});
film.addEventListener('timeupdate',progress);
for(const event of ['play','pause','ended']) film.addEventListener(event,state);
film.addEventListener('volumechange',sound);
box.addEventListener('pointermove',visible);
box.addEventListener('focusin',visible);
box.addEventListener('keydown',event=>{
  if (event.target!==box && event.target!==film) return;
  if (event.key===' ') {event.preventDefault();toggle();}
  if (['ArrowLeft','ArrowRight'].includes(event.key)) {
    event.preventDefault();seek((initial?0:film.currentTime)+(event.key==='ArrowRight'?2:-2));
  }
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape' && document.body.classList.contains('expanded')){
    event.preventDefault();event.stopImmediatePropagation();expand(false);
  }
});
document.addEventListener('visibilitychange',()=>{ if (document.hidden) film.pause(); });
slider.oninput=()=>seek(Number(slider.value));
$('bigPlay').onclick=$('play').onclick=film.onclick=toggle;
$('audio').onclick=()=>{film.muted=!film.muted;};
$('expand').onclick=()=>expand(!document.body.classList.contains('expanded'));
// CSS-hiding a native conversation does not necessarily hide its document.
const visibility=new IntersectionObserver(([entry])=>{ if(!entry.isIntersecting) film.pause(); });
visibility.observe(box);
window.addEventListener('pagehide',()=>{ visibility.disconnect();stop(); },{once:true});
export const player={load,status,play,stop,pause:()=>film.pause(),busy:()=>!film.paused,position:()=>initial||film.ended?0:film.currentTime};
