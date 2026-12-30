import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { examples } from '../studio/brief.mjs';
import { render } from '../studio/render.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const extra = [
  {opening:'远方的岛',openingLine:'一趟没有闹钟的旅行',middle:'沿海慢行',middleLine:'潮声把脚步放慢',ending:'留在此刻',endingLine:'下一站，让风决定',style:'cinema',theme:'light',format:'tall',seconds:9},
  {opening:'回声实验室',openingLine:'把听觉变成看得见的形状',middle:'层层展开',middleLine:'从一个音符，到一片声场',ending:'进入声场',endingLine:'回声系列试听会',style:'fluid',theme:'dark',format:'tall',seconds:9},
  {opening:'开场即兴',openingLine:'本周六，来交换你的歌单',middle:'带一张唱片',middleLine:'把喜欢的旋律放给大家听',ending:'换一首新歌',endingLine:'周末唱片交换会',style:'pulse',theme:'light',format:'wide',seconds:6}
];
for(const brief of [...extra,...examples.slice().reverse()]) {
  const id=createHash('sha256').update('sample-1'+JSON.stringify(brief)).digest('hex').slice(0,32);
  console.log('准备样片',brief.opening);
  const entry=await render(root,brief,{id});
  console.log(entry.title, entry.path, entry.bytes);
}
