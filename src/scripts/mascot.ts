// Stage coordinates follow the approved 452 × 308 mark. The two И never move.
// Each arm has a flexible centreline, tapered cross-sections and its own grip.
type Joint = [x: number, y: number, radius: number];
type Brush = CanvasRenderingContext2D;
const TAU = 2 * Math.PI;
const ink = "#480715", dark = "#890e25", shade = "#bc112e", red = "#e4203f";
const coral = "#ff5561", light = "#ff8980";

function shape(ctx: Brush, fill: string, d: string) {
  ctx.fillStyle = fill;
  ctx.fill(new Path2D(d));
}
function oval(ctx: Brush, color: string, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, 0, 0, TAU);
  ctx.fill();
}

// Interpolate position and thickness together (Catmull-Rom). Light stays above
// the animal even when a tip turns over or makes a tight coil.
function arm(ctx: Brush, path: Joint[], back = false) {
  const curve: Joint[] = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[Math.max(i-2, 0)], b = path[i-1], c = path[i], d = path[Math.min(i+1, path.length-1)];
    const steps = Math.max(5, Math.ceil(Math.hypot(c[0]-b[0], c[1]-b[1]) / 4));
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      const sample = (k: number) => b[k] + .5*t*(c[k]-a[k]+t*(2*a[k]-5*b[k]+4*c[k]-d[k]+t*(3*(b[k]-c[k])+d[k]-a[k])));
      curve.push([sample(0),sample(1),sample(2)]);
    }
  }
  curve.push(path[path.length-1]);
  // Follow both edges once per colour. Thousands of overlapping arcs
  // would make every phone tessellate the same pixels many times per frame.
  const sides = curve.map(([x,y,r],i) => {
    const a=curve[Math.max(0,i-1)], b=curve[Math.min(curve.length-1,i+1)];
    const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy) || 1;
    return {x,y,r,nx:-dy/length,ny:dx/length};
  });
  const coat = (color: string, offsetX: number, offsetY: number, scale: number, border = 0) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const sign of [1,-1]) {
      for (let i=0;i<sides.length;i++) {
        const {x,y,r,nx,ny}=sides[sign===1 ? i : sides.length-1-i];
        const radius=Math.max(.5,r*scale+border), cx=x+r*offsetX, cy=y+r*offsetY;
        ctx.lineTo(cx+sign*nx*radius,cy+sign*ny*radius);
        if (i===sides.length-1) {
          const angle=Math.atan2(sign*ny,sign*nx);
          ctx.arc(cx,cy,radius,angle,angle-Math.PI,true);
        }
      }
    }
    ctx.fill();
  };
  coat(ink,0,0,1,2.8);
  coat(dark,0,0,1);
  coat(back ? "#a90e2a" : shade,-.05,-.16,.87);
  coat(back ? "#d11d39" : red,-.1,-.34,.69);
  coat(back ? "#ec4551" : coral,-.16,-.68,.31);
  if (!back) coat(light,-.2,-.8,.151);
}

function face(ctx: Brush, x: number, y: number, lean: number, gaze: number, open: number, stretch: number) {
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(lean);
  ctx.scale(1/stretch,stretch);
  // Mantle, reflected light, brow. The neck overlaps all eight arm roots.
  shape(ctx,ink,"M-55 20 Q-61 -9 -36 -36 C-10 -66 42 -66 61 -45 Q82 -24 73 6 C64 37 28 48 -10 43 L-31 44 L-45 35 Z");
  shape(ctx,dark,"M-52 21 C-61 -35 18 -79 57 -43 C102 1 42 55 -21 38 L-42 39 Z");
  shape(ctx,shade,"M-52 21 C-61 -35 18 -79 57 -43 C87 -11 44 40 -20 34 L-42 38 Z");
  shape(ctx,red,"M-52 25 Q-58 -4 -34 -33 C-6 -61 37 -62 55 -43 Q68 -21 52 -3 C30 23 -4 23 -18 35 L-41 37 Z");
  shape(ctx,coral,"M-51 0 Q-41 -39 3 -52 Q38 -59 53 -42 Q28 -50 9 -41 Q-33 -28 -51 0 Z");
  shape(ctx,light,"M-50 -3 Q-39 -39 3 -52 L25 -53 L32 -49 Q-16 -46 -48 -1 Z");
  shape(ctx,coral,"M-20 10 Q-22 -11 1 -13 L9 -9 Q-12 -10 -16 10 Z");
  ctx.translate(1+gaze*5,5);
  if (open > .19) {
    oval(ctx,shade,0,3,14,14*open);
    oval(ctx,"#27091a",0,1,12,12.5*open);
    oval(ctx,"#090817",gaze*2,1,8.8,10*open);
    if (open>.55) {
      ctx.fillStyle="#fff"; ctx.fillRect(-2+gaze*3,-5*open,6,6*open);
      ctx.fillStyle="#ffb7ad"; ctx.fillRect(5,4,2.5,2.5);
    }
  } else {
    shape(ctx,ink,"M-12 5 Q0 -9 12 4 L12 8 Q0 -1 -12 9 Z");
  }
  ctx.restore();
}

function ease(a: number,b: number,t: number) {
  const u=Math.min(1,Math.max(0,(t-a)/(b-a)));
  return u*u*(3-2*u);
}
const beat = (t:number,a:number,b:number,c:number,d:number) => ease(a,b,t)*(1-ease(c,d,t));
const cycle = 7.2;
const letterShape = "M60 298 L60 124 Q60 115 69 115 L104 115 L104 211 L177 115 L213 115 L213 298 L171 298 L171 190 L100 298 Z";

// Negative time is the one-off entrance. Each arm follows the same joints
// as the loop, but travels from the neck to the fingertips in sequence.
const entrance = 1.36;
function paint(ctx: Brush, seconds: number, compact = false) {
  const intro = Math.min(seconds,0);
  seconds=Math.max(0,seconds);
  const t = ((seconds % cycle)+cycle)%cycle;
  const phase = TAU*t/cycle;
  // The entrance settles once. The resting pose never depends on loop time.
  const pop = ease(-entrance,-.72,intro);
  const settle = beat(intro,-1.04,-.75,-.74,-.43);
  const x = 366-4*(1-pop);
  const y = 70+74*(1-pop)-2*settle;
  const neck = x-34, base = y+23;
  const lean = -.34*(1-pop);
  const blink = (at:number) => beat(t,at-.10,at-.012,at+.012,at+.13);
  const open = 1-blink(.88)-blink(3.45)-blink(6.27);

  // The arms move independently of their anchor. The long one waves,
  // the front one tightens around the letter and the curled tips follow.
  const grip = beat(t,.44,2.26,4.18,6.04);
  const reach = beat(t,1.66,2.48,3.60,4.43);
  const stroke = (t-2.42)*TAU*1.48;
  const wave = reach*Math.sin(stroke);
  const wrist = reach*Math.sin(stroke+.85);
  const tail= Math.sin(phase*2-.75);
  const curl= Math.sin(phase*3-1.4);
  const pull=beat(t,.25,1.18,1.46,2.3) + beat(t,4.56,5.22,5.57,6.42);
  ctx.clearRect(0,0,452,308);
  const emerge = (delay:number, path: Joint[], back=false) => {
    if (intro===0) return arm(ctx,path,back);
    const progress=ease(-1.02+delay,-.24+delay,intro);
    if (progress<.003) return;
    const end=progress*(path.length-1);
    const i=Math.floor(end);
    const start=path.slice(0,i+1).map<Joint>(([x,y,r])=>[x,y,r]);
    if (i+1<path.length && end-i>.001) {
      const from=path[i], to=path[i+1];
      const at=(k:number)=>from[k]+(end-i)*(to[k]-from[k]);
      start.push([at(0),at(1),at(2)]);
    }
    start.forEach((joint,j) => joint[2]*=.16+.84*ease(0,1.1,end-j+progress*1.1));
    arm(ctx,start,back);
  };
  // Back arms curl behind the stationary letters.
  emerge(0.19,[
    [neck,base,28],
    [247-50*grip,144,27],
    [181,210+12*tail,23],
    [109,258-12*pull,19],
    [42,268-11*curl,14],
    [20,251-10*curl,11],
    [25,230-9*curl,9],
    [44,228-6*curl,7],
    [51,241,5],
    [44,246,3]
  ],true);
  emerge(0.08,[
    [neck,base,25],
    [290-40*grip,122,23],
    [226,201,16],
    [250,250+12*tail,14],
    [309,259+9*tail,10],
    [319,242,5]
  ],true);
  emerge(0.17,[
    [neck+11,base,22],
    [360-39*grip,132,23],
    [369,200,22],
    [351,263,19],
    [382,282-6*tail,13],
    [410,276-9*tail,11],
    [417,257-10*tail,9],
    [400,251-10*tail,7],
    [391,262-8*tail,5],
    [398,267-8*tail,3]
  ],true);
  // Long left arm curls around the first vertical stroke and releases its tip.
  const tip = 107-68*reach+wave*22;
  emerge(0.06,[
    [neck,base+6,28],
    [232-90*grip,155-16*grip,26],
    [141-46*grip,190-31*grip,23],
    [63,176-12*grip,19],
    [34+10*reach,146-14*grip,16],
    [43+7*tail+9*wrist,115-13*reach,13],
    [74-31*reach+12*wrist,103-5*tail-31*reach+6*wave,11],
    [100-59*reach+14*wave+6*wrist,106-49*reach,9],
    [tip+2+5*wrist,121-81*reach+wave*6,6],
    [tip-4*wrist,131-109*reach+7*wave*wave,3.7]
  ]);
  emerge(0.09,[
    [neck-4,base,19],
    [273-47*grip,114-6*grip,22],
    [208-40*grip,107-15*pull-16*grip,15],
    [174-40*grip,111-10*pull-5*grip,11],
    [156-30*grip,136-5*curl,6]
  ],true);
  emerge(0.025,[
    [neck+11,base-4,22],
    [389+4*grip,121-10*grip-6*wave,17],
    [420-8*grip+7*tail,145-26*grip+7*wave,13],
    [420+2*grip+6*tail,168-40*grip+5*wave,11],
    [399+29*grip,175-54*grip+9*curl,7],
    [393+45*grip,161-52*grip+8*curl,4]
  ],true);
  const h=12*tail-30*pull;
  const hook: Joint[] = [
    [neck+6,base,23],
    [343-34*grip,139+h*.3,21],
    [384,168+h*.53,17],
    [404+5*curl,195+h*.61,17],
    [389,216+h*.69,18],
    [344,232+h*.75,19],
    [321+6*curl,251+h*.65,15],
    [319+4*curl,275+h*.48,11],
    [333+3*tail,287+h*.4,6]
  ];
  emerge(.13,hook);
  const showHead=()=>{
    ctx.save();
    ctx.translate(x,y);
    const scale=.25+.75*pop;
    ctx.scale(scale,scale);
    face(ctx,0,0,lean,-.65,open,1+.02*settle);
    ctx.restore();
  };

  // The short arm uncoils in the wake of the head, with a delayed tip.
  const root=neck-5;
  emerge(.04,[
    [root+16,base-7,22],
    [root-21,base+6,18],
    [root-53,base-4-16*reach,14],
    [root-76+7*tail+12*reach,base-16-23*reach+10*curl,11],
    [root-99+6*tail+15*reach,base-10-24*reach+11*curl,8],
    [root-109+8*tail+18*reach,base+6-21*reach+14*curl,4]
  ]);
  if (intro<-.77) showHead();
  // Letter plates occlude the rear arms throughout the cycle.
  ctx.save();
  const letter = new Path2D(letterShape);
  ctx.lineJoin="round";ctx.lineWidth=compact ? 10 : 5;ctx.strokeStyle="#3d0611";ctx.fillStyle="#fffefe";
  for (let i=0;i<2;i++) {ctx.stroke(letter);ctx.fill(letter);ctx.translate(174,0)}
  ctx.restore();
  // One arm grips the outside of the right И. Hide its base behind that letter.
  ctx.save();
  // The mask follows the space INSIDE the bend, clear of both contours.
  const bend=193+h*.61;
  ctx.clip(new Path2D("M390 103 H452 V308 H272 V"+bend+" H390 Z"));
  emerge(.13,hook);
  ctx.restore();
  if (intro>=-.77) showHead();
}

export function initMascot() {
  const stage=document.querySelector<HTMLElement>(".hero-mascot");
  const canvas=stage?.querySelector("canvas");
  const toggle=stage?.querySelector<HTMLButtonElement>(".mascot-toggle");
  const ctx=canvas?.getContext("2d");
  if (typeof Path2D === "undefined" || !ctx || !stage || !toggle || !canvas || !("IntersectionObserver" in window)) return;
  let enabled=false;
  let paused=false, visible=false, frame=0, elapsed=-entrance, last=0;
  const small = matchMedia("(max-width: 760px)");
  ctx.scale(canvas.width/452,canvas.height/308);
  const draw = () => paint(ctx,elapsed,small.matches);
  draw();
  small.addEventListener("change",draw);
  function tick(now:number) {
    if (!last || now-last>=1000/30-1) {
      if (last) elapsed=(elapsed+Math.min(now-last,90)/1000)%cycle;
      last=now;
      draw();
    }
    frame=requestAnimationFrame(tick);
  }
  const update=()=>{
    cancelAnimationFrame(frame);
    last=0;
    toggle.hidden=!enabled;
    if (!enabled) {
      stage.removeAttribute("data-playing");
      return;
    }
    stage.setAttribute("data-playing","");
    if (!visible || document.hidden || paused) return;
    frame=requestAnimationFrame(tick);
  };
  toggle.addEventListener("click",()=>{
    paused=!paused;
    toggle.toggleAttribute("data-paused",paused);
    toggle.title=paused ? "Включить анимацию осьминога" : "Остановить анимацию осьминога";
    toggle.setAttribute("aria-label",toggle.title);
    update();
  });
  new IntersectionObserver(([entry])=>{
    visible=entry.intersectionRatio>=.3;
    update();
  },{threshold:.3}).observe(stage);
  document.addEventListener("visibilitychange",update);
  return (active: boolean) => {
    enabled=active;
    update();
  };
}
