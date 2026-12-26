import {venues,assets,desks,triage,Conflict,handover} from './domain.js';
import {categories} from './classifier.js';
import {evaluate} from './metrics.js';
import {serverMode,execute} from './store.js';
import {view,button,options,evidence,escapeHtml as esc,ticketDetail} from './views.js';
const $=s=>document.querySelector(s);
const root=$('#root'),dialog=$('#overlay'),toast=$('#toast');
let state, busy=false, toastTimer;
const ui={venue:'dub',page:'ops',id:null,tab:'reports',scope:'all',closed:false};
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('shiftline-'+serverMode):null;
function render(){root.innerHTML=view(state,ui,serverMode)}
function say(text){
  clearTimeout(toastTimer);
  toast.textContent=text;
  toast.hidden=false;
  toastTimer=setTimeout(()=>toast.hidden=true,3800);
}
function popup(heading,body){
  dialog.innerHTML=`<div class="spread"><h2 id="modal-title">${heading}</h2>${button('dismiss','','close','iconbtn','aria-label="Close"')}</div>${body}`;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
const submit=(title)=>`<div class="actions end submit">${button('dismiss','Cancel')}<button class="primary" type="submit">${title}</button></div>`;
const textarea=(name,title,limit=300,min=3)=>`<label>${title}<textarea name="${name}" required rows="4" maxlength="${limit}" minlength="${min}" placeholder="Use fictional details only"></textarea></label>`;
const samples={
  repeat:['K-04','The printer at kiosk four is jammed again and no receipt is coming out.'],
  urgent:['D-07','Smoke is coming from behind the display and the plug smells burnt.'],
  unclear:['NONE','The same thing happened again over here.']
};
function askReport(){
  popup('New floor report',`<p>${venues[ui.venue]} · Try an example or write your own.</p>
    <div class="actions examples">${Object.entries({repeat:'Repeat fault',urgent:'Safety alert',unclear:'Vague note'}).map(([k,s])=>
      button('example',s,null,'secondary',`data-id="${k}"`)).join('')}</div>
    <form id="report"><label>Asset<select name="asset">${options(Object.fromEntries(Object.entries(assets).map(([k,v])=>[k,v[0]+' · '+k])), 'K-04')}</select></label>
    ${textarea('note','What happened?',480,5)}
    <p class="muted">The model runs locally. This demo never contacts a real support team.</p>${submit('Analyse report')}</form>`);
}
function currentReport(){return state.reports.find(r=>r.id===ui.id && !r.ticket)}
function createTicket(){
  const r=currentReport(),t=triage(state,r);
  const kinds=t.safety?{safety:categories.safety}:categories;
  popup(t.safety?'Urgent safety referral':'Review new ticket',`<p>${esc(r.note)}</p>
    <form id="create"><label>Ticket title<input value="${esc((assets[r.asset][0]+' · '+r.note).slice(0,90))}" required name="title" maxlength="90" minlength="3"></label>
      <label>Category<select name="kind">${options(kinds,t.kind)}</select></label>
      <label>Priority<select name="priority" ${t.safety?'disabled':''}>${options({Normal:'Normal',High:'High',Urgent:'Urgent'},t.priority)}</select></label>
      <p id="assignee">Assigned to ${desks[t.kind]}</p>
      ${submit('Create ticket')}</form>`);
}
function goto(id){
  ui.page='ops';ui.tab=id.startsWith('R-')?'reports':'tickets';ui.id=id;
  if(ui.tab==='tickets')ui.closed=state.tickets.find(t=>t.id===id)?.status==='Closed';
}
function detailFocus(){
  const el=$('#detail');if(!el)return;
  el.focus({preventScroll:true});
  if(matchMedia('(max-width: 820px)').matches)el.scrollIntoView({block:'start'});
  else if(el.getBoundingClientRect().top<0)el.scrollIntoView({block:'start'});
}
async function command(data){
  if(busy)return;
  busy=true;
  try{
    const response=await execute({key:crypto.randomUUID(),revision:state.revision,venue:ui.venue,...data});
    state=response.state;
    dialog.close();
    if(data.type==='reset')Object.assign(ui,{venue:'dub',page:'ops',tab:'reports',id:null,closed:false});
    else goto(response.result);
    render();channel?.postMessage('refresh');
    say(({report:'Report analysed',review:data.choice==='link'?'Report linked to '+ui.id:'Created '+ui.id,reset:'Demo restored',note:'Shift note added',advance:'Ticket updated'})[data.type]);
    if(data.type!=='reset')detailFocus();
  }catch(err){
    if(err instanceof Conflict){
      dialog.close();state=(await execute()).state;render();
    }
    if(dialog.open){
      dialog.querySelector('.error')?.remove();
      dialog.querySelector('form').insertAdjacentHTML('beforeend',`<p class="error" role="alert">${esc(err.message)}</p>`);
    }else say(err.message);
  }finally{busy=false}
}
function exportShift(copy){
  const text=handover(state,ui.venue).text;
  if(copy){
    const fallback=()=>popup('Copy handover',`<textarea rows="12" readonly>${esc(text)}</textarea>`);
    if(navigator.clipboard)navigator.clipboard.writeText(text).then(()=>say('Handover copied'),fallback);else fallback();
  }else{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));
    a.download='handover-'+ui.venue+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  }
}
function guide(){
  popup('Try Shiftline',`<p>A duty manager has five reports waiting at Dublin Central. The first looks familiar.</p>
    <ol class="guide-list">
      <li><b>Review a repeat fault.</b> Inspect the model evidence for K-04. Link the report to the active printer ticket and add a note for the next shift.</li>
      <li><b>Try a difficult case.</b> Select New report and choose Safety alert or Vague note. See why the system refuses to suggest a link.</li>
      <li><b>Prepare a handover.</b> Every update links back to the report or ticket that produced it.</li>
      <li><b>Audit the model.</b> Open Model lab and filter for misclassifications. The test set is synthetic.</li>
    </ol><p>${serverMode?'This workspace uses a local SQLite file.':'Changes stay in this browser. Reset the demo at any time.'}</p>
    <div class="actions">${button('dismiss','Explore','layers','primary')}${serverMode?'':button('reset','Reset demo','reset')}</div>`);
}
document.addEventListener('click',event=>{
  const btn=event.target.closest('button[data-do]');
  if(!btn || busy || !state)return;
  const {do:action,id}=btn.dataset;
  switch(action){
    case 'page':ui.page=id;render();window.scrollTo(0,0);break;
    case 'tab':ui.tab=id;ui.id=null;render();break;
    case 'select':ui.id=id;render();detailFocus();break;
    case 'goto':goto(id);render();detailFocus();break;
    case 'new':askReport();break;
    case 'example':{
      const form=$('#report');form.elements.asset.value=samples[id][0];
      form.elements.note.value=samples[id][1];form.elements.note.focus();break;
    }
    case 'match':popup('Existing ticket',ticketDetail(state,triage(state,currentReport()).match,true)+button('dismiss','Back to review'));break;
    case 'explain':popup('Model evidence',evidence(state,currentReport()));break;
    case 'link':command({type:'review',choice:'link',report:ui.id,ticket:triage(state,currentReport()).match.id});break;
    case 'create':createTicket();break;
    case 'addnote':popup('Add a shift note',`<form id="note">${textarea('note','Update for '+ui.id)}${submit('Save note')}</form>`);break;
    case 'advance':
      if(state.tickets.find(t=>t.id===ui.id).status==='Open')command({type:'advance',ticket:ui.id});
      else popup('Close '+ui.id,`<form id="advance">${textarea('note','How was the issue resolved?')}${submit('Close ticket')}</form>`);
      break;
    case 'guide':guide();break;
    case 'dismiss':dialog.close();break;
    case 'reset':popup('Reset demo?',`<form id="reset"><p>Restore the original fictional reports and tickets in this browser. Any demo changes will be lost.</p>${submit('Reset demo')}</form>`);break;
    case 'run':{
      const start=performance.now();ui.result=evaluate();
      const ms=(performance.now()-start).toFixed(1);render();say(ui.result.rows.length+' cases evaluated locally in '+ms+' ms');break;
    }
    case 'copy':case 'download':exportShift(action==='copy');break;
  }
});
document.addEventListener('change',event=>{
  const el=event.target;
  if(el.id==='venue'){ui.venue=el.value;ui.id=null;render()}
  if(el.id==='closed'){ui.closed=el.checked;render()}
  if(el.id==='scope'){ui.scope=el.value;render()}
  if(el.name==='kind'){
    const select=el.form.elements.priority;
    select.disabled=el.value==='safety';if(select.disabled)select.value='Urgent';
    $('#assignee').textContent='Assigned to '+desks[el.value];
  }
});
dialog.addEventListener('submit',e=>{
  e.preventDefault();
  const values=Object.fromEntries(new FormData(e.target));
  switch(e.target.id){
    case 'report':command({type:'report',...values});break;
    case 'create':command({type:'review',choice:'create',report:ui.id,priority:'Urgent',...values});break;
    case 'reset':command({type:'reset'});break;
    default:command({type:e.target.id,ticket:ui.id,...values});
  }
});
dialog.addEventListener('click',e=>{if(e.target===dialog && e.clientX<dialog.getBoundingClientRect().left)dialog.close()});
async function init(){
  try {state=(await execute()).state;render()}
  catch {root.innerHTML='<div class="starting">Storage is unavailable. Allow site data and refresh this page.</div>'}
}
channel?.addEventListener('message',()=>{if(!busy&&!dialog.open)init()});
init();
