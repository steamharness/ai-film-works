// All keyframes are expressed in film seconds. No wall clock, network or timers.
(() => {
  const root=document.getElementById('film');
  const q=sel=>root.querySelector(sel);
  const tl=gsap.timeline({paused:true});
  const a=5.50,b=11.16,c=15.62;
  const bounds=root.getBoundingClientRect();
  const sx=Number(root.dataset.width)/bounds.width, sy=Number(root.dataset.height)/bounds.height;
  const taps=[...root.querySelectorAll('[data-tap]')].map(button=>{
    const rect=button.getBoundingClientRect(), panel=button.closest('.scene');
    const x=(rect.left-bounds.left+rect.width*(rect.width>400?.69:.75))*sx;
    const y=(rect.top-bounds.top+rect.height*.68)*sy;
    return {button,x,y,panel,when:Number(button.dataset.tap)};
  });
  // Display lettering and a six-blade mark share one visual rhythm.
  tl.from('.brand',{opacity:0,x:-28,duration:.52,ease:'power3.out'},.12)
    .from('#sculpture',{opacity:.16,duration:.55,ease:'sine.out'},.12)
    .from('.category',{opacity:0,x:-21,duration:.46,ease:'power1.out'},.22)
    .from('h1 span:first-child',{y:63,opacity:0,duration:.64,ease:'expo.out'},.28)
    .from('.emphasis',{y:68,opacity:0,duration:.75,ease:'power4.out'},.46)
    .from('.lead',{opacity:0,x:-29,duration:.63,ease:'sine.out'},.74)
    .from('.ep-index',{opacity:0,duration:.48,ease:'power2.out'},.64)
    .from('.gauge i',{scaleX:.05,transformOrigin:'left',duration:.37,ease:'circ.out',stagger:.062},.71)
    .from('.word',{y:9,duration:5.18,ease:'sine.inOut'},.12);
  const reveal=(node,at,from,span)=>{
    tl.set(node,{opacity:1},at);
    tl.fromTo(node,{clipPath:from},{clipPath:'inset(0% 0% 0% 0%)',duration:span,ease:'power3.inOut',immediateRender:false},at);
  };
  reveal('#part2',a-.23,'inset(0% 100% 0% 0%)',.75);
  reveal('#part3',b-.20,'inset(100% 0% 0% 0%)',.68);
  // Retire the old layer exactly after each opaque wipe has covered it.
  tl.set('#part1',{opacity:0},a+.52);
  tl.set('#part2',{opacity:0},b+.48);
  tl.set('#part3',{opacity:0},c+.52);
  // Each app view is assembled from independent live interface elements.
  [a,b].forEach((time,index)=>{
    const scene=q(index?'#part3':'#part2');
    const directions={
      u:{y:26,opacity:0,ease:'power3.out',duration:.52},
      d:{y:-14,opacity:0,ease:'sine.out',duration:.49},
      l:{x:-28,opacity:0,ease:'power2.out',duration:.48},
      r:{x:27,opacity:0,ease:'circ.out',duration:.53},
      z:{scale:.938,opacity:0,ease:'back.out(1.06)',duration:.55},
      p:{y:51,scale:.973,opacity:0,ease:'expo.out',duration:.74}
    };
    for(const node of scene.querySelectorAll('[data-in]')){
      const [at,direction]=node.dataset.in.split(' ');
      tl.from(node,directions[direction],time+Number(at));
    }
    for(const node of scene.querySelectorAll('[data-type]')){
      const anchor=Number(node.closest('[data-in]')?.dataset.in.split(' ')[0]||.5);
      const duration=index?.95:.65;
      tl.from(node,{clipPath:'inset(0% 100% 0% 0%)',duration,ease:'steps('+node.textContent.length+')'},time+anchor+.25);
    }
    for(const node of scene.querySelectorAll('[data-count]')){
      const anchor=Number(node.closest('[data-in]')?.dataset.in.split(' ')[0]||.5);
      const total=Number(node.dataset.count), counter={value:0};
      tl.to(counter,{value:total,duration:1.07,ease:'power2.out',onUpdate:()=>{node.textContent=String(Math.round(counter.value));}},time+anchor+.14);
    }
    for(const node of scene.querySelectorAll('[data-grow]')){
      const anchor=Number(node.closest('[data-in]')?.dataset.in.split(' ')[0]||.72);
      const run=!!node.closest('.running');
      tl.from(node,{scaleX:0,transformOrigin:'left center',duration:run?Math.min(3.8,4.96-anchor):.81,
        ease:run?'sine.inOut':'power3.out'},time+anchor+.21);
    }
    for(const group of scene.querySelectorAll('[data-bars]')){
      const anchor=Number(group.closest('[data-in]')?.dataset.in.split(' ')[0]||1.12);
      tl.from(group.querySelectorAll('i'),{scaleY:.01,duration:.71,stagger:.071,ease:'power3.out'},time+anchor+.21);
    }
    const clicks=taps.filter(t=>t.panel===scene);
    if(clicks.length){
      const pointer=scene.querySelector('.pointer');
      const pulse=pointer.querySelector('.tap-wave');
      clicks.forEach((event,i)=>{
        const at=time+event.when;
        if(!i){
          tl.set(pointer,{x:event.x,y:event.y},at-.62);
          tl.fromTo(pointer,{opacity:0,x:event.x+127,y:event.y+92},{x:event.x,y:event.y,opacity:1,duration:.61,ease:'power3.out',immediateRender:false},at-.61);
          tl.fromTo(pulse,{scale:.08,opacity:.96},{scale:1.31,opacity:.15,duration:.46,ease:'power2.out',immediateRender:false},at);
        } else {
          tl.to(pointer,{x:event.x,y:event.y,duration:.61,ease:'power2.inOut'},at-.67);
          tl.fromTo(pulse,{scale:.09,opacity:.96},{scale:1.49,opacity:.15,duration:.5,ease:'sine.out',immediateRender:false},at);
        }
        tl.to(pointer,{scale:.79,transformOrigin:'top left',duration:.125,repeat:1,yoyo:true,ease:'power2.inOut'},at-.06);
        tl.to(event.button,{scale:.967,duration:.14,repeat:1,yoyo:true,ease:'power1.inOut'},at-.04);
      });
    }
    if(!scene.querySelector('.pointer') && !scene.querySelector('.delivery')){
      tl.from(scene.querySelector('.workarea'),{y:7,duration:index?3.61:4.7,ease:'sine.inOut'},time+.22);
    }
  });
  if(q('#screening'))tl.from('#screening',{opacity:0,scale:.98,duration:.47,ease:'sine.out'},11.67);
  tl.set('#signature',{opacity:1},c-.10);
  tl.fromTo('#signature',{clipPath:'circle(0% at 50% 50%)'},{clipPath:'circle(77% at 50% 50%)',duration:.62,ease:'power3.inOut',immediateRender:false},c-.10)
    .from('.sign-line img',{scale:.64,rotation:-48,opacity:0,duration:.69,ease:'power4.out'},c+.09)
    .from('.sign-line span',{x:-29,opacity:0,duration:.57,ease:'expo.out'},c+.19)
    .from('.tagline',{opacity:0,y:22,duration:.49,ease:'sine.out'},c+.40)
    .from('.bloom',{scale:.64,opacity:.1,duration:2.34,ease:'sine.inOut'},c+.04);
  window.__timelines=window.__timelines||{};
  window.__timelines.studio=tl;
})();
