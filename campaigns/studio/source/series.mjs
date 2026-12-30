import {createHash} from 'node:crypto';
import {episodes} from './episodes.mjs';
import {phase} from './composer.mjs';
import {storedBrief} from '../../../studio/showcase.mjs';

export const collectionName='Studio · 功能宣传片';
export const series='steamharness-studio';
export const captions=['搜到记录，继续上次的任务','说出需求，动手搭建项目','更换参数，并行运行','同一块看板，预览多种尺寸','在对话里看片、打开原作','跟着节点，找到错误','搜到消息，回到原会话','把做好的工具交给更多人'];
const cuts=['找回上次的任务','用对话搭建工具','并行生成周报','预览不同屏幕','从一句话到成片','定位失败节点','找回聊天中的决定','打包与导入项目'];
const shared={series,style:'showcase',format:'wide',music:'on',width:1920,height:1080};
const scene=(at,title,line)=>({at,title,line});
const record=(key,fields)=>({
  key,
  id:createHash('sha256').update(series+'-promo-v1/'+(fields.format==='tall'?'portrait/':'')+key).digest('hex').slice(0,32),
  brief:storedBrief({...shared,...fields})
});
export const films=[
  record('overview',{
    part:0,topic:'总览',originalTitle:'00 总览 · 30 秒看 Studio',theme:'dark',seconds:30,
    scenes:[scene(0,'SteamHarness Studio','从一个想法，到一件好用的工具'),
      ...episodes.map(({name},i)=>scene(3*(i+1),name,captions[i]))]
  }),
  ...episodes.map((ep,i)=>record(ep.id,{
    part:i+1,topic:ep.name,originalTitle:ep.number+' '+ep.name+' · '+cuts[i],
    theme:ep.tone==='day'?'light':'dark',seconds:phase.end,
    scenes:[scene(0,ep.heading.join('，'),ep.hook),scene(phase.action,ep.action,ep.actionLine),scene(phase.result,ep.result,ep.resultLine)]
  }))
];

export const vertical=films.map(({key,brief})=>record(key,{
  ...brief,format:'tall',width:1080,height:1920,originalTitle:brief.originalTitle+' · 竖屏'
}));

// Keep the music-only and narrated sequences independently selectable on the board.
export function edition(portrait,narrated=false) {
  if (narrated) {
    const original=edition(portrait);
    return {
      ...original,kit:original.kit+'-Narrated',
      collectionName:portrait?'Studio · 竖屏解说版':'Studio · 横屏解说版',
      films:original.films.map(({key,id,brief})=>({
        key,id:createHash('sha256').update('narrated-zh-v1/'+id).digest('hex').slice(0,32),
        brief:storedBrief({...brief,series:'steamharness-studio-narrated',originalTitle:brief.originalTitle+' · 中文解说'})
      }))
    };
  }
  return portrait
    ? {films:vertical,collectionName:'Studio · 竖屏宣传片',color:'mobile',kit:'SteamHarness-Studio-Vertical'}
    : {films,collectionName,color:'studio',kit:'SteamHarness-Studio'};
}
