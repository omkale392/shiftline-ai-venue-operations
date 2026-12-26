// Shared by the static demo and Node service. Predictions are advisory. Commands are the only writes.
import {classify,classes,categories,version} from './classifier.js';

export const venues = {dub:'Dublin Central', cor:'Cork Quay', gal:'Galway West'};
export const assets = {
  'K-04':['Kiosk 04','East floor','printer'],
  'P-02':['Card reader 02','Front desk','card'],
  'D-07':['Display 07','North wall','screen'],
  'AP-3':['Access point 3','Main hall','wifi'],
  'F-01':['Entrance','Front doors','building'],
  'K-06':['Kiosk 06','West floor','printer'],
  'NONE':['Unassigned','Location unknown','pin']
};
export const desks = {print:'Field support', facilities:'Facilities', network:'IT support', display:'Field support', payment:'Payments', safety:'Duty manager', unknown:'Duty manager'};
export const guides = {
  print:'Record the error code and whether the printer feeds paper. Ask field support to check the unit.',
  display:'Record whether the issue affects the picture or touch input. Send the asset ID to field support.',
  facilities:'Describe the affected area and pass it to the facilities team for inspection.',
  network:'Check which devices reported a lost connection and send the scope of the outage to IT.',
  payment:'Flag the reader for payments support. Keep card and customer details out of the report.',
  safety:'Notify the duty manager immediately and follow the venue’s emergency procedures. This demo does not notify anyone.',
  unknown:'Confirm the location and fault with the reporter before assigning a specialist.'
};
const urgent = /\b(smok(?:e|ing|ey|y)|fir[e]|injur\w*|sparks?|sparking|gas leak|burn(?:t|ing)|electric shock|exposed wir\w*|collapsed?|flames?|emergency|overheat\w*|live wire|hurt|broken glass|melting)\b/i;
const owns = (obj,k)=>typeof k==='string' && Object.hasOwn(obj,k);
export function triage(state,report) {
  const prediction=classify(report.note);
  const safety=urgent.test(report.note) || (prediction.label==='safety' && !prediction.abstain);
  const manual=!safety && (prediction.abstain || report.asset==='NONE');
  const kind=safety?'safety':manual?'unknown':prediction.label;
  const priority=safety?'Urgent':['payment','network'].includes(kind)?'High':'Normal';
  const candidates=(manual || safety) ? [] : state.tickets.filter(t=>
    t.venue===report.venue && t.asset===report.asset && t.kind===kind && t.status!=='Closed');
  const match=candidates.length===1 ? candidates[0]:null;
  return {prediction,manual,safety,kind,priority,match,ambiguous:candidates.length>1};
}

export function initial(now=Date.now()){
  const state={revision:0,reports:[],tickets:[],history:[],requests:[]};
  function add(venue,id,asset,note,age) {
    state.reports.push({venue,id:'R-'+id,asset,note,at:now-age*60000,ticket:null});
  }
  function issue(venue,id,asset,kind,title,age,status='Open',priority='Normal'){
    const ticket={venue,id:'SL-'+id,asset,kind,title,at:now-age*60000,status,priority,desk:desks[kind]};
    state.tickets.push(ticket);
    state.history.push({ticket:ticket.id,at:ticket.at,label:'Ticket opened',detail:title});
  }
  add('dub',218,'K-04','The ticket printer at kiosk 04 has jammed again. We changed the paper roll but it still won’t feed.',3);
  add('dub',217,'P-02','The front desk card reader keeps declining contactless payments. Chip and PIN still works.',8);
  add('dub',216,'AP-3','The Wi-Fi connection keeps dropping across the main hall. Three kiosks lost connection together.',14);
  add('dub',215,'D-07','The screen on the north wall flickers and goes black every few minutes.',21);
  add('dub',214,'F-01','It’s doing that thing again at the front. Can someone come over?',26);
  issue('dub',1042,'K-04','print','Receipt printer jam',37,'In progress');
  issue('dub',1041,'K-06','display','Touchscreen unresponsive',51,'Open','High');
  issue('dub',1040,'F-01','facilities','Door closer sticking',72);
  issue('dub',1039,'P-02','network','Reader loses network signal',95,'In progress');
  issue('dub',1038,'D-07','display','Monitor blacked out',109,'Closed');
  issue('cor',1037,'K-04','print','Kiosk paper feed blocked',34);
  issue('cor',1036,'P-02','payment','Contactless reader unavailable',82,'In progress','High');
  add('cor',213,'K-04','The printer is eating paper. Another jam at the kiosk.',7);
  add('cor',212,'F-01','Light at the front entrance is broken and flickering.',18);
  add('cor',211,'P-02','Contactless payments are getting declined at this card reader.',31);
  issue('gal',1035,'D-07','display','Display panel not responding',67);
  add('gal',210,'AP-3','Guest internet is down. The wifi has vanished.',6);
  add('gal',209,'K-04','Paper stuck in the printer, tickets will not print at all.',9);
  state.nextTicket=1043;
  state.nextReport=219;
  return state;
}
export class Conflict extends Error {}
export class Invalid extends Error {}
function ensure(bool,message){if(!bool)throw new Invalid(message)}
function text(value,min,max){
  ensure(typeof value==='string' && value.trim().length>=min && value.length<=max,'Check the text length and try again.');
  return value.trim();
}
export function apply(state,cmd,now=Date.now()){
  ensure(cmd && typeof cmd==='object' && typeof cmd.key==='string' && /^[\w-]{8,80}$/.test(cmd.key),'Invalid request key.');
  const prior=state.requests.find(x=>x.key===cmd.key);
  const fingerprint=JSON.stringify(cmd,Object.keys(cmd).sort());
  if(prior) {
    if(prior.fingerprint!==fingerprint) throw new Conflict('That request key was already used.');
    return {state,result:prior.result,replay:true};
  }
  if(cmd.revision!==state.revision) throw new Conflict('This queue changed. Review the latest update before continuing.');
  ensure(owns(venues,cmd.venue),'Unknown venue.');
  const next=structuredClone(state);
  const venue=cmd.venue;
  let result;
  const record=(ticket,label,detail)=>next.history.unshift({ticket:ticket.id,at:now,label,detail});
  switch(cmd.type){
    case 'report':{
      ensure(owns(assets,cmd.asset),'Unknown asset.');
      const note=text(cmd.note,5,480);
      result='R-'+next.nextReport++;
      next.reports.unshift({id:result,venue,at:now,note,asset:cmd.asset,ticket:null});
      break;
    }
    case 'review':{
      const r=next.reports.find(r=>r.id===cmd.report && r.venue===venue);
      ensure(r,'Unknown report.');
      if(r.ticket) throw new Conflict('Another reviewer has already handled this report.');
      const t=triage(next,r);
      ensure(['link','create'].includes(cmd.choice),'Choose an action.');
      if(cmd.choice==='link'){
        ensure(t.match && cmd.ticket===t.match.id,'The proposed ticket is no longer a valid match.');
        result=t.match.id;
        record(t.match,'Report '+r.id+' linked',r.note);
      }else{
        const kind=cmd.kind;
        ensure([...classes,'unknown'].includes(kind),'Choose a category.');
        ensure(!t.safety || kind==='safety','Safety referrals must go to the duty manager.');
        ensure(['Normal','High','Urgent'].includes(cmd.priority),'Choose a priority.');
        const title=text(cmd.title,3,90);
        const priority=kind==='safety'?'Urgent':cmd.priority;
        result='SL-'+next.nextTicket++;
        const ticket={id:result,venue,at:now,title,status:'Open',priority,kind,asset:r.asset,desk:desks[kind]};
        next.tickets.unshift(ticket);
        record(ticket,'Opened from '+r.id,r.note);
      }
      r.ticket=result;
      r.review={version,model:t.prediction.label,score:t.prediction.score,suggestion:t.match?.id || t.kind,
        action:cmd.choice,at:now,category:cmd.choice==='link'?t.kind:cmd.kind};
      break;
    }
    case 'advance':
    case 'note':{
      const ticket=next.tickets.find(x=>x.id===cmd.ticket && x.venue===venue);
      ensure(ticket && ticket.status!=='Closed','Choose an active ticket.');
      if(cmd.type==='advance') {
        ticket.status=ticket.status==='Open'?'In progress':'Closed';
        record(ticket,ticket.status,ticket.status==='Closed'?text(cmd.note,3,300):ticket.desk+' started work.');
      } else record(ticket,'Shift note',text(cmd.note,3,300));
      result=ticket.id;
      break;
    }
    default: throw new Invalid('Unknown action.');
  }
  next.requests.push({key:cmd.key,fingerprint,result});
  next.revision++;
  return {state:next,result,replay:false};
}

export function inVenue(state,venue){
  const reports=state.reports.filter(r=>r.venue===venue && !r.ticket);
  const tickets=state.tickets.filter(t=>t.venue===venue);
  const active=tickets.filter(t=>t.status!=='Closed');
  const high=active.filter(t=>t.priority!=='Normal').length;
  return {reports,tickets,active,high};
}
export function handover(state,venue){
  const {reports,active,tickets}=inVenue(state,venue);
  const rank={Urgent:0,High:1,Normal:2};
  const group=active.sort((a,b)=>rank[a.priority]-rank[b.priority]||a.at-b.at);
  const groups=[['Active tickets',group.map(t=>{
    const event=state.history.find(e=>e.ticket===t.id);
    return {id:t.id,line:`${t.priority} · ${t.asset} · ${t.title}`,detail:`${t.desk} · ${t.status}`,
      note:event && event.detail!==t.title ? event.detail:''};
  })],['Awaiting review',reports.slice().sort((a,b)=>rank[triage(state,a).priority]-rank[triage(state,b).priority])
    .map(r=>({id:r.id,line:r.note,detail:`${r.asset} · ${triage(state,r).safety?'Duty manager review required':'Unverified report'}`}))],
  ['Closed tickets',tickets.filter(t=>t.status==='Closed').map(t=>({
    id:t.id,line:t.title,detail:t.asset+' · '+t.desk,note:state.history.find(e=>e.ticket===t.id && e.label==='Closed')?.detail
  }))]];
  const output=['Shift handover — '+venues[venue]];
  for(const [name,items] of groups){
    output.push('',name+' ('+items.length+')');
    for(const item of items)output.push(`[${item.id}] ${item.line} — ${item.detail}`+(item.note?' · '+item.note:''));
  }
  return {groups,text:output.join('\n')};
}
