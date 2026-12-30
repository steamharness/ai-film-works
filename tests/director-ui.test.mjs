import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sessionCopy,groupedSessions,videoReferences} from '../dist/steamharness/build/main/session-model.js';

test('conversation labels use a film title while preserving the full prompt and explicit renames',()=>{
  const title='请直接制作一支名为《潮汐来信》的 12 秒横屏短片，电影感，深色背景。';
  const row=sessionCopy({title});
  assert.equal(row.title,'潮汐来信');
  assert.equal(row.full,title);
  assert.equal(row.description,'12 秒横屏短片，电影感，深色背景。');
  assert.equal(sessionCopy({title:'《夜航》第二次审片'}).title,'《夜航》第二次审片');
  assert.equal(sessionCopy({title:'   '}).title,'新对话');
  assert.equal(sessionCopy({title:'用春天的颜色，来一次远行'}).title,'用春天的颜色，来一次远行');
});
test('grouping crosses month and year boundaries without changing the source or duplicating IDs',()=>{
  const time=new Date(2027,0,2,1,5).getTime(),day=86400000;
  const rows=[
    {conversationId:'b',title:'昨天',updatedAt:time-3*3600000},
    {conversationId:'e',title:'上个月',updatedAt:time-11*day},
    {conversationId:'a',title:'先前',updatedAt:time-day},
    {conversationId:'p',title:'置顶对话',updatedAt:time-12*day,pinned:true},
    {conversationId:'c',title:'年末',updatedAt:time-3*day},
    {conversationId:'a',title:'今天',updatedAt:time},
    {conversationId:'d',title:'更早的一个小时',updatedAt:time-3600000}
  ];
  const before=structuredClone(rows);
  const groups=groupedSessions(rows,'',time);
  assert.deepEqual(groups.map(([name,list])=>[name,list.map(r=>r.conversationId)]),
    [['置顶',['p']],['今天',['a','d']],['昨天',['b']],['近 7 天',['c']],['更早',['e']]]);
  assert.equal(groups[1][1][0].time,'01:05');
  assert.deepEqual(rows,before);
});
test('conversation search combines words, linked films, and text beyond the collapsed excerpt',()=>{
  const list=[{conversationId:'one',title:'请写一个名为《蓝莓》的视频，适合电商平台，时长 12 秒',films:[{title:'夏日市集'}]},
    {conversationId:'two',title:'STUDIO 预告片'}];
  assert.equal(groupedSessions(list,'蓝莓 12 秒 市集')[0][1][0].conversationId,'one');
  assert.equal(groupedSessions(list,'studio')[0][1][0].conversationId,'two');
  assert.equal(groupedSessions(list,'蓝莓 studio').length,0);
});
test('only distinct main-entry film cards from the assistant become conversation shortcuts',()=>{
  const card=(videoId,entryId='main')=>({metadata:{kind:'entry-card'},content:{entryId,params:{videoId}}});
  const a='1'.repeat(32),b='2'.repeat(32);
  assert.deepEqual(videoReferences([{role:'assistant',items:[card(a),card(a),card('bad'),card(b,'other')]},
    {role:'user',items:[card('c'.repeat(32))]},{role:'assistant',items:[card(b),{}]}]),[a,b]);
});
