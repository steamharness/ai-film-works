import {moreIcons} from './extra-icons.js';
// Stroke icons are drawn locally so a board works inside the offline sandbox.
const shapes={
  bot:'<path d="M12 8V4H8M2 14h2m16 0h2m-7-1v2m-6-2v2"/><rect x="4" y="8" width="16" height="12" rx="3"/>',
  refresh:'<path d="M20 4v6h-6M4 20v-6h6M4.4 9a8 8 0 0 1 13-3L20 10m-16 4 2.6 4a8 8 0 0 0 13-3"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/>',
  heart:'<path d="M20.8 5.9a5.55 5.55 0 0 0-8 0L12 7l-.9-1.1a5.54 5.54 0 0 0-8 7.6L12 22l8.8-8.5a5.55 5.55 0 0 0 0-7.6Z"/>',
  more:'<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.4"/>',
  archive:'<rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8m-9 4h4"/>',
  edit:'<path d="M4 15 16.3 2.7a2 2 0 0 1 2.8 0L21 4.6a2 2 0 0 1 0 2.8L8.5 20 3 21ZM14 5l5 5"/>',
  remix:'<path d="M19 11a7.5 7.5 0 0 0-13-5L3 9m0-5v5h5M5 13a7.5 7.5 0 0 0 13 5l3-3m0 5v-5h-5"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/>',
  play:'<path d="M7 4.3a.9.9 0 0 1 1.42-.76L20 11.25a.9.9 0 0 1 0 1.5L8.42 20.46A.9.9 0 0 1 7 19.7Z" fill="currentColor" stroke="none"/>',
  pause:'<path stroke-width="4" d="M8 5v14m8-14v14"/>',
  sound:'<path d="M11 4 6 9H3v6h3l5 5zM15 8q4 4 0 8M18 5q7 7 0 14"/>',
  mute:'<path d="M11 4 6 9H3v6h3l5 5zM16 9l6 6m0-6-6 6"/>',
  expand:'<path d="M4 9V4h5m11 5V4h-5M4 15v5h5m11-5v5h-5"/>',
  reduce:'<path d="M9 4v5H4m11-5v5h5M9 20v-5H4m11 5v-5h5"/>',
  plus:'<path d="M5 12h14M12 5v14"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',
  idea:'<path d="M11.5 3.5 14 10l6.5 2.5L14 15l-2.5 6.5L9 15l-6.5-2.5L9 10zM19 2v5m-2.5-2.5h5"/>'
};
for (const [key,path] of Object.entries(moreIcons)) shapes[key]='<path d="'+path+'"/>';
export function icon(element,name) {
  element.innerHTML=`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${shapes[name]}</svg>`;
}
export const $=id=>document.getElementById(id);
export function label(element,value) { element.setAttribute('aria-label',value); element.title=value; }
for(const element of document.querySelectorAll('[data-icon]')) icon(element,element.dataset.icon);
