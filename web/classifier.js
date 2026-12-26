import model from './model.js';
export const {classes,version,examples} = model;
export const threshold = .46;
export const categories = {
  print:'Printer', network:'Connectivity', display:'Display', payment:'Payment terminal',
  facilities:'Facilities', safety:'Safety', unknown:'Needs review'
};

function vectorize(note) {
  const features = new Map();
  const known = new Set();
  for (const word of note.toLowerCase().match(/[a-z0-9]{3,}/g) || []) {
    const padded = '^' + word + '$';
    const add = (id,scale) => {
      const row = model.weights[id];
      if (row && !features.has(id)) features.set(id,{word, row, value:row[0]*scale});
    };
    if (model.weights['w:'+word]) known.add(word);
    add('w:'+word,1);
    for (let i=0;i<word.length;i++) add('c:'+padded.slice(i,i+3),.36);
  }
  return {features,known};
}
export function classify(note) {
  const {features,known} = vectorize(note);
  const norm = Math.hypot(...Array.from(features.values(), f => f.value)) || 1;
  const logits = model.bias.map((bias,i) => {
    let sum = bias;
    for (const f of features.values()) sum += f.row[i+1]*f.value/norm;
    return sum;
  });
  const best = Math.max(...logits);
  const exp = logits.map(n=>Math.exp(n-best));
  const denom = exp.reduce((a,b)=>a+b);
  const scores = exp.map(x=>x/denom);
  const i = logits.indexOf(best);
  const signals = new Map();
  for (const f of features.values()) {
    const contribution = f.row[i+1]*f.value/norm;
    signals.set(f.word,(signals.get(f.word)||0)+contribution);
  }
  const terms = [...signals].filter(([,n])=>n>.19).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([w])=>w);
  const sorted = [...scores].sort((a,b)=>b-a);
  const abstain = !known.size || sorted[0]<threshold || sorted[0]-sorted[1]<.14;
  return {label:classes[i],score:scores[i],scores,terms,abstain};
}
