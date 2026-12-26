import {assets} from './domain.js';
const paths={
  inbox:'M3 13 6 5h12l3 8v6H3z M3 13h5l2 3h4l2-3h5',
  layers:'m12 3 10 5-10 5L2 8z M2 12l10 5 10-5M2 16l10 5 10-5',
  swap:'M4 8h16l-4-4 M20 16H4l4 4',
  hand:'M6 4h3m6 0h3a2 2 0 0 1 2 2v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2z M9 2h6v4H9z M8 11h8M8 15h5',
  pulse:'M2 12h5l3-8 4 16 3-8h5',
  plus:'M5 12h14M12 5v14', close:'m6 6 12 12M18 6 6 18', down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4.4 2.7Q12 12.5 12 14 M12 17v.1',
  reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  printer:'M6 8V3h12v5 M6 17H3V8h18v9h-3 M6 14h12v7H6z M17 11h1 M9 17h6',
  card:'M3 5h18v14H3zM3 10h18M6 15h4',
  screen:'M3 4h18v13H3z M8 21h8m-4-4v4',
  wifi:'M2 8q10-9 20 0M5 12q7-7 14 0M8 16q4-4 8 0M12 19v.3',
  building:'M5 21V3h11v18M16 9h4v12M3 21h19M9 7h3M9 11h3M9 15h3M10 21v-2',
  pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  link:'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7L12 5M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 19',
  spark:'M10 4c.8 6 2.5 7.8 8 9-5.5 1.2-7.2 3-8 9-.8-6-2.5-7.8-8-9 5.5-1.2 7.2-3 8-9z M19 2v6 M16 5h6',
  check:'m4 12 5 5L20 6',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2',
  filter:'M3 7h3m4 0h11M3 17h11m4 0h3M6 5h4v4H6zM14 15h4v4h-4z',
  ticket:'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4z M15 8v1M15 12v1M15 16v1',
  copy:'M8 8h13v13H8zM4 16H3V3h13v1',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  note:'M5 3h14v18H5zM9 8h6m-6 4h6m-6 4h3',
  run:'M6 3l14 9-14 9z',pen:'m4 16 12-12 4 4L8 20l-5 1zM13 7l4 4',
  cross:'m12 3 10 17H2zM12 9v4m0 3v.1',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 11v6 M12 7v.1',
};
export const icon=(key,n=18)=>`<svg aria-hidden="true" width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[key]||paths.note}"/></svg>`;

// Project a small venue layout, keeping the selected device centred on its own raised marker.
const at=(x,y,z=0)=>[315+(x-y)*1.48,103+(x+y)*.5-z];
function poly(points,fill,stroke='#467b73',sw=.85) {
  return `<polygon points="${points.map(p=>at(...p).join(',')).join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
}
function box(x,y,w,h,d,lit=false) {
  const outline=lit?'#b5f884':'#56968a';
  return poly([[x,y+h,0],[x+w,y+h,0],[x+w,y+h,d],[x,y+h,d]],lit?'#4a9965':'#1a4745',outline)+
    poly([[x+w,y,0],[x+w,y+h,0],[x+w,y+h,d],[x+w,y,d]],lit?'#327252':'#103937',outline)+
    poly([[x,y,d],[x+w,y,d],[x+w,y+h,d],[x,y+h,d]],lit?'#abef88':'#28675c',outline);
}
const plan={'K-04':[41,10],'P-02':[92,47],'D-07':[-9,-72],'AP-3':[-19,12],'F-01':[22,69],'K-06':[-78,12]};
export function floor(asset){
  const grid=Array.from({length:19},(_,i)=>
    [[[-170,i*10-90],[170,i*10-90]],...[-170+i*20].map(x=>[[x,-90],[x,90]])].map(p=>
      `<polyline points="${p.map(v=>at(...v).join(',')).join(' ')}" fill="none" stroke="#448d79" opacity=".23" stroke-width=".7"/>`).join('')).join('');
  let drawing=poly([[-130,-82],[85,-82],[85,-34],[126,-34],[126,84],[-130,84]],'#123e39','#6eab94',1.3)+grid;
  for(const w of [[-130,-82,215,3],[-130,-82,3,166],[82,-82,3,48],[82,-34,44,3],[123,-34,3,118],[-130,81,130,3],[40,81,86,3],[-60,-82,3,46],[-60,-35,31,3],[0,-35,85,3],[-100,42,29,3],[-54,42,44,3]])
    drawing+=box(...w,10);
  drawing+=box(-29,-76,40,8,14,asset==='D-07');
  for(const x of [-108,-85,-48,-25,12,35,58,81]){
    for(const y of [-14,7]){
      drawing+=box(x,y,13,11,9,(x===35&&y===7&&asset==='K-04')||(x===-85&&y===7&&asset==='K-06'));
      drawing+=box(x+1,y,11,2,16,(x===35&&y===7&&asset==='K-04')||(x===-85&&y===7&&asset==='K-06'));
    }
  }
  drawing+=box(61,42,42,10,14,asset==='P-02')+box(60,52,10,17,14);
  drawing+=box(-50,55,26,12,7)+box(2,48,25,10,7);
  const markers=Object.entries(plan).sort(([a],[b])=>Number(a===asset)-Number(b===asset)).map(([id,p])=>{
    const [x,y]=at(...p,16);
    if(id!==asset)return `<circle cx="${x}" cy="${y}" r="3" fill="#8bf4c9" stroke="#105350" stroke-width="1.5" />`;
    const rise=y<68?22:37;
    return `<g transform="translate(${x} ${y})"><ellipse rx="17" ry="10" fill="#cbff94" opacity=".15"/>
      <circle r="9" fill="none" stroke="#cdff90"/><path d="M0 -4V-${rise}" stroke="#cbff94" stroke-width="1.5"/>
      <circle r="4" fill="#cdff90"/><rect x="-31" y="-${rise+23}" width="62" height="25" rx="6" fill="#c7ff8b"/>
      <text text-anchor="middle" y="-${rise+6}" font-size="14" font-weight="700" fill="#123e39">${id}</text></g>`;
  }).join('');
  return `<svg class="map" role="img" aria-label="Venue plan${plan[asset]?', '+assets[asset][0]+' selected':''}" viewBox="0 0 650 200">
    <defs><pattern id="isogrid" width="59.2" height="20" patternUnits="userSpaceOnUse"><path fill="none" stroke="#478576" opacity=".22" d="M0 0 59.2 20M0 20 59.2 0"/></pattern></defs>
    <rect width="650" height="200" fill="url(#isogrid)"/>${drawing}${markers}</svg>`;
}
