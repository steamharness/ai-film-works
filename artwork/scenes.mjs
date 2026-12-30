// These SVGs are generated from numeric scene parameters only. User copy stays in text nodes.
export const palettes = {
  cinema: {
    dark: ['#101E2A', '#FFF2D9', '#E8DCC8', '#FF9864', '#274655'],
    light: ['#F6EDDC', '#162835', '#304351', '#D75A30', '#9EB8B6']
  },
  fluid: {
    dark: ['#101D22', '#EDFFF9', '#C3E9DD', '#87F1C1', '#20665E'],
    light: ['#E9F5EF', '#103C38', '#235950', '#0DA783', '#93D8BC']
  },
  pulse: {
    dark: ['#1A191E', '#FFF5E7', '#F0D6C8', '#FF563B', '#743528'],
    light: ['#FFF1DD', '#211D21', '#552E26', '#F94524', '#F79F66']
  }
};

const series = (n, draw) => Array.from({length:n}, (_, i) => draw(i)).join('');
const round = n => +n.toFixed(2);
function randomSequence(seed) {
  let s = seed;
  return () => { s = Math.imul(s, 1664525) + 1013904223 | 0; return (s >>> 0) / 4294967296; };
}
function mix(a, b, amount) {
  return '#' + [1, 3, 5].map(i => {
    const [start, end] = [a, b].map(s => parseInt(s.slice(i, i+2), 16));
    return Math.round(start + amount * (end - start)).toString(16).padStart(2,'0');
  }).join('');
}
const stop = (at, color, opacity = 1) => `<stop offset="${at}%" stop-color="${color}" stop-opacity="${opacity}"/>`;

function coast([bg, fg, , accent, deep], n, light) {
  const random = randomSequence(1198 + n * 81);
  const sunX = [928, 846, 982][n], sunY = [305, 270, 374][n], radius = [146, 103, 187][n];
  const ink = light ? fg : bg;
  const reflection = light ? bg : fg;
  const horizon = 465;
  const ridge = (layer, center, spread) => {
    const phase = 3 * n + 1.4 * layer;
    const curve = (x) => {
      const d = Math.abs(x - sunX);
      const waves = Math.sin(x / 60 + phase) * .33 + Math.sin(x / 32 + phase) * .19
        + Math.cos(x / 130 + phase) * .47 + Math.cos(x / 11 + phase) * .04 + (random() - .5) * .055;
      return Math.max(150, center - Math.min(1, d / 330) * spread * (1.12 + waves));
    };
    const line = series(361, i => `L${i*4-80},${round(curve(i*4-80))}`);
    const fill = mix(light ? deep : mix(deep, accent, .45), ink, [.05,.28,.48,.74,.95][layer]);
    return `<path d="M-80,520${line}V520Z" fill="${fill}"/>`;
  };
  const far = [ridge(0,407,117),ridge(1,430,99),ridge(2,459,86)].join('');
  const near = ridge(3,497,80) + ridge(4,518,76);
  const glitter = series(100, i => {
    const y = horizon + 2.4 * i;
    const x = sunX + (random() - .5) * (92 + i * 1.5);
    return `<path d="M${round(x)} ${round(y)}h${round(3+random()*(90-i*.6))}" opacity="${round((1-i/110)*.78)}" stroke-width="${round(1+random()*2.5)}"/>`;
  });
  const waves = series(148,i => `<path d="M${Math.floor(random()*1320)-50} ${horizon+Math.floor(random()*260)}h${Math.floor(12+random()*105)}" opacity="${round(.045+random()*.17)}"/>`);
  const bird = 'M-20 -6Q-9 -8 0 0Q9 -12 22 -11Q8 -7 0 4Q-10 -4 -20 -6';
  const birds = [[0,5,.58],[46,-23,.39],[84,-6,.46],[121,-39,.31],[164,-26,.2]];
  return `<defs>
    <radialGradient id="sky${n}" cx="${sunX/1280}" cy=".6" r=".72">
      ${stop(0,mix(accent,reflection,.7))}${stop(25,mix(accent,bg,light?.64:.23))}${stop(67,mix(bg,deep,.68))}${stop(100,bg)}
    </radialGradient>
    <linearGradient id="sun${n}" x2="0" y2="1">${stop(0,light?accent:mix(accent,fg,.95))}${stop(100,light?mix(accent,bg,.34):accent)}</linearGradient>
    <linearGradient id="sea${n}" x2=".18" y2="1">${stop(0,mix(deep,accent,light?.19:.3))}${stop(55,deep)}${stop(100,ink)}</linearGradient>
    <linearGradient id="veil${n}">${stop(0,bg,.95)}${stop(30,bg,.81)}${stop(64,bg,0)}</linearGradient>
    <radialGradient id="trail${n}" cx="${sunX/1280}" cy="0" r=".46" gradientTransform="translate(${sunX/1280} 0) scale(.35 2.7) translate(-${sunX/1280} 0)">
    ${stop(0,accent,.84)}${stop(100,accent,0)}</radialGradient>
    </defs>
    <rect width="1280" height="720" fill="url(#sky${n})"/>
    <g class="disc"><circle cx="${sunX}" cy="${sunY}" r="${radius}" fill="url(#sun${n})"/>
      <circle cx="${sunX}" cy="${sunY}" r="${radius+17}" fill="none" stroke="${reflection}" stroke-opacity=".33" stroke-width=".9"/>
    </g>
    <g class="mist" fill="${reflection}" opacity=".18">
      ${series(12,i=>`<ellipse cx="${722+Math.floor(random()*510)}" cy="${176+i*15}" rx="${80+Math.floor(random()*134)}" ry="${round(1+random()*1.2)}"/>`)}
    </g>
    <g class="far">${far}</g><g class="near">${near}</g>
    <rect y="465" width="1280" height="255" fill="url(#sea${n})"/>
    <rect y="465" width="1280" height="255" fill="url(#trail${n})"/>
    <g stroke="${reflection}" class="waves">${waves}</g><g class="glitter" stroke="${reflection}">${glitter}</g>
    <g class="sail"><g transform="translate(${[778,980,847][n]} ${[558,577,538][n]}) scale(${[.72,1.1,.53][n]})">
      <path d="M-31 0 Q4 3 39 -4 L28 8 Q4 13 -21 9Z" fill="${ink}"/>
      <path d="M0 -86L1 -5L-25 -5Q-9 -33 0 -86Z M4 -71Q30 -38 26 -10L4 -6Z" fill="${reflection}"/>
      <path d="M2 -92V3M-47 13H42M-20 19H20" stroke="${ink}" stroke-width="2"/>
    </g></g>
    <g class="flock" fill="${ink}">${birds.map(([x,y,s])=>`<path transform="translate(${x+sunX-120} ${y+sunY-36}) scale(${s})" d="${bird}"/>`).join('')}</g>
    <rect width="1280" height="720" fill="url(#veil${n})" class="veil"/>`;
}

function glass([bg, fg, , accent, deep], n, light) {
  const highlight = light?bg:fg, shadow = light?fg:bg;
  const x = 937, y = 351;
  const petals = [19, 24, 15][n];
  return `<defs>
    <radialGradient id="wash${n}" cx=".78" cy=".56" r=".5">${stop(0,accent,.52)}${stop(74,deep,.34)}${stop(100,bg,0)}</radialGradient>
    <linearGradient id="petal${n}" x2=".95" y2=".4">
      ${stop(0,shadow,.72)}${stop(19,accent,.55)}${stop(52,deep,.38)}${stop(84,highlight,.32)}${stop(100,highlight,.96)}
    </linearGradient>
    <linearGradient id="edge${n}" x2=".19" y2="1">${stop(0,highlight,.96)}${stop(38,accent,.4)}${stop(62,shadow,.68)}${stop(89,highlight,.96)}${stop(100,deep,.6)}</linearGradient>
    <radialGradient id="gem${n}" cx=".28" cy=".19" r=".89">${stop(0,highlight)}${stop(28,deep)}${stop(64,accent)}${stop(96,shadow,.88)}${stop(100,highlight)}</radialGradient>
    </defs>
    <rect width="1280" height="720" fill="url(#wash${n})"/>
    <g transform="translate(${x} ${y})">
      <g class="orbit" stroke="${accent}" fill="none" stroke-width="1.4" opacity=".52">
        <circle r="312" stroke-dasharray="1 7"/><circle r="335" opacity=".32"/>
        <circle cx="-311" cy="0" r="6" fill="${accent}"/><circle cx="313" cy="-120" r="11" fill="${accent}"/>
      </g>
      <g class="bloom">${series(petals, i => {
        const a = 360 * i / petals;
        return `<g transform="rotate(${round(a)}) translate(${[151,168,142][n]} 0) rotate(${[32,69,5][n]})">
          <ellipse class="lens" rx="${[167,132,157][n]}" ry="${[69,86,95][n]}" fill="url(#petal${n})" stroke="url(#edge${n})" stroke-width="2.5"/>
        </g>`;
      })}</g>
      <g class="bead" fill="url(#gem${n})"><circle cx="225" cy="152" r="48"/><circle cx="-202" cy="-202" r="23"/><circle cx="-232" cy="194" r="14"/></g>
    </g>`;
}

function vinyl([bg, fg, , accent, deep], n, light) {
  const black = light ? fg : bg, paper = light ? bg : fg;
  const spokes = [19, 32, 15][n];
  return `<defs>
    <linearGradient id="disc${n}" x2=".8" y2="1">${stop(0,black)}${stop(26,mix(black,paper,.19))}${stop(39,black)}${stop(73,mix(black,paper,.1))}${stop(100,black)}</linearGradient>
    </defs>
    <g class="streak" transform="skewX(-15)" fill="${accent}">${series(7,i=>`<rect x="${816+i*54}" y="-20" width="${2+i*3}" height="768" opacity="${round(.2+i*.108)}"/>`)}</g>
    <g transform="translate(970 360) rotate(${[12,61,98][n]})">
      <g class="teeth" fill="${accent}">${series(spokes,i=>`<path transform="rotate(${round(360*i/spokes)})" d="M-58 -244L-24 -349L32 -282L65 -221Z"/>`)}</g>
      <circle r="272" fill="url(#disc${n})" stroke="${black}" stroke-width="7"/>
      <g class="grooves" fill="none" stroke="${paper}" opacity=".31">
        ${series(36,i=>`<circle r="${108+i*4.5}" stroke-width="${i%7===0?1.7:.65}" stroke-dasharray="${45+i*3} 5 ${154+i*3} 42"/>`)}
      </g>
      <g class="label">
        <circle r="102" fill="${accent}"/><circle r="87" fill="none" stroke="${black}" stroke-width="2"/>
        <path d="M-64 0L-8 -27L-8 -70L18 -19L70 -15L18 12L11 68L-14 19Z" fill="${black}"/>
        <circle r="10" fill="${paper}"/>
      </g>
    </g>
    <g class="ticks" fill="${accent}">${series(18,i=>`<path d="M${68+i*11} 624h5l-6 20h-5z"/>`)}</g>`;
}

export function illustration(style, theme, n) {
  const body = { cinema: coast, fluid: glass, pulse: vinyl }[style](palettes[style][theme], n, theme === 'light');
  return `<div class="art" aria-hidden="true" data-layout-ignore><svg class="plate" width="1280" height="720" viewBox="0 0 1280 720" xmlns="http://www.w3.org/2000/svg">${body}</svg></div>`;
}
