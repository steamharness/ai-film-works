// Vector redraws of Studio interactions with fictional project and team data.
const shapes={
  bot:'<path d="M12 8V4H8M2 14h2m16 0h2m-7-1v2m-6-2v2"/><rect x="4" y="8" width="16" height="12" rx="3"/>',
  flow:'<rect x="2" y="4" width="7" height="7" rx="1.5"/><rect x="15" y="13" width="7" height="7" rx="1.5"/><path d="M6 11v4a2 2 0 0 0 2 2h7"/>',
  board:'<rect x="3" y="3.5" width="18" height="17" rx="2"/><path d="M9 4v16M15 4v12M4 10h5m6 1h6"/>',
  chat:'<path d="M21 15.5a3 3 0 0 1-3 3H9L3 22V5.5a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3Z"/><path d="M7 9h10M7 13h6"/>',
  search:'<circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/>',
  plus:'<path d="M5 12h14M12 5v14"/>',
  grid:'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7h-7zM14 14h7v7h-7z"/>',
  folder:'<path d="M2 6a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2ZM3 10h18"/>',
  store:'<path d="m3 11 2-8h14l2 8q-2 4-6 0-3 4-6 0-3 4-6 0Zm2 2v8h14v-8M10 21v-5h4v5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  bell:'<path d="M6 10a6 6 0 0 1 12 0l2 7H4zM10 21h4"/>',
  pin:'<path d="m4 14 7-4 1-5 7-2 2 2-1 6-6 2-4 7zm3 3-5 5"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M5 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2"/>',
  check:'<path d="M4 12l5 5L20 6"/>',
  down:'<path d="m5 9 7 7 7-7"/>',next:'<path d="m9 5 7 7-7 7"/>',
  arrow:'<path d="M3 12h17m-7-7 7 7-7 7"/>',
  send:'<path d="M12 21V3m-8 8 8-8 8 8"/>',
  play:'<path d="M6 4.2 20 12 6 19.8Z" stroke-linejoin="round" fill="currentColor"/>',
  panel:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M9 4v16"/>',
  phone:'<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 19h2"/>',
  tablet:'<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M11 19h2"/>',
  card:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M3 10h18M6 14h5"/>',
  expand:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6"/>',
  fail:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3h.01"/>',
  file:'<path d="M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h4"/>',
  approve:'<path d="M12 2 4 5v6q0 6 8 11 8-5 8-11V5zM8 11l3 3 5-6"/>',
  box:'<path d="m12 2 9 5v10l-9 5-9-5V7zm-9 5 9 5 9-5M12 12v10M7 5l9 5"/>',
  download:'<path d="M12 2v13m-5-5 5 5 5-5M4 15v5h16v-5"/>',
  graph:'<path d="M4 20V9m8 11V3m8 17v-6"/>',
  flag:'<path d="M5 22V4m0 0q4-3 8 0t7 0v10q-3 3-7 0t-8 0"/>',
};
export const icon=(key,extra='')=>`<svg aria-hidden="true" class="ico ${extra}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.85">${shapes[key]}</svg>`;
const logo=()=>'<img class="mark" src="mark.svg" alt="">';
const tile=(key,tint='blue')=>`<span class="tile ${tint}">${icon(key)}</span>`;
const pill=(copy,kind='green',sym='check')=>`<span class="pill ${kind}">${icon(sym)}${copy}</span>`;
const button=(text,id,extra='')=>`<span class="button ${extra}" ${id?'data-tap="'+id+'"':''}>${text}</span>`;
const enter=(at,dir='u')=>`data-in="${at} ${dir}"`;
const type=text=>`<span class="typing" data-type>${text}</span>`;
const input=(text,at=.71)=>`<div class="finder" ${enter(at,'z')}>${icon('search')}${type(text)}</div>`;
const row=(sym,tint,text,info,at,tap='')=>`<div class="dataRow" ${enter(at,'l')} ${tap?'data-tap="'+tap+'"':''}>${tile(sym,tint)}<strong>${text}</strong><small>${info}</small>${icon('next','minor')}</div>`;
const cue=`<div class="pointer" data-layout-ignore>
 <div class="tap-wave"></div>
 <svg viewBox="0 0 52 60"><path d="M6 5L46 33 27 36 16 52Z" fill="#06152B" stroke="#ffffff" stroke-width="4" stroke-linejoin="round"/></svg>
</div>`;
function nav(tab) {
  const links=[['plus','新任务'],['store','商店'],['box','仓库'],['chat','协作']];
  return `<aside class="sidebar">${links.map(([key,name])=>`<div class="nav ${tab===key?'current':''}">${icon(key)}${name}</div>`).join('')}<hr><small>工作台项目</small>
  <div class="nav ${tab==='bot'?'current':''}">${icon('bot')}发布助手</div>
  <div class="nav ${tab==='flow'?'current':''}">${icon('flow')}区域周报</div>
  <div class="nav ${tab==='board'?'current':''}">${icon('board')}报名看板</div></aside>`;
}
function windowUI(label,tab,inside,extra='') {
  return `<div class="app ${extra}" ${enter(.31,'p')}>
    <div class="appbar">${logo()}<b>SteamHarness Studio</b><i></i>${icon('next')}<span>${label}</span><div class="push"></div>${icon('search')}${icon('bell')}${icon('panel')}</div>
    <div class="appbody">${tab?nav(tab):''}<div class="frame">${inside}</div></div></div>`;
}
const h=(key,tint,name,right='',at=.58)=>`<div class="heading" ${enter(at,'l')}>${tile(key,tint)}<b>${name}</b><div class="push"></div>${right}</div>`;
const chat=(text,name,at,who='bot',tail='')=>`<div class="msg ${who==='me'?'mine':''}" ${enter(at,who==='me'?'r':'l')}>${tile(who==='me'?'user':who,who==='me'?'purple':'green')}<div class="msgbody"><small>${name}</small><div class="bubble">${text}</div>${tail}</div></div>`;
function bars(data,highlight=0) {
  return `<div class="bars" data-bars data-layout-ignore>${data.map((v,i)=>`<i style="height:${v}%" class="${i===highlight?'lit':''}"></i>`).join('')}</div>`;
}
function graphPanel() {
  return `<div class="chart" ${enter(1.34,'z')}><div class="chartTop"><b>近 7 天报名趋势</b><small>新增人数</small></div>${bars([25,38,54,43,62,88,100],6)}
  <div class="bar-keys">${['周一','周二','周三','周四','周五','周六','周日'].map(d=>'<span>'+d+'</span>').join('')}</div></div>`;
}
function count(n,description,delay=1){
  return `<div class="countBlock" ${enter(delay,'u')}><small>${description}</small><strong><span data-count="${n}">${n}</span></strong></div>`;
}
const checkRow=(name,t,sub='已完成')=>`<div class="itemLine" ${enter(t,'l')}><span class="yes">${icon('check')}</span><span>${name}</span><div class="push"></div><small>${sub}</small></div>`;
const choose=(text,value,at)=>`<div class="formRow" ${enter(at,'u')}><small>${text}</small><div class="select">${value}${icon('down')}</div></div>`;
const progress=(name,color,at,percent)=>`<div class="running" ${enter(at,'r')}>${tile('flow',color)}<div><div class="runTitle"><b>${name}</b><small>运行中</small></div><div class="track"><i data-grow style="width:${percent}%"></i></div></div></div>`;
const groupHeading=`<div class="groupTitle">${icon('chat')}产品小组<span>群聊</span></div>`;

const screens={
  desk:[
    ()=>windowUI('工作台','plus',`<div class="searchSheet">
      ${input('春日上新')}
      <div class="searchLabels" ${enter(1.21,'d')}><b>全部</b><span>项目</span><span>对话</span><span>消息</span><span>运行</span></div>
      ${row('folder','gold','春日上新','项目',1.64)}
      ${row('bot','green','春日上新 · 发布清单','昨天的对话',1.92,3.74)}
      ${row('flow','blue','春日上新 · 素材检查','运行记录',2.21)}
    </div>`),
    ()=>windowUI('工作台  /  发布助手','bot',`
      ${h('bot','green','春日上新 · 发布清单',pill('已固定','blue','pin'))}
      <div class="miniReport" ${enter(.89,'u')}><div class="reportHead">${icon('file')}发布前的准备<div class="push"></div><small>昨天  16:45</small></div>
      ${checkRow('确认海报文案',1.18)}${checkRow('核对商品链接',1.42)}
      <div class="itemLine" ${enter(1.65,'l')}><span class="unchecked"></span><b>排定推送时间</b><div class="push"></div>${pill('待处理','gold','clock')}</div></div>
      <div class="composeLine" ${enter(2.03,'z')}>${type('接下来，安排周五的推送。')}<div class="push"></div>${icon('send')}</div>`)
  ],
  bot:[
    ()=>windowUI('steamharness 助手',null,`<div class="chatFrame">
      ${h('bot','green','steamharness 助手',pill('活动报名','blue','folder'))}
      ${chat('把报名表做成一块看板，按渠道统计人数。','我',.94,'me')}
      ${chat('我会先核对表头，再生成看板。','steamharness 助手',2.1,'bot',`<div class="toolReceipt" ${enter(2.94,'u')}>${icon('file')}报名表.csv<span>已读取</span></div>`)}
      </div>`),
    ()=>windowUI('steamharness 助手',null,`<div class="splitUI approvalGrid">
      <div class="approval" ${enter(.55,'l')}><div class="heading">${tile('approve','purple')}<b>写入文件</b></div>
      <div class="codeLine">活动报名 / index.html</div><p>为报名看板创建页面文件。</p>
      <div class="actions">${button('拒绝',null,'outline')}${button('允许本次',1.72)}</div></div>
      <div class="mockBoard" ${enter(2.02,'r')}><div class="heading">${tile('board','blue')}<b>报名看板</b></div>
        ${[['社群',63],['公众号',38],['线下',25]].map(([text,n],i)=>`<div class="channel" ${enter(2.25+i*.14,'l')}><span>${text}</span><div class="track"><i data-grow style="width:${Math.round(n/63*100)}%"></i></div><b>${n}</b></div>`).join('')}</div>
    </div>`)
  ],
  flow:[
    ()=>windowUI('区域周报',null,`<div class="splitUI flowGrid">
      <div class="runForm">${h('flow','blue','生成周报')}
      ${choose('统计周期','本周',.89)}${choose('区域','华南',1.12)}
      ${button(icon('play')+' 运行',2.17)}</div>
      <div class="runQueue"><div class="queueTitle">运行记录</div>
      ${progress('华东周报','purple',.94,84)}${progress('华南周报','blue',2.57,57)}
      <div class="runHint" ${enter(3.08,'u')}>${icon('clock')}两次运行进行中</div></div></div>`),
    ()=>windowUI('区域周报',null,`<div class="splitUI resultsGrid">
      <div class="history" ${enter(.66,'l')}><strong>运行记录</strong>
      <div class="historyEntry chosen">${icon('check')}华东周报<small>已完成</small></div>
      <div class="historyEntry">${icon('clock')}华南周报<small>运行中</small></div></div>
      <div class="reportView">
      ${h('flow','purple','华东周报',pill('已完成'))}
      <div class="tabs"><b>结果</b> 流程　日志</div>
      <div class="reportNumbers">${count(36,'本周订单',1.1)}${count(8,'新增客户',1.38)}${bars([18,39,28,72,52,94,100],6)}</div>
      </div></div>`)
  ],
  board:[
    ()=>windowUI('报名看板',null,`<div class="boardDemo">
      ${h('board','blue','周末市集 · 报名看板',`<div class="sizeRail">${['expand','phone','tablet','card'].map((key,i)=>`<span ${i===1?'data-tap="3.74"':''}>${icon(key)}</span>`).join('')}</div>`)}
      <div class="boardNumbers">
        <div class="bigNumber" ${enter(.92,'l')}><span>已报名人数</span><strong data-count="126">126</strong><div class="track"><i data-grow style="width:78.75%"></i></div><small>总名额 160 人</small></div>
        ${graphPanel()}
      </div>
    </div>`),
    ()=>`<div class="devices">
      ${[['phone','手机','narrow'],['tablet','平板','medium'],['card','卡片','mini']].map(([key,title,shape],i)=>`<div class="device ${shape}" ${enter(.62+.31*i,'p')}>
      <div class="mock-screen"><div class="count-label">市集报名</div><strong>126<small> / 160</small></strong>
      ${bars([25,38,54,43,62,88,100],6)}</div>
      <div class="caption">${icon(key)}${title}</div></div>`).join('')}
    </div>`
  ],
  link:[
    ()=>windowUI('光序片场  /  项目示例',null,`<div class="links">
      ${chat('为河岸音乐节做一条 6 秒竖屏预告。','我',.66,'me')}
      <div class="handoff">
      ${[['bot','green','视频导演','编写分镜'],['flow','purple','视频工坊','渲染视频'],['board','blue','成片看板','预览作品']].map(([key,c,name,label],i)=>`${i?'<div class="pipe" data-in="'+(1.46+i*.69)+' l"><i data-grow></i>'+icon('arrow')+'</div>':''}<div class="node" ${enter(1.51+i*.74,'z')}>${tile(key,c)}<b>${name}</b><small>${label}</small></div>`).join('')}</div>
      </div>`),
    ()=>windowUI('光序片场  /  项目示例',null,`<div class="delivery">
       <div class="story">${h('bot','green','视频导演')}
       <h3 ${enter(.89,'u')}>《节拍入夜》已完成</h3>
       <p ${enter(1.19,'l')}>6 秒　·　竖屏　·　有配乐</p>
       <div class="resultLink" ${enter(1.68,'z')}>${icon('board')}成片看板 ${icon('next')}</div></div>
       <div class="videoSlot" data-layout-ignore></div>
     </div>`,'deliveryWindow')
  ],
  trace:[
    ()=>windowUI('活动报名  /  执行轨迹',null,`<div class="traceDemo">
      ${h('flow','blue','统计报名渠道',pill('运行失败','red','fail'))}
      <div class="traceRows">
      ${[['打开报名表','0.4 s',20],['读取表头','0.2 s',14],['匹配城市','0.3 s',18]].map(([name,time,w],i)=>`<div class="traceRow ${i===2?'error':''}" ${enter(.95+i*.64,'u')} ${i===2?'data-tap="3.57"':''}>${icon(i===2?'fail':'check')}<b>${name}</b><div class="gantt"><i data-grow style="width:${w}%;margin-left:${[0,23,40][i]}%"></i></div><small>${time}</small></div>`).join('')}
      </div></div>`),
    ()=>windowUI('执行轨迹  /  匹配城市',null,`<div class="traceDetails">
      ${h('fail','red','匹配城市',pill('错误','red','fail'))}
      <div class="logBox" ${enter(.94,'u')}><small>输入　/　报名表.csv</small>
      <div class="tableRow"><b>姓名</b><b>报名渠道</b><b class="badCol">城市名</b></div>
      <div class="tableRow"><span>小林</span><span>社群</span><span>上海</span></div></div>
      <div class="errorLog" ${enter(1.61,'l')}>${icon('fail')}错误日志<span>找不到列「城市」</span></div>
      </div>`)
  ],
  team:[
    ()=>windowUI('协作','chat',`<div class="searchSheet teamSearch">
      ${input('彩排')}
      <div class="tabs searchTabs" ${enter(1.06,'u')}>联系人　群聊　<b>聊天记录</b>　收藏</div>
      <div class="selectors" ${enter(1.5,'u')}>${button('林溪 '+icon('down'),1.96,'outline')}${button('本周 '+icon('down'),null,'outline')}</div>
      <div class="matched" ${enter(2.49,'p')} data-tap="4.1">${tile('chat','green')}<div><b>产品小组</b><p>林溪　周五下午三点，在蓝厅<em>彩排</em>。</p></div>${icon('next')}</div>
      </div>`),
    ()=>windowUI('协作  /  产品小组','chat',`<div class="thread">
      ${groupHeading}
      ${chat('发布会前，我们在哪里碰面？','小姚',.72,'user')}
      ${chat('周五下午三点，在蓝厅彩排。','林溪',1.22,'user')}
      <div class="composeLine" ${enter(1.94,'z')}>${type('收到，我带上新版演示。')}<div class="push"></div>${icon('send')}</div>
      </div>`)
  ],
  store:[
    ()=>windowUI('活动报名  /  本地打包',null,`<div class="pack">
      <div class="bundleInputs">
      ${[['bot','green','报名助手'],['flow','purple','报名统计'],['board','blue','报名看板']].map(([key,color,name],i)=>`<div ${enter(.82+i*.34,'l')}>${tile(key,color)}<b>${name}</b>${icon('check')}</div>`).join('')}</div>
      <div class="bundleArrow" ${enter(1.94,'l')}>${icon('arrow')}</div>
      <div class="bundleFile" ${enter(2.21,'z')}>${tile('box','purple')}<b>活动报名</b><span>v1.0.0　·　项目归档</span>${pill('打包完成')}</div></div>`),
    ()=>windowUI('商店','store',`<div class="storeListing">
      <div class="storeBanner" ${enter(.57,'z')}>${icon('flag')}<div><b>活动报名</b><small>市集活动工具</small></div>
      <div class="storeLines" data-layout-ignore>${[1,2,3,4,5].map(i=>'<i style="height:'+(50+i*28)+'px"></i>').join('')}</div></div>
      <div class="listingRow" ${enter(1.05,'l')}><div><b>活动报名</b><p>Bot　·　工作流　·　看板</p></div>${button(icon('download')+' 导入项目',1.94)}</div>
      <div class="saved" ${enter(2.44,'u')}>${icon('check')}已加入项目仓库</div></div>`)
  ]
};

export function demo(ep,index) {
  const copy=index===0?ep.action:ep.result;
  const line=index===0?ep.actionLine:ep.resultLine;
  const ui=screens[ep.id][index]();
  return `<section class="scene demo ${index?'result':'action'}" id="part${index+2}">
    <div class="scene-content">
      <div class="demo-head">
        <div class="copy"><h2 ${enter(.13,'l')}>${copy}</h2><p ${enter(.28,'u')}>${line}</p></div>
        <div class="sequence" ${enter(.27,'z')}>${ep.name}<span></span>0${index+2} / 03</div>
      </div>
      <div class="workarea">${ui}</div>
      <div class="example" ${enter(.47,'u')}>界面示意　·　示例数据</div>
    </div>${ui.includes('data-tap=')?cue:''}
  </section>`;
}
