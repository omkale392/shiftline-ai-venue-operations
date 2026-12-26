import {holdout} from './benchmark.js';
import {classes, classify} from './classifier.js';

export function evaluate() {
  const rows = holdout.map(([expected,text]) => ({expected,text,...classify(text)}));
  const correct = rows.filter(r=>r.expected === r.label).length;
  const accepted = rows.filter(r=>!r.abstain);
  const matrix = classes.map(a => classes.map(b=>rows.filter(r=>r.expected===a && r.label===b).length));
  const f1 = matrix.map((row,i)=>2*row[i]/(row.reduce((a,b)=>a+b)+matrix.reduce((a,b)=>a+b[i],0)));
  return {rows,correct,accepted:accepted.length,
    matched:accepted.filter(r=>r.label===r.expected).length, matrix, macroF1:f1.reduce((a,b)=>a+b)/f1.length};
}
