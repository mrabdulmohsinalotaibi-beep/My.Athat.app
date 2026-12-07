import {test} from 'node:test';
import assert from 'node:assert/strict';
import {archiveRoute} from './archive.mjs';
const origin='https://my.athat.app',docs='https://docs.athat.app';
const pdf=Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n');
function vault(){
 const m=new Map();return {
 keys:m,async put(key,content,meta={}){const bytes=typeof content==='string'?Buffer.from(content):Buffer.from(content);m.set(key,{key,bytes,size:bytes.length,...meta,body:bytes,json:()=>JSON.parse(bytes)})},
 async head(key){return m.get(key)||null},async get(key){return m.get(key)||null},async delete(k){m.delete(k)},
 async list({prefix}){return {objects:[...m.values()].filter(o=>o.key.startsWith(prefix)),truncated:false}},
 };
}
const wrapped=(env,path,opts={})=>{const u=new URL(path,origin);return archiveRoute(new Request(u,opts),env,u)};
function cookies(r){return r.headers.getSetCookie().map(x=>x.split(';')[0]).filter(x=>!x.endsWith('=')).join('; ')}
const submit=(cookie,details={})=>({method:'POST',headers:{cookie,origin:docs,'content-type':'application/pdf','x-archive-approved':'yes','x-archive-ref':'a'.repeat(64),'x-archive-category':'programs','x-archive-title':Buffer.from('برنامج تجريبي').toString('base64'),...details},body:pdf});
test('archive login requires a bound code; private PDFs, origin checks, update and confirmed removal',async()=>{
 const store=vault();let redeem,owner='1'.repeat(64),spent=false;
 const env={MY_ARCHIVE:store,DOCS_LINK:{async fetch(req){const j=await req.json();assert.equal(req.url,docs+'/api/my-archive/redeem');const challenge=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(j.verifier))).toString('hex');if(spent||j.code!=='a'.repeat(64)||challenge!==redeem)return Response.json({ok:false},{status:401});spent=true;return Response.json({ok:true,owner});}}};
 // An anonymous visitor sees only login guidance and cannot access even a valid-looking filename.
 const anon=await wrapped(env,'/archive/');assert.equal(anon.status,401);assert.match(await anon.text(),/الدخول بحساب مستندات الذات/);assert.match(anon.headers.get('cache-control'),/no-store/);
 assert.equal((await wrapped(env,'/archive/pdf/'+'0'.repeat(40))).status,401);
 assert.equal((await wrapped(env,'/api/archive/store',submit(''))).status,401);
 const begin=async()=>{
  spent=false;const r=await wrapped(env,'/archive/link');assert.equal(r.status,303);
  const u=new URL(r.headers.get('location'));assert.equal(u.origin,docs);
  redeem=u.searchParams.get('challenge');return {u,tmp:cookies(r)};
 };
 const {u,tmp}=await begin();const callback='/archive/auth/callback?code='+'a'.repeat(64)+'&state='+u.searchParams.get('state');
 assert.equal((await wrapped(env,callback)).status,400);
 const ownerAuth=await wrapped(env,callback,{headers:{cookie:tmp}});assert.equal(ownerAuth.status,303);
 assert.equal((await wrapped(env,callback,{headers:{cookie:tmp}})).status,401);
 const cookie=cookies(ownerAuth);assert.match(cookie,/^__Host-my_arch=/);assert.match(ownerAuth.headers.getSetCookie().at(-1),/Secure; HttpOnly/);
 assert.equal((await wrapped(env,'/api/archive/store',submit(cookie,{origin:'https://other.athat.app'}))).status,403);
 assert.equal((await wrapped(env,'/api/archive/store',submit(cookie,{'x-archive-approved':'no'}))).status,400);
 const saved=await wrapped(env,'/api/archive/store',submit(cookie));assert.equal(saved.status,200);assert.equal(saved.headers.get('access-control-allow-origin'),docs);
 const item=await saved.json();const key=new URL(item.url).pathname;const id=key.split('/').at(-1);
 assert.equal((await wrapped(env,key)).status,401);
 assert.equal((await wrapped(env,'/archive/pdf/'+id,{headers:{cookie}})).headers.get('content-type'),'application/pdf');
 const listing=await (await wrapped(env,'/archive/?category=programs',{headers:{cookie}})).text();assert.match(listing,/برنامج تجريبي/);
 const noList=await (await wrapped(env,'/archive/?category=plans',{headers:{cookie}})).text();assert.doesNotMatch(noList,/برنامج تجريبي/);
 const patched=await wrapped(env,'/api/archive/store',submit(cookie,{'x-archive-title':Buffer.from('تعديل تجريبي').toString('base64')}));assert.equal((await patched.json()).url,item.url);
 owner='2'.repeat(64);const two=await begin();const other=cookies(await wrapped(env,'/archive/auth/callback?code='+'a'.repeat(64)+'&state='+two.u.searchParams.get('state'),{headers:{cookie:two.tmp}}));
 assert.equal((await wrapped(env,'/archive/pdf/'+id,{headers:{cookie:other}})).status,404);
 const preview=await (await wrapped(env,key,{headers:{cookie}})).text(),csrf=/name="csrf" value="([a-f0-9]{64})"/.exec(preview)[1];assert.match(preview,/معاينة ملف العمل/);
 const remove=o=>wrapped(env,'/archive/remove/'+id,{method:'POST',headers:{cookie,origin},body:new URLSearchParams(o)});
 assert.equal((await remove({csrf})).status,400);assert.equal((await remove({csrf,confirm:'yes'})).status,303);
 assert.equal((await wrapped(env,key,{headers:{cookie}})).status,404);
});
