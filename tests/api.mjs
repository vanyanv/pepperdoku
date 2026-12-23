// The real leaderboard code on an in-memory Postgres, for browser tests. Port 8124.
import {createServer} from 'node:http';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
const S='/home/user/pepper/site/';const {PGlite}=await import(S+'node_modules/@electric-sql/pglite/dist/index.js');const {board}=await import(S+'server/board.js');
const db=new PGlite();await db.exec(readFileSync(S+'server/schema.sql','utf8'));const sql=async(s,...v)=>(await db.query(s.reduce((a,t,i)=>a+'$'+i+t),v)).rows;
const days=JSON.parse(readFileSync('/home/user/pepper/game/levels.json')).daily.map(d=>d.s);const b=board({sql,days:async()=>days});let n=0;
createServer(async(q,r)=>{let t='';for await(const c of q)t+=c;const h=new Headers(q.headers);h.set('x-forwarded-for','1.1.1.'+(n++%200));const o=await b[q.method](new Request('http://x'+q.url,{method:q.method,headers:h,body:q.method==='POST'?t:undefined}));r.writeHead(o.status,{'Content-Type':'application/json'});r.end(await o.text())}).listen(8124);
