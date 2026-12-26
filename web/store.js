import {initial, apply, Conflict} from './domain.js';
export const serverMode=document.querySelector('meta[name="storage"]').content==='server';
const database = serverMode ? null : new Promise((resolve,reject)=>{
  const open=indexedDB.open('shiftline-demo-v1',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('workspace');
  open.onerror=()=>reject(open.error);
  open.onsuccess=()=>resolve(open.result);
});
// The read, revision check and write share one read/write transaction, including across tabs.
async function transaction(command){
  const db=await database;
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('workspace','readwrite');
    const table=tx.objectStore('workspace');
    const read=table.get('main');
    let response;
    tx.oncomplete=()=>resolve(response);
    tx.onabort=()=>reject(tx.error || new Error('Storage unavailable.'));
    read.onsuccess=()=>{
      try {
        const current=read.result||initial();
        if(command?.type==='reset'){
          if(command.revision!==current.revision)throw new Conflict('Refresh before resetting.');
          response={state:{...initial(),revision:current.revision+1}};
        }else response=command?apply(current,command):{state:current};
        if(!read.result || command)table.put(response.state,'main');
      }catch(err){reject(err);tx.abort()}
    };
  });
}
export async function execute(cmd){
  if(!serverMode)return transaction(cmd);
  const response=await fetch('./api/workspace',cmd?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(cmd)}:{cache:'no-store'});
  const data=await response.json();
  if(response.status===409)throw new Conflict(data.error);
  if(!response.ok)throw new Error(data.error || 'Workspace unavailable.');
  return data;
}
