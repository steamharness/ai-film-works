import { copyFile, readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { formats } from '../studio/brief.mjs';
import { palettes, illustration } from './scenes.mjs';
import { score } from './score.mjs';

const escape = value => value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const labels = { cinema: 'SHORT FILM', fluid: 'DESIGN SERIES', pulse: 'ON AIR' };
const widthOf = text => [...text].reduce((sum,c) => sum + (/[a-z0-9 ]/.test(c) ? .64 : /[A-Z]/.test(c) ? .92 : 1.02), 0);

export function composition(brief, css, timeline = '') {
  const { style, theme, format, seconds, music } = brief;
  const [width,height] = formats[format];
  const [bg, fg, dim, accent] = palettes[style][theme];
  const scenes = brief.scenes.map(({title, line}, n) => {
    const maxSize = format === 'tall' ? 110 : style === 'pulse' ? 134 : 126;
    const units = widthOf(title);
    const max = format === 'wide' ? 544 : 558;
    const size = Math.max(60, Math.min(maxSize, Math.floor(max / (units > 8.25 ? Math.ceil(units/2)+.1 : units))));
    return `<section id="scene-${n}" class="scene">
      ${illustration(style, theme, n)}
      <div class="scene-content">
        <div class="kicker"><i></i><span>${labels[style]}</span></div>
        <div class="words">
          <h1 class="headline" style="font-size:${size}px">${escape(title)}</h1>
          ${line ? `<p class="caption">${escape(line)}</p>` : ''}
        </div>
        <div class="index"><span class="count">0${n+1}</span><i class="rail"><i class="fill"></i></i><span class="end">03</span></div>
      </div>
    </section>`;
  }).join('\n');
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=${width}, height=${height}">
  <title>${escape(brief.scenes[0].title)}</title>
  <script src="gsap.min.js"></script>
  <style>:root{--bg:${bg};--fg:${fg};--dim:${dim};--accent:${accent};--w:${width}px;--h:${height}px}
  ${css}</style>
</head>
<body>
  <div id="film" class="${style} ${theme} ${format}" data-composition-id="film" data-start="0" data-duration="${seconds}" data-width="${width}" data-height="${height}">
    ${scenes}
    ${music === 'on' ? `<audio id="music" src="score.wav" data-start="0" data-duration="${seconds}" data-track-index="1" data-volume="0.8"></audio>` : ''}
  </div>
  <script>${timeline}</script>
</body>
</html>`;
}

export async function writeComposition(root, destination, brief, { still = false } = {}) {
  await mkdir(destination, {recursive:true});
  const source = join(root, 'artwork');
  const css = await readFile(join(source, 'film.css'), 'utf8');
  const animation = still ? '' : await readFile(join(source, 'motion.js'), 'utf8');
  await Promise.all([
    copyFile(join(root, 'node_modules/gsap/dist/gsap.min.js'), join(destination, 'gsap.min.js')),
    copyFile(join(source, 'hyperframes.json'), join(destination, 'hyperframes.json')),
    writeFile(join(destination, 'index.html'), composition(brief, css, animation)),
    ...(brief.music === 'on' ? [writeFile(join(destination,'score.wav'),score(brief.style,brief.seconds))] : [])
  ]);
}
