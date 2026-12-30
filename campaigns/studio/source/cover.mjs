import {join} from 'node:path';
import {readFile,writeFile} from 'node:fs/promises';
import sharp from 'sharp';
import {root,campaign} from './composer.mjs';
const mark=await readFile(join(campaign,'assets/mark.svg'));
const out=join(root,'dist/steamharness/build/main/covers');
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="480" viewBox="0 0 1200 480">
  <defs>
  <linearGradient id="deep" x1="0" y1=".88" x2=".95" y2=".22">
   <stop stop-color="#102345"/><stop offset=".55" stop-color="#184c9b"/><stop offset="1" stop-color="#332cae"/>
  </linearGradient>
  <radialGradient id="light" cx=".79" cy=".5" r=".49">
   <stop stop-color="#42d9ff" stop-opacity=".81"/><stop offset=".46" stop-color="#368afe" stop-opacity=".64"/><stop offset="1" stop-color="#113399" stop-opacity="0"/>
  </radialGradient>
  </defs>
  <path fill="url(#deep)" d="M0 0H1200V480H0Z"/>
  <path fill="url(#light)" d="M0 0H1200V480H0Z"/>
  <g fill="none" transform="rotate(-26 910 239)" stroke="#96e5ff">
    ${Array.from({length:37},(_,i)=>`<ellipse cx="914" cy="241" rx="${236+i*17}" ry="${176+i*6}" opacity="${.52-i*.013}" stroke-width="1.5"/>`).join('')}
  </g>
</svg>`;
await sharp(Buffer.from(svg)).webp({quality:94}).toFile(join(out,'studio.webp'));
await writeFile(join(out,'studio.svg'),mark);

const mobile=svg.replace('#102345','#072d38').replace('#184c9b','#09515b').replace('#332cae','#07536c')
 .replace('#42d9ff','#50ffcd').replace('#368afe','#219bb6').replace('#113399','#097668').replace('rotate(-26','rotate(28');
await sharp(Buffer.from(mobile)).webp({quality:94}).toFile(join(out,'mobile.webp'));
