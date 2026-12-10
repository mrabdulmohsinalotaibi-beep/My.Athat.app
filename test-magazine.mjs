import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import app from './gateway.mjs';
class Bucket{
 rows=new Map(); n=0;
 async get(k){const o=this.rows.get(k);return o?{etag:o.etag,json:async()=>JSON.parse(o.value)}:null}
 async put(k,value,{onlyIf}={}){const before=this.rows.get(k);if(onlyIf&&(onlyIf.etagMatches?before?.etag!==onlyIf.etagMatches:!!before))return null;const o={value,etag:''+ ++this.n};this.rows.set(k,o);return o}
 async list({prefix}){return {objects:[...this.rows.keys()].filter(k=>k.startsWith(prefix)).sort().map(key=>({key})),truncated:false}}
}
const url='https://my.athat.app',token='a'.repeat(64), csrf='b'.repeat(64), cookie='__Host-my_arch='+token, pref='magazine/v1/catalog';
function api(b,p,{owner=false,fields,foreign=false}={}){
 const h=owner?{cookie}:{};
 if(fields)Object.assign(h,{'origin':foreign?'https://example.com':url,'content-type':'application/x-www-form-urlencoded'});
 return app.fetch(new Request(url+p,{headers:h,...(fields?{method:'POST',body:new URLSearchParams(fields)}:{})}),{MY_ARCHIVE:b});
}
const defaults={type:'news',title:'خبر تجريبي',summary:'هذه نبذة اختبارية',body:'نص اختبار في بيئة معزولة',id:'',intent:'draft',csrf,etag:''};
test('public routes, legacy posts, owner gating, proposals, publishing and weekly issue',async()=>{
 const b=new Bucket();await b.put('session/'+createHash('sha256').update(token).digest('hex'),JSON.stringify({owner:'c'.repeat(64),csrf,exp:Date.now()+120000}));
 const home=await (await api(b,'/')).text();assert.match(home,/مجلة الذات/);assert.doesNotMatch(home,/انطلاق أسبوع الانضباط/);
 const articles=await (await api(b,'/articles/')).text();assert.equal((articles.match(/data-article=/g)||[]).length,39);
 for(const [,p] of articles.matchAll(/href="(\/articles\/\d+\/)"/g)){assert.equal((await api(b,p)).status,200);}
 assert.equal((await api(b,'/archive/')).status,401);
 assert.equal((await api(b,'/magazine/admin/')).status,401);
 assert.equal((await api(b,'/magazine/admin/save',{fields:defaults})).status,401);
 const suggestion={title:'اقتراح خاص <script>',body:'هذه فكرة محلية للاختبار فقط ولا تنشر حتى تُعتمد'};
 assert.equal((await api(b,'/magazine/propose/',{fields:suggestion,foreign:true})).status,403);
 assert.equal((await api(b,'/magazine/propose/',{fields:suggestion})).status,303);
 assert.doesNotMatch(await (await api(b,'/community/')).text(),/اقتراح خاص/);
 const owned=await (await api(b,'/magazine/admin/',{owner:true})).text();assert.match(owned,/اقتراح خاص &lt;script&gt;/);
 assert.equal((await api(b,'/magazine/admin/save',{owner:true,fields:{...defaults,csrf:'wrong'}})).status,403);
 assert.equal((await api(b,'/magazine/admin/save',{owner:true,fields:defaults})).status,303);
 let row=(await b.get(pref));let x=(await row.json()).records[0];
 assert.equal((await api(b,'/magazine/'+x.id+'/')).status,404);
 assert.equal((await api(b,'/magazine/admin/save',{owner:true,fields:{...defaults,id:x.id,intent:'publish',confirm:'yes'}})).status,409);
 assert.equal((await api(b,'/magazine/admin/save',{owner:true,fields:{...defaults,id:x.id,etag:row.etag,intent:'publish'}})).status,400);
 assert.equal((await api(b,'/magazine/admin/save',{owner:true,fields:{...defaults,id:x.id,etag:row.etag,intent:'publish',confirm:'yes'}})).status,303);
 assert.match(await (await api(b,'/')).text(),/خبر تجريبي/);
 assert.match(await (await api(b,'/magazine/'+x.id+'/')).text(),/شارك على واتساب/);
 row=await b.get(pref);
 const fields=[...Object.entries({...defaults,type:'issue',title:'العدد التجريبي',intent:'publish',confirm:'yes',etag:row.etag}),['refs',x.id],['refs','1564']];
 assert.equal((await api(b,'/magazine/admin/save',{owner:true,fields})).status,303);
 const issue=(await (await b.get(pref)).json()).records.find(y=>y.type==='issue');
 assert.equal(issue.number,1);
 const detail=await (await api(b,'/issues/'+issue.id+'/')).text();
 assert.match(detail,/خبر تجريبي/);assert.match(detail,/\/articles\/1564\//);assert.match(await (await api(b,'/')).text(),/العدد التجريبي/);
 assert.equal((await api(b,'/issues/'+x.id+'/')).status,404);
});
