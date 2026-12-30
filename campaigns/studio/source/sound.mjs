// A modular instrumental score. Synthesized locally at 48 kHz; stereo WAV.
const rate=48000,tau=Math.PI*2, freq=n=>440*Math.pow(2,(n-69)/12);
export function composeScore(ep,seconds) {
  const N=rate*seconds, L=new Float32Array(N),R=new Float32Array(N);
  let seed=53753+Number(ep.number || 0);
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1);
  function mix(t,duration,amp,pan,sample) {
    const offset=Math.round(t*rate),n=Math.floor(duration*rate),gainL=amp*Math.sqrt((1-pan)/2),gainR=amp*Math.sqrt((1+pan)/2);
    for(let k=0;k<n && k+offset<N;k++){
      const x=sample(k/rate,k/n);
      L[k+offset]+=x*gainL;R[k+offset]+=x*gainR;
    }
  }
  function note(t,pitch,duration,amp,pan,voice=0) {
    const f=tau*freq(pitch);
    mix(t,duration,amp,pan,(dt,u)=>{
      const phase=dt*f;
      const env=voice===1?Math.sin(Math.PI*Math.pow(u,.73))**1.5:Math.min(1,dt/(voice===2?.018:.007))*(1-u)**2.3;
      if(voice===1)return env*(Math.sin(phase)+.62*Math.sin(phase*1.003)+.11*Math.sin(2*phase));
      if(voice===2)return env*(Math.sin(phase)+.19*Math.sin(phase*2)+.05*Math.sin(phase*4));
      return env*(Math.sin(phase+Math.sin(phase*2.01)*.83*Math.exp(-dt*19))+.28*Math.sin(2.001*phase)+.08*Math.sin(3.008*phase));
    });
  }
  function air(t,duration,gain,pan=0) {
    let smooth=0,middle=0;
    mix(t,duration,gain,pan,(time,u)=>{
      const n=noise();smooth+=.047*(n-smooth);middle+=.29*(n-middle);
      return Math.sin(u*Math.PI)**2*(middle-smooth+Math.sin(time*tau*(70+u*145))*.36);
    });
  }
  function beat(t,amp) {
    mix(t,.415,amp,0,(dt,u)=>Math.min(1,dt*370)*Math.pow(1-u,3.75)*Math.sin(tau*52*dt+12*(1-Math.exp(-43*dt))));
  }
  function hat(t,amp,p) {
    let last=0;
    mix(t,.113,amp,p,(dt,u)=>{const n=noise();const out=n-last;last=n;return out*(1-u)**5*Math.min(1,dt*960);});
  }
  const key=ep.music[0],dur=seconds-2.2;
  const light=ep.tone==='day';
  const shape=Number(ep.number)||0;
  const changes=[0,-5,-3,0,0,-5,-3,2,0,-5,-3,0,0,-5,-3,0];
  const pattern=[0,2,4,3,1,3,4,2,0,3,1,2,4,3,5,2];
  for(let bar=0;bar<dur/2;bar++){
    const base=bar*2, trans=changes[bar%changes.length];
    const chord=[key+trans,key+trans+7,key+trans+(bar%4===1?15:16)];
    if(base<dur-.2)chord.forEach((p,i)=>note(base+i*.034,p,2.62,.067-i*.009,(i-1)*.49,1));
    for(let b=0;b<4;b++){
      const t=base+b*.5;
      if(t>dur-.15)break;
      if(b===0||b===2) {
        beat(t+.026,light?.205:.267);
        note(t+.045,key+trans-12,.72,.237,0,2);
      } else {
        hat(t+.027,.032,.18);
        note(t+.03,key+trans+19,.269,.038,-.34);
      }
      if(t>.9)hat(t+.272,.022+(b%2)*.009,b%2?-.42:.32);
      if(b%2===0||bar%3!==0){
        const degree=pattern[(bar*4+b+shape*2)%pattern.length];
        const pitch=ep.music[degree]+trans+12;
        note(t+.091,pitch,1.14,light?.117:.098,.31*Math.sin(bar+b));
        note(t+.467,pitch,.79,.038,-.49);
        if((bar+b+shape)%3===1)note(t+.343,ep.music[(degree+2)%6]+trans+12,.64,.061,.48);
      }
    }
  }
  for(const t of (seconds>20?[1.61,4.76,7.91,11.06,14.21,17.36,20.51,23.66,26.81]:[5.19,10.85,15.55]))air(t,.77,.093,.03);
  const taps={desk:[9.24],bot:[12.88],flow:[7.67],board:[9.24],link:[7,7.74,8.48],trace:[9.07],team:[7.46,9.60],store:[7.68,13.10]};
  for(const at of taps[ep.id] || []) {
    hat(at,.08,0);note(at,77,.115,.081,0);note(at+.086,84,.187,.049,.14);
  }
  const end=seconds-2.04;
  beat(end+.075,.24);
  for(const [i,p] of [57,64,69,76].entries())note(end+.115+i*.112,p,1.68,.14-i*.015,(i-1)*.23);
  note(end+.104,45,1.75,.143,0,2);
  // Short stereo delays put the plucks behind the on-screen focus.
  let energy=0,peak=0;
  for(let k=0;k<N;k++){
    if(k>11023){L[k]+=.146*R[k-8097];R[k]+=.12*L[k-11023];}
    const fade=Math.min(1,k/(.037*rate),(N-1-k)/(.42*rate));
    L[k]=Math.tanh(L[k]*1.46)*fade;R[k]=Math.tanh(R[k]*1.46)*fade;
    energy+=L[k]*L[k]+R[k]*R[k];peak=Math.max(peak,Math.abs(L[k]),Math.abs(R[k]));
  }
  const scale=32767*Math.min(.87/peak,.149/Math.sqrt(energy/(N*2)));
  const wav=Buffer.alloc(44+N*4);
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22);
  wav.writeUInt32LE(rate,24);wav.writeUInt32LE(4*rate,28);wav.writeUInt16LE(4,32);
  wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(N*4,40);
  for(let k=0;k<N;k++){wav.writeInt16LE(Math.round(L[k]*scale),44+4*k);wav.writeInt16LE(Math.round(R[k]*scale),46+4*k);}
  return wav;
}
