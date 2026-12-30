import { $,label,icon } from './icons.js';

export function el(tag,cls,text) {
  const node=document.createElement(tag);
  if(cls) node.className=cls;
  if(text!==undefined)node.textContent=text;
  return node;
}
export const row=(...items)=>{const node=el('div','row');node.append(...items);return node;};
export function glyph(symbol) {const s=el('span','symbol');icon(s,symbol);return s;}
export function action(title,symbol,onClick,cls='icon-btn',text='') {
  const b=el('button',cls);b.type='button';label(b,title);
  if(symbol)b.append(glyph(symbol));
  if(text)b.append(el('span','',text));
  b.onclick=event=>{event.stopPropagation();onClick?.(b,event);};
  return b;
}
export const button=(text,symbol,handler,cls='secondary')=>action(text,symbol,handler,cls,text);
export function press(b,active){b.setAttribute('aria-pressed',String(active));}
export function field(title,input,hint='') {
  const box=el('label','form-field');box.append(el('span','field-title',title),input);
  if(hint)box.append(el('small','hint',hint));return box;
}
export function textbox(labelText,value='',limit=60,multi=false) {
  const input=el(multi?'textarea':'input','text-field');
  if(!multi)input.type='text';
  input.setAttribute('aria-label',labelText);input.autocomplete='off';input.maxLength=limit;input.value=value;
  return input;
}
export function select(labelText,options,value) {
  const input=el('select','text-field');
  input.setAttribute('aria-label',labelText);
  for(const [key,title] of Object.entries(options))input.add(new Option(title,key));
  input.value=value;return input;
}
let notification,anchor;
export function notify(message,extra) {
  clearTimeout(notification);
  $('notice').replaceChildren(el('span','',message));
  if(extra)$('notice').append(button(extra.label,null,()=>{hideNotice();extra.run();},'text-button'));
  $('notice').hidden=false;
  notification=setTimeout(hideNotice,extra?5100:3300);
}
export function hideNotice(){clearTimeout(notification);$('notice').hidden=true;}
export function hideMenu() {
  if(anchor)anchor.setAttribute('aria-expanded','false');
  anchor=null;$('popover').hidden=true;$('popover').replaceChildren();
}
export function menu(from,items) {
  const same=anchor===from;
  hideMenu();if(same)return;
  anchor=from;from.setAttribute('aria-expanded','true');
  const panel=$('popover');
  for(const item of items) {
    if(!item)continue;
    if(item==='-'){panel.append(el('hr'));continue;}
    const [text,symbol,fn,chosen,danger]=item;
    const entry=button(text,symbol,()=>{hideMenu();fn();},'menu-row'+(danger?' caution':''));
    if(chosen)entry.append(glyph('check'));
    panel.append(entry);
  }
  panel.hidden=false;
  const rect=from.getBoundingClientRect(), w=panel.offsetWidth,h=panel.offsetHeight;
  const left=Math.max(8,Math.min(rect.right-w,innerWidth-w-8));
  const top=rect.bottom+h+8<innerHeight?rect.bottom+6:Math.max(8,rect.top-h-6);
  panel.style.left=left+'px';panel.style.top=top+'px';
  panel.querySelector('button')?.focus({preventScroll:true});
}
document.addEventListener('pointerdown',event=>{
  if(anchor && !anchor.contains(event.target) && !$('popover').contains(event.target))hideMenu();
},true);
document.addEventListener('scroll',e=>{ if(anchor&&!$('popover').contains(e.target))hideMenu(); },true);
window.addEventListener('resize',hideMenu);
document.addEventListener('keydown',e=>{
  if(!anchor)return;
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();anchor.focus({preventScroll:true});hideMenu();return;}
  if(e.key==='Tab'){hideMenu();return;}
  if(!['ArrowUp','ArrowDown'].includes(e.key))return;
  const buttons=[...$('popover').querySelectorAll('button')];
  const i=buttons.indexOf(document.activeElement);
  e.preventDefault();buttons[(i+buttons.length+(e.key==='ArrowUp'?-1:1))%buttons.length].focus();
},true);

export function openDialog(title,fields,confirm,submit,{danger=false,wide=false,focus}={}) {
  hideMenu();hideNotice();
  const modal=$('modal');
  modal.classList.toggle('large',wide);
  modal.setAttribute('aria-labelledby','dialogTitle');
  $('dialogTitle').textContent=title;
  $('fields').replaceChildren(...fields.filter(Boolean));
  $('fields').scrollTop=0;
  $('formError').hidden=true;
  $('confirm').textContent=confirm;
  $('confirm').classList.toggle('danger',danger);
  $('cancel').hidden=!submit;
  const lock=busy=>{
    $('form').toggleAttribute('data-busy',busy);
    for(const id of ['confirm','cancel','dismiss']) $(id).disabled=busy;
  };
  lock(false);
  modal.oncancel=e=>{if($('confirm').disabled)e.preventDefault();};
  $('dismiss').onclick=$('cancel').onclick=()=>modal.close();
  const showError=error=>{
    $('formError').textContent=error?.message || '请核对填写的信息。';
    $('formError').hidden=false;
  };
  $('form').onsubmit=async e=>{
    e.preventDefault();
    if($('confirm').disabled)return;
    lock(true);
    try {
      const result=await submit?.();
      if(result===false)return;
      modal.close();
      if(typeof result==='function')result();
    } catch(error){showError(error);}
    finally{lock(false);}
  };
  if(!modal.open)modal.showModal();
  if(focus){focus.focus();focus.select?.();}
}
export const issue=msg=>{throw new Error(msg);};
export function hint(text){return el('p','hint',text);}
export function chosenSummary(items) {
  const root=el('div','chosen-summary');
  const thumbs=el('div','thumbs');
  for(const film of items.slice(0,3)) {
    const cover=el('img');cover.alt='';
    if(film.poster)cover.src='data:image/jpeg;base64,'+film.poster;
    thumbs.append(cover);
  }
  root.append(thumbs,el('strong','',items.length===1?items[0].title:'已选择 '+items.length+' 部作品'));
  return root;
}
