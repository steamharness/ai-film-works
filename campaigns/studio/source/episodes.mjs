// Three acts per cut: hook, an operation, then its visible result.
export const episodes=[
  {
    id:'desk', name:'工作台', en:'WORKBENCH', tone:'night', ink:'#75C8FF', color:'#327FFF', music:[50,57,62,66,69,73],
    heading:['上次做到哪','就从哪继续'], hook:'项目、对话和运行记录，随时找回。',
    action:'记得一个词，就能找到它', actionLine:'在工作台搜索项目、消息和运行记录。',
    result:'打开记录，接着做', resultLine:'固定常用项目，把进行中的任务留在手边。', cta:'把常用项目放进工作台'
  },
  {
    id:'bot',name:'Bot 助手',en:'ASSISTANT',tone:'day',ink:'#008074',color:'#13C4A9',music:[48,55,62,64,69,72],
    heading:['说出想法','搭个小工具'],hook:'从一段需求，开始你的第一个项目。',
    action:'你说需求，助手写代码', actionLine:'选好工作目录，把想做的事告诉助手。',
    result:'每次写入，心里有数',resultLine:'遇到审批，先核对工具和参数，再决定是否继续。',cta:'打开 steamharness 助手'
  },
  {
    id:'flow',name:'工作流',en:'WORKFLOW',tone:'night',ink:'#B6A1FF',color:'#8659F5',music:[49,56,61,64,68,71],
    heading:['一套流程','多路开跑'],hook:'换一组参数，再开一次运行。',
    action:'同一流程，同时跑两次',actionLine:'给同一个周报流程选两个不同的区域。',
    result:'每份结果，都有自己的记录',resultLine:'分别看进度、查结果，单独停止其中一次。',cta:'把重复工作做成 Workflow'
  },
  {
    id:'board',name:'看板',en:'KANBAN',tone:'day',ink:'#1559CB',color:'#187BEE',music:[53,60,64,67,72,77],
    heading:['一块看板','多种尺寸'],hook:'在桌面上，预览不同屏幕里的样子。',
    action:'给项目一个交互界面',actionLine:'用看板呈现报名进度、趋势和待办。',
    result:'从大屏到一张卡片',resultLine:'切换手机、平板和卡片预览，检查排版。',cta:'用看板展示项目成果'
  },
  {
    id:'link',name:'入口互调',en:'COMPOSITION',tone:'night',ink:'#FFAC73',color:'#F97933',music:[45,52,57,60,64,69],
    heading:['发出一句话','带回一部片'],hook:'看板、Bot 和工作流可以互相调用。',
    action:'在看板里，直接找导演',actionLine:'视频导演写分镜，工作流接手渲染。',
    result:'成片回到这条对话',resultLine:'卡片里直接播放，点标题打开对应的作品。',cta:'把三个入口放进同一个项目'
  },
  {
    id:'trace',name:'执行轨迹',en:'TRACE',tone:'day',ink:'#B23C39',color:'#EC5A4C',music:[50,57,60,64,67,74],
    heading:['哪一步出错','点开就知道'],hook:'沿着执行轨迹，找到问题发生的地方。',
    action:'从一次失败开始查',actionLine:'打开对应的运行记录，查看执行轨迹。',
    result:'输入和日志，放在一起看',resultLine:'选中出错的节点，核对输入、输出和错误信息。',cta:'打开 Trace，定位具体节点'
  },
  {
    id:'team',name:'团队协作',en:'COLLABORATION',tone:'night',ink:'#71E4CB',color:'#16BE9D',music:[48,55,60,67,69,76],
    heading:['聊过的决定','随时找回来'],hook:'消息、联系人和收藏，都可以搜索。',
    action:'从一条线索找起',actionLine:'搜聊天记录，再按发送人或日期缩小范围。',
    result:'时间和地点，一起找到了',resultLine:'回到原会话，连同前后的讨论一起看。',cta:'在协作页继续讨论'
  },
  {
    id:'store',name:'商店分享',en:'STORE',tone:'day',ink:'#5836C6',color:'#724EF6',music:[52,59,64,66,71,75],
    heading:['做好的工具','分享给别人'],hook:'把自己的项目，交到更多人手里。',
    action:'三个入口，打成一个包',actionLine:'同一个项目的 Bot、工作流和看板一起交付。',
    result:'审核通过，别人就能导入',resultLine:'从商店选择项目，导入 Studio 打开使用。',cta:'在 Store 分享你的项目'
  }
].map((e,i)=>({...e,number:String(i+1).padStart(2,'0'),bg:e.tone==='night'?'#091527':'#F1F5FA'}));
