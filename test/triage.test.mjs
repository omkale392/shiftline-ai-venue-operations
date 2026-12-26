import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {classify} from '../web/classifier.js';
import {initial,triage,apply,Conflict,Invalid,handover,inVenue} from '../web/domain.js';
import {inspect} from '../web/tools.js';
import {holdout} from '../web/benchmark.js';
import {evaluate} from '../web/metrics.js';
import {view,evidence} from '../web/views.js';

const fixture=()=>initial(10000000);
const sample=(venue='dub')=>({venue,asset:'K-04',note:'Paper lodged in the ticket printer again'});
const link={key:'review001',venue:'dub',revision:0,type:'review',report:'R-218',choice:'link',ticket:'SL-1042'};
const create={key:'create001',venue:'dub',revision:0,type:'review',report:'R-218',choice:'create',
  kind:'print',title:'Second printer problem',priority:'Normal'};

test('Browser scoring matches scikit-learn probabilities within 0.000001',()=>{
  const reference=JSON.parse(readFileSync(new URL('parity.json',import.meta.url)));
  for(const [input,probs] of reference){
    const p=classify(input);
    probs.forEach((n,i)=>assert.ok(Math.abs(p.scores[i]-n)<1e-6,input));
  }
});
test('Holdout has no training copies and prediction quality passes the demo floor',()=>{
  const train=readFileSync(new URL('../ml/train.txt',import.meta.url),'utf8').toLowerCase().split('\n');
  assert.equal(new Set(holdout.map(r=>r[1])).size,48);
  for(const [,text] of holdout)assert.ok(!train.includes(text.toLowerCase()));
  const scores=evaluate();
  assert.ok(scores.macroF1>.80 && scores.accepted>=24);
});
test('Vague and out-of-vocabulary notes are deferred',()=>{
  for(const note of ['zaffqv','🟢 🟢 🟢','It’s doing that thing again at the front. Can someone come over?']){
    assert.equal(triage(fixture(),{...sample(),note}).manual,true);
  }
});
test('Repeated words cannot increase evidence',()=>{
  assert.deepEqual(classify('printer').scores,classify('PRINTER printer printer').scores);
});
test('A likely category is insufficient without an asset',()=>{
  const t=triage(fixture(),{...sample(),asset:'NONE'});
  assert.ok(t.manual && !t.match);
});
test('An identical asset and note in three venues lead to three distinct recommendations',()=>{
  const f=fixture();
  assert.deepEqual(['dub','cor','gal'].map(v=>triage(f,sample(v)).match?.id),['SL-1042','SL-1037',undefined]);
});
test('Closed cases never qualify for automatic suggestions',()=>{
  const s=fixture();
  assert.equal(triage(s,s.reports[3]).match,null);
  assert.equal(triage(s,s.reports[3]).kind,'display');
});
test('Two matching tickets block a single suggestion',()=>{
  const {state}=apply(fixture(),create);
  const t=triage(state,sample());
  assert.ok(t.ambiguous && !t.match);
});
test('Policy overrides the model when a hazard appears with an ordinary printer fault',()=>{
  const s=fixture();
  s.reports[0].note='Paper jam in the ticket printer. Blank receipts and a smell of burning.';
  const t=triage(s,s.reports[0]);
  assert.ok(t.safety && !t.match);
  assert.throws(()=>apply(s,link),Invalid);
  assert.throws(()=>apply(s,create),Invalid);
  const next=apply(s,{...create,kind:'safety'}).state;
  assert.equal(next.tickets[0].desk,'Duty manager');
  assert.equal(next.tickets[0].priority,'Urgent');
});
test('Reject forced links across venue, fault category or ticket status',()=>{
  const f=fixture();
  for(const ticket of ['SL-1037','SL-1041','SL-1038'])assert.throws(()=>apply(f,{...link,ticket}),Invalid);
  assert.throws(()=>apply(f,{...link,venue:'cor'}),Invalid);
});
test('Link records reviewer decision and retried command adds no second event',()=>{
  const f=fixture();
  const first=apply(f,link);
  const second=apply(first.state,link);
  assert.equal(f.reports[0].ticket,null);
  assert.equal(second.replay,true);
  assert.equal(second.state.history.length,f.history.length+1);
  assert.equal(second.state.reports[0].review.action,'link');
  assert.equal(second.state.tickets.length,f.tickets.length);
  assert.equal(inVenue(second.state,'dub').reports.length,4);
});
test('Changing a payload while reusing its key is rejected',()=>{
  const first=apply(fixture(),create);
  assert.throws(()=>apply(first.state,{...create,title:'Unrelated'}),Conflict);
});
test('A stale decision and a second approval of the same report are rejected',()=>{
  const first=apply(fixture(),link);
  assert.throws(()=>apply(first.state,create),Conflict);
  assert.throws(()=>apply(first.state,{...create,revision:1}),Conflict);
});
test('Handover links to the latest note and excludes other venues',()=>{
  const s=apply(fixture(),link).state;
  const s2=apply(s,{...link,key:'note0001',revision:1,type:'note',note:'Technician arriving at seven'}).state;
  const out=handover(s2,'dub').text;
  assert.match(out,/SL-1042.*Technician arriving at seven/);
  assert.doesNotMatch(out,/SL-1037|R-218|R-213/);
});
test('Work can only close with a resolution and a closed ticket is immutable',()=>{
  const c={key:'ticket001',revision:0,venue:'dub',type:'advance',ticket:'SL-1041'};
  const started=apply(fixture(),c).state;
  const close={...c,key:'ticket002',revision:1};
  assert.throws(()=>apply(started,close),Invalid);
  const done=apply(started,{...close,note:'Replaced display'}).state;
  assert.match(handover(done,'dub').text,/SL-1041.*Replaced display/);
  assert.throws(()=>apply(done,{...close,revision:2,key:'ticket003'}),Invalid);
});
test('Operator override preserves original model result',()=>{
  const result=apply(fixture(),{...create,kind:'display'});
  assert.equal(result.state.reports[0].review.model,'print');
  assert.equal(result.state.reports[0].review.category,'display');
});
test('Read-only assistant tools use the same decisions and withhold staff notes',()=>{
  const f=fixture(),orig=structuredClone(f);
  const result=inspect(f,'preview_report',sample());
  assert.equal(result.possibleTicket,'SL-1042');
  assert.equal(result.humanApprovalRequired,true);
  assert.ok(!JSON.stringify(inspect(f,'summarise_shift',sample())).includes('Receipt printer jam'));
  assert.throws(()=>inspect(f,'advance',sample()),Invalid);
  assert.deepEqual(f,orig);
});
test('Staff text stays text in views and evidence',()=>{
  const note='Testing literal text <b>not markup</b>';
  const {state,result}=apply(fixture(),{...sample(),type:'report',key:'safe0001',revision:0,note});
  const html=view(state,{id:result,tab:'reports',page:'ops',venue:'dub'},false);
  assert.match(html,/&lt;b&gt;not markup/);
  assert.ok(!html.includes('<b>not markup'));
  assert.match(evidence(state,state.reports[0]),/MCP tool response/);
});
