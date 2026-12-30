import {test} from 'node:test';
import assert from 'node:assert/strict';
import {videoCards} from '../dist/steamharness/build/main/session-model.js';
import {PreviewList} from '../dist/steamharness/build/main/preview-model.js';

const a='a'.repeat(32),b='b'.repeat(32),c='c'.repeat(32),d='d'.repeat(32);
const card=id=>({metadata:{kind:'entry-card'},content:{entryId:'main',cardId:'film:'+id,params:{videoId:id}}});
const turn=(id,...ids)=>({id,role:'assistant',items:ids.map(card)});
const frames=(...turns)=>videoCards(turns);

test('empty conversations and ordinary catalog replies have no default video',()=>{
  const queue=new PreviewList();
  queue.sync(videoCards([
    {role:'user',items:[card(a)]},{role:'assistant',content:b,items:[{content:{videoId:b}}]},
    {role:'assistant',items:[null,card('invalid'),{...card(c),content:{entryId:'other',params:{videoId:c}}}]}
  ]));
  assert.deepEqual(queue.ids(),[]);
  assert.equal(queue.active,'');
  queue.select(a);
  assert.equal(queue.active,'');
});

test('Bot and manual lists are independent per native conversation',()=>{
  const first=new PreviewList(),second=new PreviewList();
  first.sync(frames(turn('one',a,b)));
  assert.deepEqual(first.ids(),[b,a]);
  assert.equal(first.active,b);
  first.include([c,a,c,d,'not-a-video']);
  assert.deepEqual(first.ids(),[b,a,c,d]);
  assert.equal(first.active,c);
  second.sync([]);assert.deepEqual(second.ids(),[]);assert.equal(second.active,'');
  second.include([d]);assert.deepEqual(second.ids(),[d]);
  first.sync(frames(turn('one',a,b)));
  assert.equal(first.active,c);
  assert.deepEqual(first.ids(),[b,a,c,d]);
});

test('repeated updates do not resurrect dismissed clips or steal the active tab',()=>{
  const queue=new PreviewList();
  const m=turn('1',a,b);
  assert.equal(queue.sync(frames(m)),b);
  queue.remove([b]);assert.equal(queue.active,a);
  assert.equal(queue.sync(frames(m)),'');assert.deepEqual(queue.ids(),[a]);
  queue.include([c]);queue.sync(frames(turn('older',d),m));
  assert.equal(queue.active,c);
  assert.equal(queue.sync(frames(m,turn('2',b))),b);
  assert.equal(queue.active,b);assert.deepEqual(queue.ids(),[b,a,c]);
  queue.remove(queue.ids());
  assert.deepEqual(queue.ids(),[]);assert.equal(queue.active,'');
  queue.sync(frames(m,turn('2',b)));
  assert.deepEqual(queue.ids(),[]);
  queue.include([a]);assert.deepEqual(queue.ids(),[a]);
});

test('retracted cards leave the queue while explicit references survive',()=>{
  const queue=new PreviewList();
  queue.include([a]);
  queue.sync(frames(turn('t',a,b)));
  assert.deepEqual(queue.ids(),[b,a]);
  queue.sync([]);assert.deepEqual(queue.ids(),[a]);assert.equal(queue.active,a);
  queue.remove([a]);assert.equal(queue.active,'');
});

test('a Bot result arriving while the picker is open is preserved on commit',()=>{
  const queue=new PreviewList();
  queue.sync(frames(turn('1',a)));
  queue.include([b]);
  const baseline=new Set(queue.ids());
  queue.sync(frames(turn('1',a),turn('2',c)));
  queue.apply(baseline,new Set([b,d]));
  assert.deepEqual(queue.ids(),[c,b,d]);
  assert.equal(queue.active,d);
  queue.select(b);queue.apply(new Set(queue.ids()),new Set(queue.ids()));
  assert.equal(queue.active,b);
});

test('newly loaded video takes priority even if another turn already presented it',()=>{
  const queue=new PreviewList();
  const old=turn('1',a);
  queue.sync(frames(old));queue.include([d]);
  queue.sync(frames(old,turn('2',a)));
  assert.equal(queue.active,a);assert.deepEqual(queue.ids(),[a,d]);
  queue.select(d);
  queue.sync(frames(old,turn('2',a)));
  assert.equal(queue.active,d);
});
