import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';
import { writeComposition } from '../artwork/composition.mjs';
import { normalizeBrief, examples } from '../studio/brief.mjs';
import { runProgram, renderer, videoEnvironment } from '../studio/programs.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const all = process.argv.includes('--all');
const out = resolve(root, '.checks/motion');
await mkdir(out, {recursive:true});
for (const example of examples) {
  for (const theme of all ? ['dark','light'] : [example.theme]) {
    for (const format of all ? ['wide','tall'] : [example.format]) {
      const brief = normalizeBrief({...example, theme, format});
      const dest = join(out,[brief.style, theme, format].join('-'));
      await writeComposition(root, dest, brief);
      console.log(dest);
      if (process.argv.includes('--write')) continue;
      for (const command of ['lint','validate','inspect']) {
        console.log(await runProgram(process.execPath, [renderer(root),command,...(command==='inspect'?['--samples','15']:[])], {cwd:dest,env:videoEnvironment()}));
      }
    }
  }
}
