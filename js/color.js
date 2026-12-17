import { SHADE_FAMILIES } from './shades-data.js';

const CSS4_EXTENDED = [
  ['Indian Red', '#CD5C5C'], ['Light Coral', '#F08080'], ['Salmon', '#FA8072'],
  ['Dark Salmon', '#E9967A'], ['Light Salmon', '#FFA07A'], ['Crimson', '#DC143C'],
  ['Firebrick', '#B22222'], ['Dark Red', '#8B0000'], ['Coral Pink', '#F88379'],
  ['Dusty Rose', '#DCAE96'], ['Rosy Brown', '#BC8F8F'], ['Misty Rose', '#FFE4E1'],
  ['Pale Violet Red', '#DB7093'], ['Medium Violet Red', '#C71585'], ['Deep Pink', '#FF1493'],
  ['Hot Pink', '#FF69B4'], ['Light Pink', '#FFB6C1'], ['Pink', '#FFC0CB'],
  ['Coral', '#FF7F50'], ['Tomato', '#FF6347'], ['Orange Red', '#FF4500'],
  ['Dark Orange', '#FF8C00'], ['Terracotta', '#E2725B'], ['Sienna', '#A0522D'],
  ['Peru', '#CD853F'], ['Chocolate', '#D2691E'], ['Saddle Brown', '#8B4513'],
  ['Sandy Brown', '#F4A460'], ['Burlywood', '#DEB887'], ['Tan', '#D2B48C'],
  ['Gold', '#FFD700'], ['Dark Goldenrod', '#B8860B'], ['Goldenrod', '#DAA520'],
  ['Khaki', '#F0E68C'], ['Dark Khaki', '#BDB76B'], ['Pale Goldenrod', '#EEE8AA'],
  ['Moccasin', '#FFE4B5'], ['Papaya Whip', '#FFEFD5'], ['Blanched Almond', '#FFEBCD'],
  ['Bisque', '#FFE4C4'], ['Cornsilk', '#FFF8DC'], ['Lemon Chiffon', '#FFFACD'],
  ['Olive', '#808000'], ['Dark Olive Green', '#556B2F'], ['Olive Drab', '#6B8E23'],
  ['Yellow Green', '#9ACD32'], ['Green Yellow', '#ADFF2F'], ['Chartreuse', '#7FFF00'],
  ['Lawn Green', '#7CFC00'], ['Lime Green', '#32CD32'], ['Forest Green', '#228B22'],
  ['Sea Green', '#2E8B57'], ['Medium Sea Green', '#3CB371'], ['Spring Green', '#00FF7F'],
  ['Medium Aquamarine', '#66CDAA'], ['Dark Sea Green', '#8FBC8F'], ['Honeydew', '#F0FFF0'],
  ['Dark Cyan', '#008B8B'], ['Light Sea Green', '#20B2AA'], ['Medium Turquoise', '#48D1CC'],
  ['Pale Turquoise', '#AFEEEE'], ['Aquamarine', '#7FFFD4'], ['Powder Blue', '#B0E0E6'],
  ['Light Sky Blue', '#87CEFA'], ['Deep Sky Blue', '#00BFFF'], ['Dodger Blue', '#1E90FF'],
  ['Slate Blue', '#6A5ACD'], ['Medium Slate Blue', '#7B68EE'], ['Dark Slate Blue', '#483D8B'],
  ['Medium Purple', '#9370DB'], ['Blue Violet', '#8A2BE2'], ['Dark Violet', '#9400D3'],
  ['Dark Orchid', '#9932CC'], ['Medium Orchid', '#BA55D3'], ['Orchid', '#DA70D6'],
  ['Plum', '#DDA0DD'], ['Thistle', '#D8BFD8'], ['Lavender', '#E6E6FA'],
  ['Lavender Blush', '#FFF0F5'], ['Slate Gray', '#708090'], ['Light Slate Gray', '#778899'],
  ['Dark Slate Gray', '#2F4F4F'], ['Silver', '#C0C0C0'], ['Gainsboro', '#DCDCDC'],
  ['White Smoke', '#F5F5F5'], ['Snow', '#FFFAFA'], ['Ivory', '#FFFFF0'],
  ['Linen', '#FAF0E6'], ['Antique White', '#FAEBD7'], ['Seashell', '#FFF5EE']
];

let _namedColorCache = null;
function getNamedColorList() {
  if (_namedColorCache) return _namedColorCache;
  const seen = new Set();
  const list = [];
  const pushEntry = (name, hex) => {
    const h = String(hex).toUpperCase();
    if (seen.has(h)) return;
    seen.add(h);
    const r = parseInt(h.slice(1, 3), 16);
    const g = parseInt(h.slice(3, 5), 16);
    const b = parseInt(h.slice(5, 7), 16);
    const lab = rgbToOklab({ r, g, b });
    list.push({ name, hex: h, r, g, b, L: lab.L, a: lab.a, bLab: lab.b });
  };
  for (const [name, hex] of CSS4_EXTENDED) pushEntry(name, hex);
  for (const fam of SHADE_FAMILIES) {
    for (const [name, hex] of fam.colors) pushEntry(name, hex);
  }
  _namedColorCache = list;
  return list;
}

export const clamp=(v,min=0,max=1)=>Math.min(max,Math.max(min,v));
export function parseHexColor(raw){
  if(raw==null)return null;
  const trimmed=String(raw).trim();
  if(!trimmed)return null;
  const body=trimmed.replace(/^#+/,'');
  if(!body||!/^[0-9a-f]+$/i.test(body))return null;
  if(body.length!==3&&body.length!==4&&body.length!==6&&body.length!==8)return null;
  const full=body.length<=4?body.split('').map(x=>x+x).join(''):body;
  const hasAlpha=body.length===4||body.length===8;
  const upper=full.toUpperCase();
  const r=parseInt(upper.slice(0,2),16);
  const g=parseInt(upper.slice(2,4),16);
  const b=parseInt(upper.slice(4,6),16);
  const aByte=hasAlpha?parseInt(upper.slice(6,8),16):255;
  const alpha=Math.round((aByte/255)*1000)/1000;
  const hex6='#'+upper.slice(0,6);
  const alphaHex=aByte.toString(16).padStart(2,'0').toUpperCase();
  const hex8=hex6+alphaHex;
  const hex=hasAlpha&&aByte<255?hex8:hex6;
  const css=hasAlpha&&aByte<255?`rgba(${r}, ${g}, ${b}, ${Number(alpha.toFixed(3))})`:hex6;
  return {valid:true,r,g,b,a:alpha,alpha255:aByte,hasAlpha,alphaHex,hex6,hex8,hex,css};
}
export function normalizeHex(hex){const p=parseHexColor(hex);return p?p.hex6:null}
export function normalizeHexAlpha(hex){const p=parseHexColor(hex);return p?p.hex8:null}
export function hexToRgba(hex){const p=parseHexColor(hex);return p?{r:p.r,g:p.g,b:p.b,a:p.a}:null}
export function rgbaToHex({r,g,b,a=1}){
  const base=rgbToHex({r,g,b});
  const alpha=clamp(Number.isFinite(Number(a))?Number(a):1,0,1);
  if(alpha>=0.998)return base;
  return base+Math.round(alpha*255).toString(16).padStart(2,'0').toUpperCase();
}
export function hexToRgb(hex){const h=normalizeHex(hex);if(!h)return null;return {r:parseInt(h.slice(1,3),16),g:parseInt(h.slice(3,5),16),b:parseInt(h.slice(5,7),16)}}
export function rgbToHex({r,g,b}){return '#'+[r,g,b].map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join('').toUpperCase()}
export function rgbToHsl({r,g,b}){r/=255;g/=255;b/=255;const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;let h=0,s=0,l=(max+min)/2;if(d){s=d/(1-Math.abs(2*l-1));switch(max){case r:h=((g-b)/d)%6;break;case g:h=(b-r)/d+2;break;default:h=(r-g)/d+4}h*=60;if(h<0)h+=360}return {h,s:s*100,l:l*100}}
export function hslToRgb({h,s,l}){h=((h%360)+360)%360;s=clamp(s/100);l=clamp(l/100);const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;let r=0,g=0,b=0;if(h<60){r=c;g=x}else if(h<120){r=x;g=c}else if(h<180){g=c;b=x}else if(h<240){g=x;b=c}else if(h<300){r=x;b=c}else{r=c;b=x}return {r:(r+m)*255,g:(g+m)*255,b:(b+m)*255}}
export function hsvToRgb({h,s,v}){h=((h%360)+360)%360;s=clamp(s/100);v=clamp(v/100);const c=v*s,x=c*(1-Math.abs((h/60)%2-1)),m=v-c;let r=0,g=0,b=0;if(h<60){r=c;g=x}else if(h<120){r=x;g=c}else if(h<180){g=c;b=x}else if(h<240){g=x;b=c}else if(h<300){r=x;b=c}else{r=c;b=x}return {r:(r+m)*255,g:(g+m)*255,b:(b+m)*255}}
export function rgbToHsv({r,g,b}){r/=255;g/=255;b/=255;const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;let h=0;if(d){switch(max){case r:h=((g-b)/d)%6;break;case g:h=(b-r)/d+2;break;default:h=(r-g)/d+4}h*=60;if(h<0)h+=360}return {h,s:max===0?0:(d/max)*100,v:max*100}}
export function hslString(hsl){return `${Math.round(hsl.h)}°, ${Math.round(hsl.s)}%, ${Math.round(hsl.l)}%`}
export function rgbString(rgb){return `${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)}`}
export function relativeLuminance(hex){const c=hexToRgb(hex);if(!c)return 0;const vals=[c.r,c.g,c.b].map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return .2126*vals[0]+.7152*vals[1]+.0722*vals[2]}
export function contrastRatio(a,b){const l1=relativeLuminance(a),l2=relativeLuminance(b);return (Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05)}
export function colorName(hex){
  const norm=normalizeHex(hex);
  if(!norm)return 'Unknown';
  const rgb=hexToRgb(norm);
  const {r,g,b}=rgb;
  const targetLab=rgbToOklab(rgb);
  let best=null,bestDist=Infinity;
  for(const item of getNamedColorList()){
    const d=Math.sqrt((targetLab.L-item.L)**2+(targetLab.a-item.a)**2+(targetLab.bLab-item.b)**2)*100;
    if(d<bestDist){bestDist=d;best=item;if(d===0)break;}
  }
  if(best&&bestDist<=11.5)return best.name;

  const {h,l}=rgbToHsl(rgb);
  const ok=rgbToOklch(rgb);
  const spread=Math.max(r,g,b)-Math.min(r,g,b);

  if(r>=250&&g>=250&&b>=250)return 'White';
  if(r<=12&&g<=12&&b<=12)return 'Black';
  if(spread<14||ok.C<0.025){
    if(l>92)return 'Off White';
    if(l>75)return 'Light Gray';
    if(l>42)return 'Neutral Gray';
    if(l>18)return 'Charcoal';
    return 'Near Black';
  }

  let family='Red';
  if((h>=345||h<15)&&l>=66)family='Coral Pink';
  else if(h>=15&&h<42)family=l<42?'Terracotta':'Orange';
  else if(h>=42&&h<68)family='Yellow';
  else if(h>=68&&h<95)family='Lime';
  else if(h>=95&&h<155)family='Green';
  else if(h>=155&&h<178)family='Teal';
  else if(h>=178&&h<200)family='Cyan';
  else if(h>=200&&h<245)family='Blue';
  else if(h>=245&&h<268)family='Indigo';
  else if(h>=268&&h<295)family='Violet';
  else if(h>=295&&h<325)family='Magenta';
  else if(h>=325&&h<345)family='Rose';

  const prefix=l<28?'Deep ':l>78&&family!=='Coral Pink'?'Light ':ok.C<0.075?'Muted ':'';
  return `${prefix}${family}`;
}

export function colorFormats(hex){
  const h=normalizeHex(hex)||'#000000',rgb=hexToRgb(h),hsl=rgbToHsl(rgb),ok=rgbToOklch(rgb);
  const rad=ok.h*Math.PI/180,lab=`oklab(${ok.L.toFixed(3)} ${(ok.C*Math.cos(rad)).toFixed(3)} ${(ok.C*Math.sin(rad)).toFixed(3)})`;
  const max=Math.max(rgb.r,rgb.g,rgb.b)/255,k=1-max,c=max===0?0:(1-rgb.r/255-k)/(1-k),m=max===0?0:(1-rgb.g/255-k)/(1-k),y=max===0?0:(1-rgb.b/255-k)/(1-k);
  const cmyk=`cmyk(${[c,m,y,k].map(v=>Math.round(v*100)+'%').join(' ')})`;
  return {HEX:h,RGB:`rgb(${rgbString(rgb)})`,HSL:`hsl(${Math.round(hsl.h)} ${Math.round(hsl.s)}% ${Math.round(hsl.l)}%)`,OKLCH:`oklch(${(ok.L*100).toFixed(1)}% ${ok.C.toFixed(3)} ${ok.h.toFixed(1)})`,OKLAB:lab,CMYK:cmyk};
}

export function rgbToOklab({r,g,b}){
  r/=255;g/=255;b/=255;
  const lin=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
  r=lin(r);g=lin(g);b=lin(b);
  const l=.4122214708*r+.5363325363*g+.0514459929*b;
  const m=.2119034982*r+.6806995451*g+.1073969566*b;
  const s=.0883024619*r+.2817188376*g+.6299787005*b;
  const l_=Math.cbrt(l),m_=Math.cbrt(m),s_=Math.cbrt(s);
  return {
    L:.2104542553*l_+.793617785*m_-.0040720468*s_,
    a:1.9779984951*l_-2.428592205*m_+.4505937099*s_,
    b:.0259040371*l_+.7827717662*m_-.808675766*s_
  };
}

export function oklabToRgb({L,a,b}){
  const l_=L+.3963377774*a+.2158037573*b;
  const m_=L-.1055613458*a-.0638541728*b;
  const s_=L-.0894841775*a-1.2914855480*b;
  const l=l_*l_*l_,m=m_*m_*m_,s=s_*s_*s_;
  let r=4.0767416621*l-3.3077115913*m+.2309699292*s;
  let g=-1.2684380046*l+2.6097574011*m-.3413193965*s;
  let bl=-.0041960863*l-.7034186147*m+1.7076147010*s;
  const delin=v=>{v=clamp(v,0,1);return v<=.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-.055};
  return {r:delin(r)*255,g:delin(g)*255,b:delin(bl)*255};
}

export function rgbToOklch(rgb){
  const {L,a,b}=rgbToOklab(rgb);
  const C=Math.sqrt(a*a+b*b),h=(Math.atan2(b,a)*180/Math.PI+360)%360;
  return {L,C,h};
}

export function oklchToRgb({L,C,h}){
  const rad=h*Math.PI/180;
  return oklabToRgb({L,a:C*Math.cos(rad),b:C*Math.sin(rad)});
}

export function mixOklch(hexA,hexB,t){
  const a=rgbToOklab(hexToRgb(hexA)),b=rgbToOklab(hexToRgb(hexB));
  return rgbToHex(oklabToRgb({L:a.L+(b.L-a.L)*t,a:a.a+(b.a-a.a)*t,b:a.b+(b.b-a.b)*t}));
}

export function mixSrgb(hexA,hexB,t){
  const a=hexToRgb(hexA),b=hexToRgb(hexB);
  return rgbToHex({r:a.r+(b.r-a.r)*t,g:a.g+(b.g-a.g)*t,b:a.b+(b.b-a.b)*t});
}

export function oklabDistance(hexA,hexB){
  const a=rgbToOklab(hexToRgb(hexA)),b=rgbToOklab(hexToRgb(hexB));
  return Math.sqrt((a.L-b.L)**2+(a.a-b.a)**2+(a.b-b.b)**2)*100;
}

const CVD_MATRICES={
  protanopia:[
    [0.152286,1.052583,-0.204868],
    [0.114503,0.786281,0.099216],
    [-0.003882,-0.048116,1.051998]
  ],
  deuteranopia:[
    [0.367322,0.860646,-0.227968],
    [0.280085,0.672501,0.047413],
    [-0.011820,0.042940,0.968881]
  ],
  tritanopia:[
    [1.255528,-0.076749,-0.178779],
    [-0.078411,0.930809,0.147602],
    [0.004733,0.691367,0.303900]
  ],
  achromatopsia:[
    [0.2126,0.7152,0.0722],
    [0.2126,0.7152,0.0722],
    [0.2126,0.7152,0.0722]
  ]
};

export function simulateCvd(hex,type){
  const rgb=hexToRgb(hex);if(!rgb)return hex;
  const m=CVD_MATRICES[type];if(!m)return normalizeHex(hex)||hex;
  const lin=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4};
  const delin=v=>{v=clamp(v,0,1);return (v<=.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-.055)*255};
  const r=lin(rgb.r),g=lin(rgb.g),b=lin(rgb.b);
  return rgbToHex({
    r:delin(m[0][0]*r+m[0][1]*g+m[0][2]*b),
    g:delin(m[1][0]*r+m[1][1]*g+m[1][2]*b),
    b:delin(m[2][0]*r+m[2][1]*g+m[2][2]*b)
  });
}

export function colorPsychology(hex){
  const rgb=hexToRgb(hex),hsl=rgbToHsl(rgb),ok=rgbToOklch(rgb);
  const {h,s,l}=hsl;
  const isNeutral=s<12;
  const warm=(h>=330||h<65)&&!isNeutral;
  const cool=(h>=155&&h<285)&&!isNeutral;
  const temperature=isNeutral?'Neutral / Achromatic':warm?'Warm / Advancing':cool?'Cool / Receding':'Transitional / Balanced';
  const weight=l<32?'Heavy · Grounding':l>74?'Airy · Expansive':'Balanced · Structural';
  const energy=s>70?'High Chromatic Voltage':s<32?'Quiet · Contemplative':'Measured · Editorial';

  const profiles=[
    {max:20,title:'Kinetic Red',traits:['Urgency','Vitality','Signal','Conviction'],note:'Commands immediate focal attention. In graphic systems, red accelerates perceived tempo and anchors primary callouts.',contexts:['Editorial focal points','Kinetic typography','Warning & signal systems','High-contrast accents']},
    {max:45,title:'Solar Orange',traits:['Warmth','Tactility','Optimism','Velocity'],note:'Bridges physical warmth with playful experimentation. Conveys creative momentum without red’s starkness.',contexts:['Studio identity','Packaging & print','Interactive highlights','Warm-surface accents']},
    {max:72,title:'Acid / Ochre Yellow',traits:['Illumination','Clarity','Invention','Alertness'],note:'The highest-luminance chromatic family. Reads as intellectual spark, daylight, or industrial caution depending on chroma.',contexts:['Annotation & markers','Bauhaus / Swiss accents','High-visibility badges','Light-field contrast']},
    {max:150,title:'Botanical & Electric Green',traits:['Growth','Equilibrium','Precision','Renewal'],note:'Spans organic calm at low chroma and synthetic, cybernetic energy at high saturation.',contexts:['Ecological systems','Data & status clarity','Botanical illustration','Technical UI states']},
    {max:200,title:'Mineral Cyan & Teal',traits:['Clarity','Depth','Synthesis','Cool Focus'],note:'Balances analytical precision with atmospheric depth. Often used where calm authority meets technical craft.',contexts:['Scientific visualization','Atmospheric backgrounds','Editorial diagrams','Calm interface accents']},
    {max:255,title:'Ultramarine & Cobalt',traits:['Structure','Trust','Depth','Spatiality'],note:'Recedes optically while maintaining strong structural presence. Historically tied to pigment craft and modern systems.',contexts:['Architectural grids','Primary brand anchors','Technical documentation','Deep contrast grounds']},
    {max:315,title:'Violet & Ultraviolet',traits:['Speculation','Imagination','Mystery','Threshold'],note:'Sits at the edge of the visible spectrum. Evokes experimental art, nocturnal light, and speculative design.',contexts:['Experimental art direction','Nocturnal palettes','Creative tooling','Expressive gradients']},
    {max:360,title:'Magenta & Rose',traits:['Expressiveness','Tension','Rebellion','Sensitivity'],note:'A non-spectral hue constructed by the eye’s red and blue cones. Inherently expressive and unconventional.',contexts:['Avant-garde print','Expressive highlights','Portrait undertones','High-contrast pairings']}
  ];

  let profile;
  if(isNeutral){
    profile=l<25
      ?{title:'Carbon & Ink',traits:['Authority','Contrast','Silence','Permanence'],note:'Absorbs light to let chromatic specimens breathe. Essential for typographic hierarchy and archival framing.',contexts:['Primary typography','Specimen framing','High-contrast grounds','Print ink']}
      :l>78
      ?{title:'Archival Paper',traits:['Space','Breath','Neutrality','Lightness'],note:'Provides an unbleached, non-glare stage where saturated hues can vibrate without visual fatigue.',contexts:['Editorial canvases','Surface backgrounds','Negative space','Soft dividers']}
      :{title:'Mineral Gray',traits:['Restraint','Objectivity','Balance','Mediation'],note:'Mediates between warm and cool accents without competing for chromatic dominance.',contexts:['Secondary UI chrome','Grid rules','Muted typography','Neutral bridges']};
  }else{
    profile=profiles.find(p=>h<=p.max)||profiles[0];
  }

  return {
    name:colorName(hex),
    title:profile.title,
    traits:profile.traits,
    note:profile.note,
    contexts:profile.contexts,
    temperature,
    weight,
    energy,
    metrics:{hue:Math.round(h),saturation:Math.round(s),lightness:Math.round(l),oklchL:Math.round(ok.L*100),oklchC:ok.C.toFixed(3)}
  };
}

export function randomHex({ minS = 38, maxS = 94, minL = 24, maxL = 76 } = {}) {
  const h = Math.floor(Math.random() * 360);
  const s = Math.round(minS + Math.random() * (maxS - minS));
  const l = Math.round(minL + Math.random() * (maxL - minL));
  return rgbToHex(hslToRgb({ h, s, l }));
}

export function randomContrastPair(minRatio = 7) {
  const darkFirst = Math.random() < 0.5;
  for (let i = 0; i < 40; i++) {
    const bg = randomHex(
      darkFirst
        ? { minS: 18, maxS: 82, minL: 10, maxL: 24 }
        : { minS: 20, maxS: 86, minL: 78, maxL: 94 }
    );
    const fg = randomHex(
      darkFirst
        ? { minS: 16, maxS: 88, minL: 78, maxL: 96 }
        : { minS: 24, maxS: 88, minL: 8, maxL: 24 }
    );
    if (contrastRatio(fg, bg) >= minRatio) {
      return { fg, bg };
    }
  }
  const bg = randomHex({ minS: 25, maxS: 85, minL: darkFirst ? 12 : 84, maxL: darkFirst ? 20 : 94 });
  return { fg: darkFirst ? '#F7F5EE' : '#141414', bg };
}
