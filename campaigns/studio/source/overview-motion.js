// The media clock belongs to HyperFrames. All animation positions use the same origin.
(() => {
  const tl = gsap.timeline({paused:true});
  const panels = [...document.querySelectorAll('.mount')];
  let prev = document.querySelector('.intro');
  tl.from('.intro .vortex',{opacity:.1,rotation:-62,scale:.64,duration:.82,ease:'expo.out'},0)
    .from('.intro h1',{opacity:0,y:42,duration:.72,ease:'power4.out'},.13)
    .from('.intro .promise',{opacity:0,y:28,duration:.6,ease:'power3.out'},.34)
    .from('.intro .eight',{opacity:0,scale:.86,duration:.44,ease:'sine.out'},.65)
    .from('.intro .halo',{opacity:.11,scale:.71,duration:2.7,ease:'power1.out'},0);
  [...prev.querySelectorAll('.medal')].forEach((node,i)=>{
    tl.from(node,{scale:.75,opacity:0,x:i%2?35:-35,duration:.73,ease:'power3.out'},.08+i*.08)
      .from(node,{rotation:i%2?23:-25,y:i<2?30:-30,duration:3.1,ease:'sine.inOut'},.02);
  });
  panels.forEach((panel,i)=>{
    const find = selector=>panel.querySelector(selector);
    const start = Number(find('video').dataset.start);
    tl.set(panel,{opacity:1},start)
      .fromTo(panel,{clipPath:'inset(0% 100% 0% 0%)'},
        {clipPath:'inset(0% 0% 0% 0%)',duration:.39,ease:'power2.inOut',immediateRender:false},start)
      .set(prev,{opacity:0},start+.39)
      .from(find('.short-header'),{opacity:0,y:-12,duration:.34,ease:'sine.out'},start+.12)
      .from(find('.medal'),{opacity:0,scale:.82,rotation:i%2?5:-5,duration:.55,ease:'power3.out'},start+.09)
      .from(find('.medal'),{y:14,duration:3.12,ease:'sine.inOut'},start+.12)
      .from(find('.en'),{opacity:0,x:-21,duration:.37,ease:'power2.out'},start+.14)
      .from(find('h2'),{opacity:0,y:32,duration:.5,ease:'expo.out'},start+.18)
      .from(find('p'),{opacity:0,y:15,duration:.34,ease:'sine.out'},start+.31)
      .from(find('.cutout'),{scale:.945,x:38,duration:.62,ease:'power3.out'},start+.12)
      .from(find('.short-foot'),{opacity:0,duration:.32,ease:'power1.out'},start+.22)
      .from(find('.gauge .on'),{scaleX:.03,transformOrigin:'left center',duration:2.55,ease:'none'},start+.35);
    prev=panel;
  });
  const end=26.83;
  tl.set('#signature',{opacity:1},end)
    .fromTo('#signature',{clipPath:'circle(0% at 50% 50%)'},
      {clipPath:'circle(76% at 50% 50%)',duration:.56,ease:'power3.inOut',immediateRender:false},end)
    .set(prev,{opacity:0},end+.56)
    .from('.sign-line img',{rotation:-49,scale:.54,opacity:0,duration:.66,ease:'expo.out'},end+.12)
    .from('.sign-line span',{x:36,opacity:0,duration:.56,ease:'power3.out'},end+.19)
    .from('.tagline',{y:23,opacity:0,duration:.46,ease:'sine.out'},end+.42)
    .from('.bloom',{scale:.62,opacity:.22,duration:3.12,ease:'sine.inOut'},end+.05);
  window.__timelines=window.__timelines||{};
  window.__timelines.overview=tl;
})();
