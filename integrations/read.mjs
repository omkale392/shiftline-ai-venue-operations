import {DatabaseSync} from 'node:sqlite';
import {initial} from '../web/domain.js';
import {inspect} from '../web/tools.js';

function snapshot() {
  if(!process.env.SHIFT_DB)return initial();
  const db = new DatabaseSync(process.env.SHIFT_DB,{readOnly:true});
  try {
    return JSON.parse(db.prepare('SELECT body FROM workspace WHERE id=1').get().body);
  } finally { db.close() }
}
try {
  let body='';
  for await(const chunk of process.stdin)body+=chunk;
  const {tool,input}=JSON.parse(body);
  const demo=!process.env.SHIFT_DB;
  const payload=inspect(snapshot(), tool,input);
  process.stdout.write(JSON.stringify({source:demo?'fixture':'local_database',...payload}));
} catch {
  process.exitCode=1;
}
