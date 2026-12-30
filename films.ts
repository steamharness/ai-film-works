import type { RuntimeApi } from 'steamharness/runtime-api';
import type { NodeContext } from 'steamharness';
import { catalog, detail, manage, playback, newId, organize } from './studio/library.mjs';
import { render } from './studio/render.mjs';
import { savePreviewContext } from './studio/preview-context.mjs';

declare const steamharness: RuntimeApi;

interface Input {
  errCode: number;
  errMessage: string;
  values: Record<string,string>;
}
const request = (params: Record<string,unknown>): Input => ({
  errCode:0, errMessage:'',
  values:Object.fromEntries(Object.entries(params).filter(([,v])=>v!=null).map(([k,v])=>[k,String(v)]))
});
function root(context:NodeContext) {
  const directory = context.runtimeInfo?.project.directory;
  if (!directory) throw new Error('缺少项目目录，请在 SteamHarness 中打开项目。');
  return directory;
}
const makeFilm = steamharness.defineProject({
  name:'renderFilm',
  async run({values}:Input,context) {
    const id = values.job || newId();
    const film = await render(root(context), values, { id, signal:context.abortSignal });
    const host = context.runtimeInfo?.host?.kind;
    if (host==='studio' || host==='cli-web') {
      await context.ui.present(context.entries.kanban('main'),{
        title:film.title,cardId:'film:'+film.id,params:{videoId:film.id}
      }).catch(()=>{}); // A closed preview must not invalidate an already published film.
    }
    return steamharness.createOutputPayload({items:[{
      id:'movie', title:film.title,contentType:'text',
      content:`《${film.title}》已保存，${film.width} × ${film.height}，${film.seconds} 秒。\n${film.path}`,
      metadata:{videoId:film.id}
    }]});
  }
});

const listFilms = steamharness.defineProject({
  name:'listFilms',
  async run({values:v}:Input, context) {
    const output=await catalog(root(context),{
      posters:v.posters==='yes',offset:Number(v.offset || 0),limit:Number(v.limit || 16),
      filter:v.filter || 'active',query:v.query || ''
    });
    return {errCode:0,errMessage:'',records:output.items,total:output.total,damaged:output.damaged,counts:output.counts,
      revision:output.revision,collections:output.collections,undoLabel:output.undoLabel};
  }
});
const describeFilm = steamharness.defineProject({
  name:'describeFilm',
  async run({values}:Input,context) {
    return {errCode:0,errMessage:'',...await detail(root(context),values.id)};
  }
});
const readFilm = steamharness.defineProject({
  name:'readFilm',
  async run({values}:Input,context) {
    return {errCode:0,errMessage:'',...await playback(root(context),values.id)};
  }
});
const oneFilm = steamharness.defineProject({
  name:'organize',
  async run({values:v}:Input,context) {
    return {errCode:0,errMessage:'',...await manage(root(context),v.id,v.change,v.name)};
  }
});

const organizeFilms = steamharness.defineProject({
  name:'organizeFilms',
  async run({values}:Input,context) {
    const raw=values.command;
    if(!raw || raw.length>65536) throw new Error('请从 AI 作品库选择作品。');
    context.abortSignal?.throwIfAborted();
    const result=await organize(root(context),JSON.parse(raw));
    return {errCode:0,errMessage:'',...result};
  }
});

const syncDirectorPreview=steamharness.defineProject({
  name:'syncDirectorPreview',
  async run({values}:Input,context) {
    if(context.entries.caller?.entryId!=='main')throw new Error('只能从 AI 作品库同步选片。');
    const {session,view,video}=values;
    const receipt=await savePreviewContext(root(context),{session,view,video,signal:context.abortSignal});
    return {errCode:0,errMessage:'',...receipt};
  }
});

export const executor=steamharness.defineExecutor({
  projectType:'workflow', defaultEntrypoint:'render',
  entrypoints:[
    steamharness.defineEntrypoint({
      id:'render',title:'制作视频',description:'按三幕脚本用 HyperFrames 在本机生成短片和预览。',workflow:makeFilm,
      params:[
        {name:'opening',flag:'--opening',type:'string',label:'片名 · 第一幕',required:true,defaultValue:'山海之间'},
        {name:'openingLine',flag:'--opening-line',type:'string',label:'开场字幕'},
        {name:'middle',flag:'--middle',type:'string',label:'第二幕标题',required:true,defaultValue:'风起时'},
        {name:'middleLine',flag:'--middle-line',type:'string',label:'第二幕字幕'},
        {name:'ending',flag:'--ending',type:'string',label:'第三幕标题',required:true,defaultValue:'向晚而行'},
        {name:'endingLine',flag:'--ending-line',type:'string',label:'收尾字幕'},
        {name:'style',flag:'--style',type:'string',control:'select',label:'视觉风格',defaultValue:'cinema',options:[
          {value:'cinema',label:'电影感'},{value:'fluid',label:'轻快产品'},{value:'pulse',label:'强节奏宣传'}]},
        {name:'theme',flag:'--theme',type:'string',control:'select',label:'画布',defaultValue:'dark',options:[
          {value:'dark',label:'深色'},{value:'light',label:'浅色'}]},
        {name:'format',flag:'--format',type:'string',control:'select',label:'画幅',defaultValue:'wide',options:[
          {value:'wide',label:'横屏 16∶9'},{value:'tall',label:'竖屏 9∶16'}]},
        {name:'seconds',flag:'--seconds',type:'string',control:'select',label:'片长',defaultValue:'12',options:[
          {value:'6',label:'6 秒'},{value:'9',label:'9 秒'},{value:'12',label:'12 秒'},{value:'15',label:'15 秒'},
          {value:'18',label:'18 秒'},{value:'24',label:'24 秒'},{value:'30',label:'30 秒'}]},
        {name:'music',flag:'--music',type:'string',control:'select',label:'配乐',defaultValue:'on',options:[
          {value:'on',label:'自动配乐'},{value:'off',label:'静音'}]},
        {kind:'auxiliary',id:'tracking',label:'任务标识',fields:[
          {name:'job',flag:'--job',type:'string',label:'去重编号（通常留空）'},
          {name:'parentId',flag:'--parent-id',type:'string',label:'来源作品编号（由看板填写）'}]}
      ],
      createInput:({paramValues})=>request(paramValues)
    }),
    steamharness.defineEntrypoint({
      id:'preview-context',title:'同步导演选片',description:'AI 作品库更新当前视频的短期会话引用。',workflow:syncDirectorPreview,
      params:[
        {name:'session',flag:'--session',type:'string',required:true},
        {name:'view',flag:'--view',type:'string',required:true},
        {name:'video',flag:'--video',type:'string',required:true}
      ],
      createInput:({paramValues})=>request(paramValues)
    }),
    steamharness.defineEntrypoint({
      id:'catalog',title:'查询作品库',readOnly:true,workflow:listFilms,
      params:[
        {name:'filter',flag:'--filter',type:'string',label:'范围',defaultValue:'active',options:[
          {value:'active',label:'作品库'},{value:'favorite',label:'收藏'},{value:'archived',label:'归档'},{value:'all',label:'含归档'}]},
        {name:'query',flag:'--query',type:'string',label:'关键词'},
        {name:'offset',flag:'--offset',type:'number',label:'起始位置',defaultValue:'0'},
        {name:'limit',flag:'--limit',type:'number',label:'每页数量',defaultValue:'16'},
        {name:'posters',flag:'--posters',type:'string',label:'附带封面',defaultValue:'no',options:[{value:'no',label:'否'},{value:'yes',label:'是'}]}
      ],
      createInput:({paramValues})=>request(paramValues)
    }),
    steamharness.defineEntrypoint({
      id:'detail',title:'查看分镜',readOnly:true,workflow:describeFilm,
      params:[{name:'id',flag:'--id',type:'string',label:'作品编号',required:true}],
      createInput:({paramValues})=>request(paramValues)
    }),
    steamharness.defineEntrypoint({
      id:'playback',title:'读取预览',readOnly:true,workflow:readFilm,
      params:[{name:'id',flag:'--id',type:'string',label:'作品编号',required:true}],
      createInput:({paramValues})=>request(paramValues)
    }),
    steamharness.defineEntrypoint({
      id:'organize',title:'批量整理与导出',description:'由 AI 作品库提交包含作品编号和资料版本的整理请求。',workflow:organizeFilms,
      params:[{name:'command',flag:'--command',type:'string',control:'textarea',label:'整理请求',required:true}],
      createInput:({paramValues})=>request(paramValues)
    }),
    steamharness.defineEntrypoint({
      id:'manage',title:'整理作品',workflow:oneFilm,
      params:[
        {name:'id',flag:'--id',type:'string',label:'作品编号',required:true},
        {name:'change',flag:'--change',type:'string',label:'操作',required:true,options:[
          {value:'favorite',label:'收藏'},{value:'unfavorite',label:'取消收藏'},{value:'archive',label:'归档'},
          {value:'restore',label:'恢复'},{value:'rename',label:'重命名'}]},
        {name:'name',flag:'--name',type:'string',label:'新名称'}
      ],
      createInput:({paramValues})=>request(paramValues)
    })
  ]
});
