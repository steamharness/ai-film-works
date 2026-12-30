// Keep the native title intact. Only the presentation of a long first prompt
// changes, so searches still match words beyond the visible title.
const clean=value=>typeof value==='string'?value.replace(/\s+/gu,' ').trim():'';
const pad=value=>String(value).padStart(2,'0');
const dayNumber=date=>Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000;
const clip=(s,n)=>[...s].length>n?[...s].slice(0,n).join('')+'…':s;

export function sessionCopy(session) {
  const full=clean(session.title);
  const request=/^(?:(?:你好|麻烦|请|帮我|给我|我想|想要|直接|用你|能否|需要|为我|来一|能不能|做一|制作|生成|创建|设计|拍一|写一))/u.test(full);
  const initial=request || [...full].length>34;
  const named=initial && full.match(/《([^《》]{1,40})》/u);
  const subject=initial && full.split(/[，。！？；,!?;]/u).find(v=>v.trim().length>=4);
  const title=named?.[1] || (subject && subject.length<full.length?subject:full);
  let description=clean(session.description);
  if(!description && named)description=full.slice(named.index+named[0].length).replace(/^(的\s*|[，。；,：:、 ]+)/u,'');
  if(!description && subject && full!==subject)description=full.slice(full.indexOf(subject)+subject.length).replace(/^[，。；,：:、 ]+/u,'');
  if(!description && title && [...title].length>25)description=full;
  return {full,title:clip(title||'新对话',32),description:clip(description,120)};
}

export function groupedSessions(sessions,query='',now=Date.now()) {
  const keys=clean(query).toLocaleLowerCase().split(' ').filter(Boolean);
  const today=new Date(now);
  const groups=new Map(['置顶','今天','昨天','近 7 天','更早'].map(key=>[key,[]]));
  const unique=new Map();
  for(const session of sessions) {
    if(typeof session?.conversationId!=='string'||!session.conversationId)continue;
    unique.set(session.conversationId,session);
  }
  for(const session of [...unique.values()].sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0))) {
    const copy=sessionCopy(session);
    const haystack=[copy.full,copy.title,session.description,...(session.films||[]).map(f=>f.title)].join(' ').toLocaleLowerCase();
    if(!keys.every(key=>haystack.includes(key)))continue;
    const date=new Date(session.updatedAt);
    const valid=Number.isFinite(date.getTime())&&date.getTime()>0;
    const days=valid?dayNumber(today)-dayNumber(date):Infinity;
    const group=session.pinned?'置顶':days<=0?'今天':days===1?'昨天':days<7?'近 7 天':'更早';
    const time=!valid?'':days<=0?pad(date.getHours())+':'+pad(date.getMinutes()):
      (date.getFullYear()!==today.getFullYear()?date.getFullYear()+'/':'')+pad(date.getMonth()+1)+'/'+pad(date.getDate());
    groups.get(group).push({...session,copy,time});
  }
  return [...groups].filter(([,group])=>group.length);
}

// Only concrete film cards carry a reference. A catalog result, a title in a
// prompt or a piece of arbitrary message text must never select a film.
export function videoCards(messages) {
  const cards=[];
  for(const [turn,m] of (messages||[]).entries()) {
    if(m?.role!=='assistant'||!Array.isArray(m.items))continue;
    for(const item of m.items) {
      const card=item?.metadata?.kind==='entry-card'&&item.content;
      const id=card?.entryId==='main'&&card.params?.videoId;
      if(typeof id!=='string'||!/^[0-9a-f]{32}$/.test(id))continue;
      const event=JSON.stringify([m.requestId||m.id||m.runId||turn,card.cardId||item.id||id,id]);
      cards.push({id,event});
    }
  }
  return cards;
}
export function videoReferences(messages) {
  return [...new Set(videoCards(messages).map(card=>card.id))];
}
