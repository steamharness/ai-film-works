// This script is embedded verbatim in each standalone HyperFrames document.
(() => {
  const root = document.getElementById('film');
  const cinema = root.classList.contains('cinema');
  const fluid = root.classList.contains('fluid');
  const beat = Number(root.dataset.duration) / 3;
  const duration = Math.min(beat / 4, cinema ? .72 : fluid ? .5 : .29);
  const tl = gsap.timeline({ paused: true });
  const shots = [...root.querySelectorAll('.scene')];
  shots.forEach((scene, i) => {
    const base = i * beat;
    const enter = i ? base + .025 : .14;
    const time = Math.min(beat * .34, cinema ? 1.12 : fluid ? .63 : .38);
    const q = sel => scene.querySelector(sel);
    if (i) {
      const t = base - duration / 2;
      if (cinema) {
        tl.fromTo(scene, {opacity:0}, {opacity:1, duration, ease:'sine.inOut'}, t);
      } else if (fluid) {
        tl.set(scene, {opacity:1}, t);
        tl.fromTo(scene, {clipPath:'circle(0% at 68% 56%)'},
          {clipPath:'circle(110% at 68% 56%)', duration, ease:'power2.inOut'}, t);
      } else {
        tl.set(scene, {opacity:1}, t);
        tl.fromTo(scene,{clipPath:'polygon(110% 0%, 135% 0%, 110% 100%, 85% 100%)'},
          {clipPath:'polygon(0% 0%, 135% 0%, 110% 100%, -25% 100%)', duration, ease:'expo.inOut'}, t);
      }
      tl.set(shots[i-1], {opacity:0}, t + duration);
    }
    const from = cinema ? [{y:35}, {x:-28}, {scale:.94,transformOrigin:'left center'}]
      : fluid ? [{y:44,rotation:2},{scale:.88,transformOrigin:'left center'},{x:39}]
      : [{x:-66},{y:-62},{scale:1.18,transformOrigin:'left center'}];
    tl.from(q('.headline'), {...from[i], opacity:0, duration:time, ease:cinema?'power2.out':fluid?'back.out(1.15)':'expo.out'}, enter);
    tl.from(q('.kicker i'), { scaleX:0, duration:time*.71, ease:'power3.out' }, enter+.06);
    tl.from(q('.kicker span'), { opacity:0, x:-15, duration:time*.73, ease:'circ.out' }, enter+.11);
    if (q('.caption')) tl.from(q('.caption'), { y:16, opacity:0, duration:time*.9, ease:'sine.out' }, enter+time*.32);
    tl.from(q('.index'), { opacity:0, duration:time*.81, ease:'power1.out' }, enter+.16);
    tl.from(q('.fill'), { scaleX:0, duration:beat-(enter-base), ease:'none' }, enter);
    const span = beat-(enter-base);
    if (cinema) {
      tl.from(q('.disc'), {y:64,opacity:.23,duration:time*1.28,ease:'sine.out'},enter);
      tl.from(q('.mist'), {x:118,opacity:0,duration:span,ease:'power1.out'},enter);
      tl.from(q('.far'), {x:-15,duration:span,ease:'sine.inOut'},enter);
      tl.from(q('.near'), {x:28,duration:span,ease:'sine.inOut'},enter);
      tl.from(q('.flock'), {x:-145,y:35,opacity:.05,duration:span,ease:'none'},enter);
      tl.from(q('.sail'), {x:i===1?-88:-37,opacity:.45,duration:span,ease:'none'},enter);
      tl.from(q('.waves'), {x:22,opacity:.25,duration:span,ease:'power2.inOut'},enter);
      const loops = Math.ceil(span/.73);
      tl.from(q('.glitter'), {opacity:.26,x:-7,duration:span/loops,repeat:loops-1,yoyo:true,ease:'power1.inOut'},enter);
    } else if (fluid) {
      tl.from(q('.bloom'), {scale:.6,opacity:.2,rotation:-52,transformOrigin:'50% 50%',duration:time*1.39,ease:'power4.out'},enter);
      tl.to(q('.bloom'), {rotation:24,transformOrigin:'50% 50%',duration:span-time*1.39,ease:'none'},enter+time*1.39);
      tl.from(q('.orbit'), {scale:.91,opacity:0,rotation:90,transformOrigin:'50% 50%',duration:span,ease:'sine.out'},enter);
      tl.from(q('.bead'), {scale:.8,rotation:46,opacity:.1,transformOrigin:'50% 50%',duration:span,ease:'power2.out'},enter);
    } else {
      tl.from(q('.streak'), {opacity:0,x:96,duration:.36,ease:'power4.out'},enter);
      tl.from(q('.teeth'), {scale:.6,rotation:-84,transformOrigin:'50% 50%',duration:time*1.3,ease:'back.out(1.23)'},enter);
      tl.to(q('.teeth'), {rotation:46,transformOrigin:'50% 50%',duration:span-time*1.3,ease:'none'},enter+time*1.3);
      tl.from(q('.grooves'), {rotation:-212,opacity:0,transformOrigin:'50% 50%',duration:span,ease:'power2.out'},enter);
      tl.from(q('.label'), {rotation:-155,scale:.72,transformOrigin:'50% 50%',duration:span,ease:'power1.out'},enter);
      if (!root.classList.contains('tall')) tl.from(q('.ticks'), {scaleX:0,transformOrigin:'0% 50%',duration:.4,ease:'circ.out'},enter+.05);
    }
  });
  window.__timelines = window.__timelines || {};
  window.__timelines['film'] = tl;
})();
