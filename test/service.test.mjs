import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openWorkspace, api} from '../server.mjs';
import {Conflict, Invalid} from '../web/domain.js';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const cmd={type:'report',venue:'dub',revision:0,key:'request01',asset:'K-04',note:'Paper jam in the thermal printer.'};

test('SQLite persists the idempotency record across restarts',t=>{
  const dir=mkdtempSync(join(tmpdir(),'shiftline-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'test.db');
  let w=openWorkspace(path);
  const initial=w.transact(cmd);
  w.close();
  w=openWorkspace(path);
  t.after(()=>w.close());
  const second=w.transact(cmd);
  assert.ok(second.replay);
  assert.equal(initial.result,second.result);
  assert.equal(w.get().revision,1);

  const response=spawnSync(process.execPath,[fileURLToPath(new URL('../integrations/read.mjs',import.meta.url))],
    {env:{SHIFT_DB:path},input:JSON.stringify({tool:'summarise_shift',input:{venue:'dub'}}),encoding:'utf8'});
  assert.equal(response.status,0);
  assert.equal(JSON.parse(response.stdout).awaitingReview,6);
});
test('Rejected writes roll back the transaction',t=>{
  const w=openWorkspace(':memory:');t.after(()=>w.close());
  assert.throws(()=>w.transact({...cmd,note:'x'}),Invalid);
  assert.equal(w.transact(cmd).state.revision,1);
  assert.throws(()=>w.transact({...cmd,key:'request02'}),Conflict);
  assert.equal(w.get().revision,1);
});
test('Independent SQLite connections with the same revision cannot both write',t=>{
  const dir=mkdtempSync(join(tmpdir(),'shiftline-'));
  const path=join(dir,'test.db');
  const a=openWorkspace(path),b=openWorkspace(path);
  t.after(()=>{a.close();b.close();rmSync(dir,{recursive:true,force:true})});
  const before=b.get();
  a.transact(cmd);
  assert.throws(()=>b.transact({...cmd,revision:before.revision,key:'client02'}),Conflict);
  assert.equal(b.get().revision,1);
});
test('The API validates commands and reports conflicts without mutating rejected records',async t=>{
  const w=openWorkspace(':memory:'), server=api(w);
  t.after(()=>{server.close();w.close()});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  const endpoint=base+'/api/workspace';
  const send=(body,headers={})=>fetch(endpoint,{method:'POST',body:JSON.stringify(body),
    headers:{'content-type':'application/json',...headers}});
  assert.match(await (await fetch(base)).text(),/content="server"/);
  assert.equal((await send(cmd,{origin:'https://example.invalid'})).status,403);
  assert.equal((await send({...cmd,asset:'missing'})).status,400);
  assert.equal((await send({...cmd,note:'a'.repeat(9000)})).status,413);
  const attempts=await Promise.all([send(cmd),send({...cmd,key:'request02'})]);
  assert.deepEqual(attempts.map(r=>r.status).sort(),[200,409]);
  const snapshot=await (await fetch(endpoint)).json();
  assert.equal(snapshot.state.revision,1);
});
