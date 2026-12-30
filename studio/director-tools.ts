import { createHash } from 'node:crypto';
import type { AgentInput, AgentTool, NodeContext } from 'steamharness';
import { asFields, normalizeBrief } from './brief.mjs';
import { videoId } from './library.mjs';
import type { directorPreview } from './preview-context.mjs';

const rendering=new WeakMap<NodeContext['conversation'],Set<string>>();

type Inputs = Record<string,unknown>;
type Info = {id:string; title:string; seconds:number; width:number; height:number; path:string};
const field = (description:string,maxLength:number) => ({type:'string',description,maxLength});
const choice = (...values:string[])=>({type:'string',enum:values});
const schema = (properties:Inputs) => ({
  type:'object',properties,required:Object.keys(properties),additionalProperties:false
}) as unknown as AgentTool['parameters'];
const result = (data:unknown, failed=false) => ({
  content:[{type:'text' as const,text:JSON.stringify(data)}],details:{},isError:failed
});
const renderSchema = schema({
  opening:field('第一幕片名，建议 4 至 8 个字',14),openingLine:field('一句开场文案',30),
  middle:field('第二幕短标题',14),middleLine:field('第二幕具体细节',30),
  ending:field('第三幕短标题',14),endingLine:field('收尾文案',30),
  style:choice('cinema','fluid','pulse'),theme:choice('dark','light'),format:choice('wide','tall'),
  seconds:{type:'integer',enum:[6,9,12,15,18,24,30]},music:choice('on','off')
});

export function directorTools(context:NodeContext,input:AgentInput & {choices:Record<string,string>;preview:Awaited<ReturnType<typeof directorPreview>>}):AgentTool[] {
  const library = context.entries.kanban('main');
  const engine = context.entries.workflow('films');
  async function show(id:string) {
    const film = await library.call('videos.get',{id:videoId(id)}) as Info;
    if (film.id !== id) throw new Error('作品编号不一致。');
    await context.ui.present(library,{title:film.title, cardId:'film:'+id,params:{videoId:id}});
    // Review notes, tags, collection membership and past working states stay in the library.
    return {id:film.id,title:film.title,seconds:film.seconds,width:film.width,height:film.height,path:film.path};
  }
  return [
    {
      name:'get_current_video',label:'读取当前预览',replay:'safe',
      description:'读取本轮开始时，这条原生对话实际同步的当前预览影片。用户问选中了哪部，或用「这部」「右边那条」指代影片时调用。不修改选片。',
      parameters:schema({}),
      async execute(_id,_args,signal) { signal?.throwIfAborted();return result(input.preview); }
    },
    {
      name:'create_video',label:'制作三幕短片',replay:'never',
      description:'用户要求生成视频时才调用。按三幕文案制作一部原创动态排版 MP4，等待渲染完成并在对话里附上对应的看板预览。',
      parameters:renderSchema,
      async execute(callId,params,signal) {
        if (input.permissionPolicy==='read-only'||input.agent==='plan') return result({status:'read_only',message:'当前模式无法创建作品。'},true);
        const id = createHash('sha256').update(JSON.stringify([context.projectId,context.entryId,
          context.conversation.conversationId,input.requestId || callId])).digest('hex').slice(0,32);
        const key='director.render:'+id;
        const alreadySubmitted=()=>result({status:'already_submitted',message:'请查看本轮已有任务，勿重复提交。'},true);
        let active=rendering.get(context.conversation);
        if (!active) rendering.set(context.conversation,active=new Set());
        if (active.has(key)) return alreadySubmitted();
        active.add(key);
        try {
          if ((await context.conversation.getValue()).values[key]===true) return alreadySubmitted();
          const brief=normalizeBrief({...params as Inputs,...input.choices});
          signal?.throwIfAborted();
          // Core can rebuild tools mid-session. Keep the guard in the conversation,
          // including uncertain submissions; the Workflow request ID is also stable.
          await context.conversation.setValue(key,true);
          const run=await engine.start('render',{...asFields(brief),job:id},{title:brief.scenes[0].title,requestId:'film-'+id});
          try {
            const final=await run.wait({signal});
            if (final.status!=='success') {
              await context.ui.present(run,{title:'检查视频任务'});
              return result({status:final.status,runId:run.id,error:final.error || final.pendingInput?.title},true);
            }
            const saved=await show(id);
            return result({status:'success',runId:run.id,film:saved});
          } finally { run.dispose(); }
        } finally { active.delete(key); }
      }
    },
    {
      name:'list_videos',label:'查询本地作品库',description:'按片名、字幕、标签或合集名查询近期作品。query 留空可列出最近的作品。默认不含归档。',
      parameters:schema({query:field('可留空的关键词',60),filter:choice('active','favorite','archived','all')}),
      async execute(_,args) {
        const {query,filter}=args as {query:string;filter:string};
        const found=await library.call('videos.list',{query,filter,limit:12}) as {records:Info[];total:number};
        return result({total:found.total,items:found.records.map(({id,title,seconds,width,height})=>({id,title,seconds,width,height}))});
      }
    },
    {
      name:'show_video',label:'预览指定成片',description:'传入查询结果中的作品编号，打开已有成片的看板预览。',
      parameters:schema({id:{type:'string',pattern:'^[a-f0-9]{32}$'}}),
      async execute(_,args) { return result({status:'success',film:await show((args as {id:string}).id)}); }
    }
  ];
}
