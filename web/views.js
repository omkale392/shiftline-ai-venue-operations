import {inspect} from './tools.js';
import {icon,floor} from './visual.js';
import {assets,venues,triage,desks,guides,inVenue,handover} from './domain.js';
import {classes,categories,version,examples,threshold} from './classifier.js';
import {evaluate} from './metrics.js';
export const escapeHtml=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const esc=escapeHtml;
const pct=n=>(n*100).toFixed(1)+'%';
function age(at){
  const minutes=Math.max(0,Math.floor((Date.now()-at)/60000));
  return minutes<1?'Just now':minutes<60?minutes+'m ago':minutes<1440?Math.floor(minutes/60)+'h ago':Math.floor(minutes/1440)+'d ago';
}
const pill=(text,css='')=>`<span class="pill ${css}">${text}</span>`;
export const options=(list,sel)=>Object.entries(list).map(([v,t])=>`<option value="${v}" ${v===sel?'selected':''}>${esc(t)}</option>`).join('');
export const button=(act,txt,key,cls='secondary',more='')=>`<button type="button" class="${cls}" data-do="${act}" ${more}>${key?icon(key):''}${txt}</button>`;
const priority=p=>pill(p,p.toLowerCase());
const label=(title,value)=>`<div class="pair"><dt>${title}</dt><dd>${value}</dd></div>`;
const assetName=(id)=>assets[id][0];
function header(ui){
  return `<header><div class="wrap bar">
    <div class="wordmark"><img src="./mark.svg" alt="" width="36" height="36">Shiftline</div>
    <nav aria-label="Views">${[['ops','Operations','layers'],['shift','Handover','hand'],['lab','Model lab','pulse']].map(([v,t,k])=>
      button('page',t,k,'navbtn',`data-id="${v}" aria-current="${ui.page===v?'page':'false'}"`)).join('')}</nav>
    <div class="actions end">${button('guide','Demo guide','help','guide')}${button('new','New report','plus','primary')}</div>
  </div></header>`;
}
function banner(state,ui,data,activeAsset) {
  const stats=[[data.reports.length,'For review'],[data.active.length,'Active tickets'],[data.high,'Priority tickets']];
  return `<section class="hero">
    ${floor(activeAsset)}
    <div class="venue"><div class="eyebrow">${icon('pin',14)} Venue overview</div>
      <h1><span>${venues[ui.venue]}</span>${icon('down',22)}<select id="venue" aria-label="Switch venue">${options(venues,ui.venue)}</select></h1>
    </div>
    <div class="counts">${stats.map(([n,s])=>`<div><b>${n}</b><span>${s}</span></div>`).join('')}</div>
    <span class="demotag">Synthetic demo</span>
  </section>`;
}
function row(state,r,isReport,selected){
  const prediction=isReport?triage(state,r):null;
  const kind=prediction?.kind||r.kind;
  const title=isReport?assetName(r.asset):esc(r.title);
  const flag=prediction?.match?pill(icon('link',13)+'Repeat','repeat'):isReport&&prediction.manual?pill('Review','manual')
           :!isReport&&r.status==='Closed'?pill('Closed'):priority(prediction?.priority||r.priority);
  return `<button class="item ${selected?'chosen':''}" data-do="select" data-id="${r.id}" aria-pressed="${selected}">
    <span class="itemicon">${icon(assets[r.asset][2],21)}</span>
    <span class="rowbody"><span class="rowtitle"><b>${title}</b>${flag}</span>
      <span class="snippet">${isReport?esc(r.note):esc(r.asset+' · '+r.desk+' · '+r.status)}</span>
      <span class="metarow">${r.id}<i>·</i>${isReport?assets[r.asset][1]:categories[kind]}<i>·</i>${age(r.at)}</span>
    </span></button>`;
}
function reportDetail(state,r){
  const t=triage(state,r);
  const {match,kind,manual,safety}=t;
  const tag=t.safety?priority('Urgent'):manual?pill('Review needed','manual'):priority(t.priority);
  const heading=match?'Possible duplicate':safety?'Escalate to the duty manager':manual?'Review this report manually':'Create a new ticket';
  const desc=match?'An active ticket at this venue covers the same asset and fault category. Check the details before linking.':
    safety?guides.safety:manual?(r.asset==='NONE'?'No asset was selected. Check the location and choose the correct desk.':'The model could not reliably identify the fault. Confirm the details before choosing a category.'):
    t.ambiguous?'Several tickets could match. Review the ticket list before opening a separate case.':guides[kind];
  return `<div class="detailtop">
      <div class="eyebrow">${icon('inbox',16)} Report ${r.id} <i>·</i> ${age(r.at)}</div>${tag}
    </div>
    <h2>${assetName(r.asset)} <small>${r.asset}</small></h2>
    <div class="location">${icon('pin',16)} ${venues[r.venue]} <i>·</i> ${assets[r.asset][1]}</div>
    <blockquote>“${esc(r.note)}”</blockquote>
    <section class="analysis ${safety?'danger':''}">
      <div class="spread"><span class="aisig">${icon('spark',18)}AI triage</span>${button('explain','View evidence','pulse','textbtn')}</div>
      <h3>${heading}</h3><p>${desc}</p>
      ${match?`<button class="match" data-do="match"><span class="matchicon">${icon('ticket',21)}</span>
        <span><strong>${match.id} · ${esc(match.title)}</strong>
        <span>${match.desk} · ${match.status} · ${age(match.at)}</span></span>${icon('right')}</button>`:''}
      <dl class="facts">${label('Category',categories[kind])}${label('Model score',pct(t.prediction.score))}${label('Route to',desks[kind])}</dl>
    </section>
    <div class="decisions">${match?button('link','Link to '+match.id,'link','primary')+button('create','Create separate ticket','plus'):button('create',safety?'Review escalation':manual?'Review details':'Review ticket','pen','primary')}
    </div>`;
}
export function ticketDetail(state,t,preview=false){
  const events=state.history.filter(e=>e.ticket===t.id);
  const reviews=state.reports.filter(r=>r.ticket===t.id);
  return `<div class="detailtop"><div class="eyebrow">${icon('ticket',16)} ${t.id} <i>·</i> ${t.status}</div>${priority(t.priority)}</div>
    <h2>${esc(t.title)}</h2>
    <div class="location">${icon('pin',16)} ${venues[t.venue]} · ${assetName(t.asset)} · ${t.asset}</div>
    <dl class="facts wide">${label('Category',categories[t.kind])}${label('Assigned to',t.desk)}${label('Linked reports',reviews.length)}</dl>
    ${!preview&&t.status!=='Closed'?`<div class="actions">${button('advance',t.status==='Open'?'Start work':'Close ticket','check','primary')}${button('addnote','Add note','plus')}</div>`:''}
    <h3 class="subtitle">Ticket history</h3>
    <ol class="timeline">${events.map(e=>`<li><strong>${esc(e.label)}</strong><time>${age(e.at)}</time><p>${esc(e.detail)}</p></li>`).join('')}</ol>
    ${reviews.length?`<details><summary>Model &amp; review history</summary>${reviews.map(r=>`<p>${r.id} · ${r.review.version} · ${categories[r.review.model]} (${pct(r.review.score)}) · ${r.review.action==='link'?'Linked to this case':'Created as '+categories[r.review.category]}</p>`).join('')}</details>`:''}`;
}
function workspace(state,ui,data){
  const reporting=ui.tab==='reports';
  const list=reporting?data.reports:ui.closed?data.tickets:data.active;
  const active=list.find(x=>x.id===ui.id)||list[0];
  ui.id=active?.id;
  const tabs=[['reports','Review queue',data.reports.length],['tickets','Tickets',data.active.length]];
  return banner(state,ui,data,active?.asset)+`<div class="work">
    <section class="panel inbox"><div class="tabs">${tabs.map(([k,s,n])=>
      button('tab',s+' <b>'+n+'</b>','','tab',`data-id="${k}" aria-pressed="${ui.tab===k}"`)).join('')}</div>
      ${!reporting?`<label class="showclosed"><input id="closed" type="checkbox" ${ui.closed?'checked':''}> Include closed tickets</label>`:''}
      <div class="rows">${list.map(r=>row(state,r,reporting,r===active)).join('')||'<p class="blank">Nothing waiting here.</p>'}</div>
    </section>
    <article class="panel detail" id="detail" tabindex="-1">${active?(reporting?reportDetail(state,active):ticketDetail(state,active)):
       `<div class="empty">${icon('check',32)}<h2>${reporting?'Queue cleared':'No active tickets'}</h2>${button('page','Prepare handover','hand','primary','data-id="shift"')}</div>`}</article>
  </div>`;
}
function shift(state,ui,data) {
  const {groups}=handover(state,ui.venue);
  return `<section class="pageheading"><div><div class="eyebrow">${icon('hand')} Operations</div><h1>Shift handover</h1>
    <p>Each item links back to its report or ticket. The summary updates as the team works.</p></div>
    <div class="actions">${button('copy','Copy','copy')}${button('download','Export text','download','primary')}</div></section>
    <section class="panel handover"><div class="spread"><h2>${venues[ui.venue]}</h2><select id="venue" aria-label="Switch venue">${options(venues,ui.venue)}</select></div>
    ${groups.map(([title,items])=>`<h3>${title} <small>${items.length}</small></h3>${items.map(item=>`<button class="line" data-do="goto" data-id="${item.id}"><b>${item.id}</b><span>${esc(item.line)}
      <span>${esc(item.detail)}</span>${item.note?`<span>Latest update · ${esc(item.note)}</span>`:''}</span>${icon('right')}</button>`).join('')||'<p>None in this shift.</p>'}`).join('')}</section>`;
}
function lab(ui) {
  const result=ui.result??=evaluate();
  const samples=result.rows.filter(x=>ui.scope==='all'||(ui.scope==='review'?x.abstain:x.expected!==x.label));
  return `<section class="pageheading"><div><div class="eyebrow">${icon('pulse')} ${version} · Local inference</div><h1>Model lab</h1>
    <p>A six-class text classifier trained on ${examples} synthetic reports. The browser scores ${result.rows.length} separate examples here.</p></div>
    ${button('run','Run evaluation','run','primary')}</section>
    <section class="panel labstats">${[[result.correct+'/'+result.rows.length,'Top prediction correct'],[result.macroF1.toFixed(3),'Macro F1'],[result.rows.length-result.accepted,'Sent for manual review'],[result.matched+'/'+result.accepted,'Correct after abstention']].map(([v,k])=>`<div><strong>${v}</strong><span>${k}</span></div>`).join('')}</section>
    <section class="panel results"><div class="spread"><h2>Evaluation cases</h2><select id="scope" aria-label="Filter results">${options({all:'All cases',review:'Manual review',miss:'Misclassifications'},ui.scope)}</select></div>
    <p>The classifier abstains below ${pct(threshold)} or when the top two scores are too close. These results cover synthetic notes only. They do not estimate performance in a real venue.</p>
    <details><summary>How the model works</summary><p>Python fits a logistic regression on weighted word and character features. The browser applies the same weights locally. A low score, a margin below 14 percentage points or no recognised word calls for review. Scores measure relative model preference, not calibrated confidence.</p>
    <p>A separate policy checks safety cues, venue, asset, category and ticket status. It can block linking regardless of the score. This table tests the classifier before those rules run.</p></details>
    <div class="scroller"><table><thead><tr><th>Report</th><th>Expected</th><th>Predicted</th><th>Score</th><th>Outcome</th></tr></thead><tbody>
    ${samples.map(x=>`<tr><td>${esc(x.text)}</td><td>${categories[x.expected]}</td><td class="${x.expected!==x.label?'miss':''}">${categories[x.label]}</td><td>${pct(x.score)}</td><td>${x.abstain?pill('Review','manual'):pill(x.label===x.expected?'Correct':'Miss',x.label===x.expected?'repeat':'urgent')}</td></tr>`).join('')}
    </tbody></table></div></section>`;
}
export function evidence(state,r) {
  const t=triage(state,r),p=t.prediction;
  return `<p>This model scores the issue category. A separate set of rules checks for repeat reports.</p>
    ${classes.map((v,i)=>[v,p.scores[i]]).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="score"><span>${categories[k]}</span><meter aria-label="${categories[k]}" min="0" max="1" value="${v}"></meter><b>${pct(v)}</b></div>`).join('')}
    <h3 class="subtitle">Words supporting the top result</h3><div class="actions">${p.terms.map(w=>pill(esc(w))).join('')||'No strong terms'}</div>
    <h3 class="subtitle">Decision checks</h3>
    <p>${t.safety?'Safety cue or predicted hazard. The duty manager must review it. Linking is disabled.':t.manual?'Low model evidence or an unknown location requires a person to classify this report.':t.match?`${t.match.id} is the only active ticket in ${venues[r.venue]} with asset ${r.asset} and category ${categories[t.kind]}. A person must confirm the link.`:t.ambiguous?'More than one active ticket qualifies. No single link can be proposed.':'No active ticket at this venue has the same asset and predicted category.'}</p>
    <details><summary>Preview the MCP tool response</summary>
    <p>The local MCP server exposes this read-only function as <code>preview_report</code>. This example runs in the browser without connecting to an AI client.</p>
    <pre>${esc(JSON.stringify(inspect(state,'preview_report',r),null,2))}</pre></details>
    <p class="muted">${version} · Local logistic regression. Model scores are uncalibrated. No report is sent to an external AI service.</p>`;
}
export function view(state,ui,server) {
  const data=inVenue(state,ui.venue);
  return header(ui)+`<main class="wrap">${ui.page==='ops'?workspace(state,ui,data):ui.page==='shift'?shift(state,ui,data):lab(ui)}</main>
   <footer class="wrap"><span>${icon('info',16)} ${server?'Local SQLite workspace':'Demo data saved in this browser'} · Fictional venues</span>${server?'':button('reset','Reset demo','reset','textbtn')}</footer>`;
}
