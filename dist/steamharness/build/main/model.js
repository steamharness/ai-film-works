export const renderStyles={cinema:'电影感',fluid:'轻快产品',pulse:'强节奏宣传'};
export const styles={...renderStyles,showcase:'功能宣传片'};
export const themes={dark:'深色',light:'浅色'};
export const formats={wide:'横屏',tall:'竖屏'};
export const music={on:'有配乐',off:'无配乐'};
export const states={new:'未标记',review:'待审核',changes:'待修改',approved:'已定稿'};
export const sortNames={recent:'最新创建',old:'最早创建',edited:'最近修改',title:'名称排序',long:'时长优先',size:'文件大小'};
export const covers={coast:'暮色海岸',glass:'青绿声场',vinyl:'橘红唱片',violet:'紫罗兰',fjord:'蓝色波纹',sand:'琥珀砂丘',studio:'Studio 系列',mobile:'Studio 竖屏'};
export const views={active:'全部作品',favorite:'我的收藏',ungrouped:'未分类',archived:'已归档'};
export const validId=id=>typeof id==='string' && /^[a-f0-9]{32}$/.test(id);
export const sizeLabel=bytes=>bytes>=1073741824?(bytes/1073741824).toFixed(2)+' GB':(bytes/1048576).toFixed(1)+' MB';
export const duration=time=>[...(time>=3600?[Math.floor(time/3600)]:[]),Math.floor(time/60)%60,Math.floor(time)%60].map(v=>String(v).padStart(2,'0')).join(':');
export const dateLabel=n=>new Intl.DateTimeFormat('zh-CN',{month:'short',day:'numeric'}).format(n);
export const timestamp=n=>new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(n);
export const facets={
  format:['画幅',formats], style:['风格',styles], theme:['画布',themes], length:['时长',{short:'10 秒以内',medium:'10–15 秒',long:'超过 15 秒'}],
  music:['声音',music],status:['审片',states]
};
export function matchesView(film,view) {
  if (view==='archived') return film.archived;
  if (film.archived) return false;
  if (view==='active') return true;
  if (view==='favorite') return film.favorite;
  if (view==='ungrouped') return !film.collectionIds.length;
  return film.collectionIds.includes(view);
}
export function filterLibrary(films,collections,{view='active',query='',filters={},tags=[],sort='recent'}) {
  const words=query.toLowerCase().trim().split(/\s+/u).filter(Boolean);
  return films.filter(film=>{
    if(!matchesView(film,view) || tags.some(t=>!film.tags.some(tag=>t.toLowerCase()===tag.toLowerCase()))) return false;
    for(const [name,val] of Object.entries(filters)) {
      if(!val) continue;
      if(name==='length') {
        if((film.seconds<10?'short':film.seconds<=15?'medium':'long')!==val) return false;
      } else if(film[name]!==val) return false;
    }
    if(!words.length) return true;
    const search=[film.title,film.note,styles[film.style],themes[film.theme],formats[film.format],states[film.status],
      ...film.tags,...film.tags.map(t=>'#'+t),...film.scenes.flatMap(s=>[s.title,s.line]),
      ...collections.filter(g=>film.collectionIds.includes(g.id)).map(g=>g.name)].join(' ').toLowerCase();
    return words.every(w=>search.includes(w));
  }).sort((a,b)=>{
    const tie=b.createdAt-a.createdAt || a.id.localeCompare(b.id);
    if (sort==='title') return a.title.localeCompare(b.title,'zh-CN',{numeric:true}) || tie;
    if (sort==='size') return b.bytes-a.bytes || tie;
    if (sort==='long') return b.seconds-a.seconds || tie;
    if (sort==='old') return -tie;
    if (sort==='edited') return b.editedAt-a.editedAt || tie;
    return tie;
  });
}
export function splitTags(value) {
  const tags=new Map();
  for(const t of value.split(/[,，、\n]/u)) {
    const cleaned=t.trim().replace(/^#+/,'').trim();
    if(cleaned)tags.set(cleaned.toLowerCase(),cleaned);
  }
  return [...tags.values()];
}
export function commonTags(movies) {
  const all=new Map();
  for (const m of movies) for(const tag of m.tags) {
    const key=tag.toLowerCase();
    const info=all.get(key)||{tag,count:0};
    info.count++;all.set(key,info);
  }
  return [...all.values()].sort((a,b)=>b.count-a.count || a.tag.localeCompare(b.tag,'zh-CN'));
}
export function selectionRange(items,anchor,last) {
  const a=items.findIndex(f=>f.id===anchor),b=items.findIndex(f=>f.id===last);
  if(a<0||b<0)return [last];
  return items.slice(Math.min(a,b),Math.max(a,b)+1).map(f=>f.id);
}
export function objectUrl(value) {
  if(!['video/mp4','video/webm'].includes(value.mime) || typeof value.bytes!=='string' || !value.bytes) throw new Error('没有可播放的预览文件。');
  const buffer=typeof Uint8Array.fromBase64==='function'?Uint8Array.fromBase64(value.bytes):Uint8Array.from(atob(value.bytes),c=>c.charCodeAt(0));
  return URL.createObjectURL(new Blob([buffer],{type:value.mime}));
}

// One clock for the playhead, two media clocks for decoding. In relative mode,
// one second on the shared ruler advances each side by its own duration ratio.
export function comparisonPlan(a,b,relative) {
  const seconds=relative?Math.max(a,b):Math.min(a,b);
  return {seconds,rates:relative?[a/seconds,b/seconds]:[1,1]};
}
export function timecode(t) {
  const frames=Math.max(0,Math.round(t*30));
  return duration(Math.floor(frames/30))+':'+String(frames%30).padStart(2,'0');
}

export function chapterStart(film,i) {
  return film.scenes[i].at ?? film.seconds*i/film.scenes.length;
}
export function chapterAt(film,t) {
  return Math.max(0,film.scenes.findLastIndex((_,i)=>chapterStart(film,i)<=t+.00001));
}
export function inSeries(items,film) {
  if(!film?.series||film.archived)return [];
  return items.filter(v=>v.series===film.series && v.format===film.format && !v.archived).sort((a,b)=>a.part-b.part);
}

export function pairedFormat(items,film) {
  if(!film?.series)return;
  return items.find(v=>v.series===film.series && v.part===film.part && v.format!==film.format&&!v.archived);
}
