// Optional, single-operator reference service for local use. No authentication. Bind to loopback only.
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {apply,initial,Conflict,Invalid} from './web/domain.js';

export function openWorkspace(file) {
  const db=new DatabaseSync(file);
  db.exec('PRAGMA busy_timeout = 2500; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY, body TEXT NOT NULL)');
  db.prepare('INSERT OR IGNORE INTO workspace(id,body) VALUES (1,?)').run(JSON.stringify(initial()));
  const read=db.prepare('SELECT body FROM workspace WHERE id=1');
  const write=db.prepare('UPDATE workspace SET body=? WHERE id=1');
  function transact(cmd) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const state=JSON.parse(read.get().body);
      const output=apply(state,cmd);
      if(!output.replay)write.run(JSON.stringify(output.state));
      db.exec('COMMIT');
      return output;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
  return {get:()=>JSON.parse(read.get().body),transact,close:()=>db.close()};
}

export function api(workspace) {
  return createServer(async(req,res)=>{
    const reply=(status,data)=>{
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
      res.end(JSON.stringify(data));
    };
    try {
      const host=req.headers.host;
      if(!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host))return reply(403,{error:'Loopback hosts only.'});
      if(req.headers.origin && req.headers.origin!=='http://'+host)return reply(403,{error:'Same origin only.'});
      const path=new URL(req.url,'http://'+host).pathname;
      if(path==='/api/workspace'){
        if(req.method==='GET')return reply(200,{state:workspace.get()});
        if(req.method!=='POST')return reply(405,{error:'GET or POST only.'});
        if(req.headers['content-type']?.split(';')[0]!=='application/json')return reply(415,{error:'Send JSON.'});
        let body='';
        req.setEncoding('utf8');
        for await(const chunk of req){body+=chunk;if(body.length>8192)return reply(413,{error:'Command too large.'})}
        return reply(200,workspace.transact(JSON.parse(body)));
      }
      const filename=path==='/'?'index.html':path.slice(1);
      if(req.method!=='GET'||!/^(fonts\/)?[a-zA-Z0-9_-]+\.(html|css|js|ttf|svg)$/.test(filename))
        return reply(404,{error:'Not found.'});
      const type={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',svg:'image/svg+xml',ttf:'font/ttf'}[filename.split('.').pop()];
      let content=readFileSync(new URL('./web/'+filename,import.meta.url));
      if(filename==='index.html') content=content.toString().replace('content="browser"','content="server"');
      res.writeHead(200,{'Content-Type':type,'X-Content-Type-Options':'nosniff'});
      res.end(content);
    }catch(err){
      if(err.code==='ENOENT')return reply(404,{error:'Not found.'});
      if(err instanceof Conflict)return reply(409,{error:err.message});
      if(err instanceof Invalid || err instanceof SyntaxError)return reply(400,{error:err.message});
      reply(500,{error:'Storage or server error.'});
    }
  });
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const port=Number(process.env.PORT || 8787);
  const db=openWorkspace(process.env.SHIFT_DB || 'shiftline.sqlite');
  const server=api(db);
  server.listen(port,'127.0.0.1',()=>console.log('Running at http://127.0.0.1:'+port));
  process.on('SIGINT',()=>server.close(()=>db.close()));
}
