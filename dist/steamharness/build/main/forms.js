import { renderStyles, themes, formats, music, states, covers, splitTags, commonTags, sizeLabel } from './model.js';
import { el, row, button, glyph, press, field, textbox, select, hint, openDialog, issue, chosenSummary } from './components.js';

function checkText(input,text) {
  const value=input.value.trim();
  if(!value) {input.focus();issue('请填写'+text+'。');}
  return value;
}
function tagEntry(films,initial=[],suggestions) {
  const list=el('div','tag-options');
  const input=textbox('标签',initial.join('，'),390);
  input.placeholder='例如 旅行，夏日，第一版';
  const update=()=>{
    const active=splitTags(input.value).map(v=>v.toLowerCase());
    for(const b of list.children)press(b,active.includes(b.dataset.tag.toLowerCase()));
  };
  for(const {tag} of (suggestions||commonTags(films)).slice(0,30)) {
    const b=button(tag,'hash',()=>{
      const values=splitTags(input.value),index=values.findIndex(v=>v.toLowerCase()===tag.toLowerCase());
      if(index>=0)values.splice(index,1);else values.push(tag);
      input.value=values.join('，');update();
    },'tag-choice');
    b.dataset.tag=tag;list.append(b);
  }
  update();input.oninput=update;
  const value=()=>{
    const result=splitTags(input.value);
    if(result.length>20 || result.some(t=>[...t].length>18 || t.includes('#')))issue('每部作品最多 20 个标签，单个标签不超过 18 字。');
    return result;
  };
  return {input,value,fields:[field('标签',input,'输入新标签或点选已有标签，用逗号分隔。'),list]};
}
function coverChoice(initial) {
  let color=initial;
  const group=el('div','covers');
  for(const [key,name] of Object.entries(covers)){
    const b=button(name,null,()=>{
      color=key;
      for(const el of group.children)press(el,el===b);
    },'cover-choice');
    b.dataset.color=key;
    b.style.backgroundImage='url("covers/'+key+'.webp")';
    b.append(glyph('check'));press(b,initial===key);group.append(b);
  }
  return {group,color:()=>color};
}

export function forms({state,commit,exported,renderVersion}) {
  const batch=items=>items.map(i=>i.id);
  function collection(group=null,items=[]) {
    const name=textbox('合集名称',group?.name||'',26);
    name.placeholder='输入合集名称';
    const art=coverChoice(group?.color||Object.keys(covers)[state.collections.length%6]);
    const rev=state.revision;
    openDialog(group?'编辑合集':'新建合集',[
      items.length?chosenSummary(items):null,field('合集名称',name),el('strong','field-title','选择封面'),art.group
    ],group?'保存':items.length?'新建并加入':'新建',async()=>{
      const title=checkText(name,'合集名称');
      if(state.collections.some(c=>c.id!==group?.id && c.name.toLowerCase()===title.toLowerCase()))issue('同名合集已存在，请换一个名称。');
      await commit({action:group?'editCollection':'create',name:title,color:art.color(),groupId:group?.id,ids:batch(items)},rev);
    },{focus:name});
  }
  function dissolve(group) {
    const rev=state.revision;
    openDialog('解散「'+group.name+'」？',[hint('只移除这个合集和归属关系。视频、标签、收藏及其他合集里的内容都会保留。')],'解散合集',
      async()=>{await commit({action:'deleteCollection',groupId:group.id},rev);},{danger:true});
  }
  function assign(items,remove=false,selectedId) {
    const rev=state.revision;
    const allowed=state.collections.filter(g=>!remove||items.some(f=>f.collectionIds.includes(g.id)));
    if(!allowed.length&&!remove)return collection(null,items);
    const options=Object.fromEntries(allowed.map(g=>[g.id,g.name+' · '+items.filter(f=>f.collectionIds.includes(g.id)).length+'/'+items.length+' 已加入']));
    const selector=select('目标合集',options,selectedId || allowed[0]?.id);
    openDialog(remove?'移出合集':'加入合集',[
      chosenSummary(items),field('目标合集',selector),
      remove?hint('只移除所选作品与该合集的关联。'):button('新建合集并加入','folderPlus',()=>collection(null,items),'text-button')
    ],remove?'移出':'加入',async()=>{
      if(!selector.value) issue('请选择一个合集。');
      await commit({action:remove?'remove':'assign',ids:batch(items),groupId:selector.value},rev);
    });
  }
  function tag(items,remove=false) {
    const rev=state.revision;
    const editor=tagEntry(state.items,[],remove?commonTags(items):undefined);
    openDialog(remove?'批量移除标签':'批量添加标签',[chosenSummary(items),...editor.fields],remove?'移除标签':'添加标签',async()=>{
      const tags=editor.value();
      if(!tags.length) issue('至少选择一个标签。');
      await commit({action:remove?'removeTags':'addTags',ids:batch(items),tags},rev);
    },{focus:editor.input});
  }
  function metadata(film) {
    const rev=state.revision;
    const name=textbox('作品名',film.title);
    const note=textbox('审片备注',film.note,500,true);
    note.placeholder='记录需要修改的镜头或交付要求';
    const status=select('审片状态',states,film.status);
    const tags=tagEntry(state.items,film.tags);
    const membership=el('div','member-list');
    const checks=state.collections.map(g=>{
      const input=el('input');input.type='checkbox';input.value=g.id;input.checked=film.collectionIds.includes(g.id);
      const line=el('label');line.append(input,el('span','',g.name));membership.append(line);
      return input;
    });
    if(!checks.length)membership.append(hint('可在作品库新建合集。'));
    openDialog('编辑作品资料',[
      row(field('作品名',name),field('审片状态',status)),
      el('strong','field-title','所属合集'),membership,...tags.fields,field('审片备注',note,'作品库中的名称和备注不会改变成片画面。')
    ],'保存资料',async()=>{
      await commit({action:'setInfo',ids:[film.id],name:checkText(name,'作品名'),tags:tags.value(),status:status.value,
        note:note.value,collectionIds:checks.filter(c=>c.checked).map(c=>c.value)},rev);
    },{focus:name,wide:true});
  }
  function rename(items) {
    const rev=state.revision;
    const single=items.length===1;
    const input=textbox(single?'作品名':'名称前缀',single?items[0].title:'',single?60:48);
    const preview=el('div','rename-preview');
    input.oninput=()=>{
      preview.replaceChildren();
      if(single)return;
      for (const [i,film] of items.slice(0,5).entries()) {
        const target=(input.value.trim()||'作品')+' '+String(i+1).padStart(Math.max(2,String(items.length).length),'0');
        preview.append(row(el('span','',film.title),glyph('right'),el('strong','',target)));
      }
      if(items.length>5)preview.append(hint('还有 '+(items.length-5)+' 部'));
    };
    input.oninput();
    openDialog(single?'重命名':'批量重命名',[chosenSummary(items),field(single?'作品名':'名称前缀',input),preview,
      hint('只更新作品名称，保留原片和分镜。'+(single?'':'按当前排序依次编号。'))],'保存',async()=>{
      await commit({action:single?'rename':'serial',ids:batch(items),name:checkText(input,single?'作品名':'名称前缀')},rev);
    },{focus:input});
  }
  function archive(items,restore=false) {
    const rev=state.revision;
    openDialog(restore?'恢复所选作品？':'移入归档？',[
      chosenSummary(items),hint(restore?'作品将恢复到原来的合集。':'已归档的作品仍可播放和恢复。收藏、标签和合集归属会保留。')
    ],restore?'恢复':'移入归档',async()=>{await commit({action:restore?'restore':'archive',ids:batch(items)},rev);});
  }
  function transfer(items) {
    const rev=state.revision;
    openDialog('导出 MP4 原片',[chosenSummary(items),
      hint('会在本项目的 videos/exports/ 下新建独立文件夹，复制 '+sizeLabel(items.reduce((sum,i)=>sum+i.bytes,0))+
        ' 原片，并同时生成带有分类和标签的 CSV 清单。原文件保持不变。')],'导出副本',async()=>{
      const result=await commit({action:'export',ids:batch(items)},rev);
      return ()=>exported(result);
    });
  }
  function version(film) {
    if(!Object.hasOwn(renderStyles,film.style))return;
    const wrap=el('div','shot-editor');
    const inputs={};
    for(const [i,key] of ['opening','middle','ending'].entries()) {
      const scene=film.scenes[i];
      const name=textbox('分镜 '+(i+1)+' 标题',scene.title,14);
      const text=textbox('分镜 '+(i+1)+' 字幕',scene.line,30);
      text.placeholder='可选字幕';
      inputs[key]=name;inputs[key+'Line']=text;
      const entry=row(el('b','',String(i+1).padStart(2,'0')),name,text);wrap.append(entry);
    }
    const opts=el('div','render-options');
    for(const [key,title,map] of [['style','风格',renderStyles],['theme','画布',themes],['format','画幅',formats],['music','音乐',music],
      ['seconds','片长',Object.fromEntries([6,9,12,15,18,24,30].map(t=>[t,t+' 秒']))]]) {
      const group=el('div','render-choice');
      group.setAttribute('role','group');
      group.setAttribute('aria-label',title);
      const choices=el('div','render-picks');
      const value=el('input');
      value.type='hidden';value.value=String(film[key]);
      inputs[key]=value;
      for(const [keyValue,labelText] of Object.entries(map)) {
        const b=button(labelText,null,()=>{
          value.value=keyValue;
          for(const item of choices.children) press(item,item===b);
        },'choice-btn');
        press(b,keyValue===value.value);
        choices.append(b);
      }
      group.append(el('strong','field-title',title),choices,value);
      opts.append(group);
    }
    openDialog('调整分镜',[hint('将《'+film.title+'》作为来源，在本机渲染独立版本。原片不变，无需模型调用。'),
      wrap,opts,hint('每幕标题最多 14 字，字幕最多 30 字。完成后可直接与原片同步对比。')],'生成新版本',async()=>{
      const values=Object.fromEntries(Object.entries(inputs).map(([key,input])=>[key,input.value.trim()]));
      for(const key of ['opening','middle','ending']) if(!values[key])issue('请为三幕都填写标题。');
      await renderVersion(film,values);
    },{wide:true});
  }
  return {collection,dissolve,assign,tag,metadata,rename,archive,transfer,version};
}
