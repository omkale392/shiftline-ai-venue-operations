import {evaluate} from '../web/metrics.js';
import {classes, version} from '../web/classifier.js';
const r = evaluate();
console.log(version,'— synthetic holdout. Rows = reference, columns = predicted.');
console.table(r.matrix.map((row,i)=>({reference:classes[i],...Object.fromEntries(row.map((n,j)=>[classes[j],n]))})));
console.log({correct:r.correct,total:r.rows.length,macroF1:r.macroF1,accepted:r.accepted,matched:r.matched});
for (const x of r.rows) if(x.abstain || x.label!==x.expected)
  console.log(x.text, x.expected,'=>', x.label,x.score.toFixed(2),x.abstain?'(abstained)':'');
if(r.macroF1<.80 || r.accepted<24) process.exitCode=1;
