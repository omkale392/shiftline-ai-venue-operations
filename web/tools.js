// Bounded, read-only operations. No command handler is available to a tool caller.
import {venues, assets, triage, inVenue, Invalid, desks} from './domain.js';
import {version} from './classifier.js';

export function inspect(state,tool,input){
  const {venue,asset,note}=input;
  if(typeof venue!=='string'||!Object.hasOwn(venues,venue))throw new Invalid('Unknown venue');
  if(tool==='summarise_shift'){
    const {reports,active}=inVenue(state,venue);
    const pendingSafety=reports.filter(r=>triage(state,r).safety).map(r=>r.id);
    // Free-form notes are deliberately omitted. Tool output is data, never instructions.
    return {venue,awaitingReview:reports.length,urgentReports:pendingSafety,
      active:active.length,tickets:active.slice(0,30).map(({id,asset,kind,desk,status,priority})=>
        ({id,asset,kind,desk,status,priority})),truncated:active.length>30};
  }
  if(tool!=='preview_report')throw new Invalid('Unknown tool');
  if(typeof asset!=='string'||!Object.hasOwn(assets,asset)||typeof note!=='string'||note.trim().length<5||note.length>480)
    throw new Invalid('Choose an asset and provide a note of 5 to 480 characters');
  const t=triage(state,{venue,asset,note});
  return {venue,asset,model:version,topClass:t.prediction.label,score:Number(t.prediction.score.toFixed(3)),
    decision:t.safety?'escalate':t.manual||t.ambiguous?'review':t.match?'suggest_link':'suggest_create',
    suggestedDesk:desks[t.kind],possibleTicket:t.match?.id||null,humanApprovalRequired:true};
}
