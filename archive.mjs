const MY_ORIGIN='https://my.athat.app', DOCS_ORIGIN='https://docs.athat.app', ARCHIVE_MAX=10*1024*1024;
const acCats=Object.freeze({programs:'البرامج والأعمال',plans:'الخطط',committees:'اللجان',posters:'المنشورات التوعوية',reports:'التقارير العامة'});
const hx=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const acRandom=()=>hx(crypto.getRandomValues(new Uint8Array(32)));
const acHash=async s=>hx(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const ac64=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const acText=s=>new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(s),c=>c.charCodeAt(0)));
const acID=(v,n=64)=>typeof v==='string'&&v.length===n&&/^[a-f0-9]+$/.test(v);
const acEscape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const acCookie=(req,name)=>(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(v=>v.startsWith(name+'='))?.slice(name.length+1)||'';
const acSet=(name,value,age)=>name+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age;
const ACTEMP='__Host-my_arch_link',ACSESS='__Host-my_arch';
function acHeaders(extra={}){
 return new Headers({'cache-control':'private, no-store, max-age=0','x-robots-tag':'noindex, nofollow','x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY','content-security-policy':"default-src 'none'; style-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",...extra});
}
const acRedirect=(url,cookies=[])=>{const headers=acHeaders({location:url});cookies.forEach(c=>headers.append('set-cookie',c));return new Response(null,{status:303,headers})};
const acCors={'access-control-allow-origin':DOCS_ORIGIN,'access-control-allow-credentials':'true','vary':'Origin'};
const acJSON=(v,status=200,cors=false)=>new Response(JSON.stringify(v),{status,headers:acHeaders({'content-type':'application/json; charset=utf-8',...(cors?acCors:{})})});
function acScreen(title,markup,status=200){
 return new Response('<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+acEscape(title)+' | ماي الذات</title><link rel="stylesheet" href="/style.css"></head><body><header><div class="wrap bar"><a class="brand" href="/">ذات</a><nav><a href="/archive/">أرشيف أعمالي</a> <a href="/magazine/admin/">إدارة المجلة</a></nav></div></header><main class="wrap reader"><h1>'+acEscape(title)+'</h1>'+markup+'</main></body></html>',{status,headers:acHeaders({'content-type':'text/html; charset=utf-8'})});
}
function acLogin(again=false,status=200){
 return acScreen('أرشيف أعمالي','<div class="body"><p>هذا الأرشيف خاص بصاحب الحساب. اربط دخولك بحساب مستندات الذات لعرض ملفاتك المعتمدة.</p>'+(again?'<p>انتهى طلب الربط أو لم يكتمل. حاول من جديد.</p>':'')+'<p><a href="/archive/link">الدخول بحساب مستندات الذات ←</a></p></div>',status);
}
export async function acSession(req,env){
 const token=acCookie(req,ACSESS);if(!acID(token))return null;
 const key='session/'+await acHash(token),o=await env.MY_ARCHIVE.get(key);if(!o)return null;
 let j;try{j=await o.json()}catch{return null}
 if(!acID(j.owner)||!acID(j.csrf)||!(j.exp>Date.now()))return null;
 return {...j,key,prefix:'approved/'+j.owner+'/'};
}
async function acTakePDF(req){
 if((req.headers.get('content-type')||'').toLowerCase()!=='application/pdf'||!req.body)return null;
 const len=req.headers.get('content-length');if(len&&(!/^\d+$/.test(len)||Number(len)>ARCHIVE_MAX))return null;
 const rd=req.body.getReader(),chunks=[];let bytes=0;
 for(;;){const a=await rd.read();if(a.done)break;if((bytes+=a.value.byteLength)>ARCHIVE_MAX){await rd.cancel();return null}chunks.push(a.value)}
 if(bytes<16)return null;const file=new Uint8Array(bytes);let i=0;for(const c of chunks){file.set(c,i);i+=c.byteLength}
 const decoder=new TextDecoder('latin1');if(!/^%PDF-1\.[0-7]/.test(decoder.decode(file.subarray(0,8)))||!/%%EOF\s*$/.test(decoder.decode(file.subarray(Math.max(0,bytes-256)))))return null;
 const markup=decoder.decode(file);
 if(/\/(?:JS|JavaScript|OpenAction|AA|Launch|RichMedia|EmbeddedFile|XFA|AcroForm|ObjStm|Encrypt|SubmitForm|GoToR)\b/i.test(markup.replace(/#([0-9a-f]{2})/gi,(_,n)=>String.fromCharCode(parseInt(n,16)))))return null;
 return file;
}
function acMeta(o){
 try{const j=JSON.parse(acText(o.customMetadata.item));if(!Object.hasOwn(acCats,j.cat)||typeof j.title!=='string'||typeof j.date!=='string')return null;return j}catch{return null}
}
export async function archiveRoute(req,env,url){
 const p=url.pathname,m=req.method;
 if(!(p==='/archive'||p.startsWith('/archive/')||p.startsWith('/api/archive/')))return null;
 if(url.origin!==MY_ORIGIN)return new Response('Not found',{status:404,headers:acHeaders()});
 if(!env.MY_ARCHIVE)return acScreen('الأرشيف غير متاح','<p>حاول لاحقًا.</p>',503);
 if(p==='/archive'&&m==='GET')return acRedirect('/archive/');
 const cors=req.headers.get('origin')===DOCS_ORIGIN;
 if(p.startsWith('/api/archive/')&&m==='OPTIONS'){
  if(!cors||!['GET','POST'].includes(req.headers.get('access-control-request-method')||''))return acJSON({ok:false},403);
  return new Response(null,{status:204,headers:acHeaders({...acCors,'access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'content-type, x-archive-approved, x-archive-ref, x-archive-category, x-archive-title','access-control-max-age':'300'})});
 }
 if(p==='/archive/link'&&m==='GET'){
  const v=acRandom(),s=acRandom(),c=await acHash(v);
  return acRedirect(DOCS_ORIGIN+'/api/my-archive/authorize?challenge='+c+'&state='+s,[acSet(ACTEMP,s+'.'+v,300)]);
 }
 if(p==='/archive/auth/callback'&&m==='GET'){
  const [state,verifier,...rest]=acCookie(req,ACTEMP).split('.');
  const code=url.searchParams.get('code');
  if(rest.length||!acID(state)||!acID(verifier)||!acID(code)||url.searchParams.get('state')!==state)return acLogin(true,400);
  if(!env.DOCS_LINK?.fetch)return acLogin(true,503);
  const exchange=await env.DOCS_LINK.fetch(new Request(DOCS_ORIGIN+'/api/my-archive/redeem',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({code,verifier}),redirect:'error'}));
  if(!exchange.ok)return acLogin(true,401);const j=await exchange.json();
  if(j.ok!==true||!acID(j.owner))return acLogin(true,401);
  const token=acRandom(),key='session/'+await acHash(token),prior=await acSession(req,env);
  await env.MY_ARCHIVE.put(key,JSON.stringify({owner:j.owner,csrf:acRandom(),exp:Date.now()+8*3600000}));
  if(prior)await env.MY_ARCHIVE.delete(prior.key);
  return acRedirect('/archive/',[acSet(ACTEMP,'',0),acSet(ACSESS,token,28800)]);
 }
 if(p.startsWith('/api/archive/')&&!cors)return acJSON({ok:false},403);
 const s=await acSession(req,env);
 if(!s)return p.startsWith('/api/archive/')?acJSON({ok:false,code:'LOGIN_REQUIRED'},401,cors):acLogin(false,401);
 if(p==='/api/archive/ready'&&m==='GET')return acJSON({ok:true},200,true);
 if(p==='/api/archive/store'&&m==='POST'){
  if(req.headers.get('x-archive-approved')!=='yes')return acJSON({ok:false,code:'APPROVAL_REQUIRED'},400,true);
  const ref=req.headers.get('x-archive-ref'),cat=req.headers.get('x-archive-category'),t=req.headers.get('x-archive-title')||'';
  if(!acID(ref)||!Object.hasOwn(acCats,cat)||t.length>640||!/^[A-Za-z0-9+/]+={0,2}$/.test(t))return acJSON({ok:false,code:'INVALID_DETAILS'},400,true);
  let title;try{title=acText(t).trim()}catch{return acJSON({ok:false,code:'INVALID_DETAILS'},400,true)}
  if(title.length<2||title.length>90||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(title))return acJSON({ok:false,code:'INVALID_DETAILS'},400,true);
  const file=await acTakePDF(req);if(!file)return acJSON({ok:false,code:'INVALID_PDF'},400,true);
  const id=(await acHash(s.owner+'|'+ref)).slice(0,40);
  await env.MY_ARCHIVE.put(s.prefix+id,file,{httpMetadata:{contentType:'application/pdf'},customMetadata:{item:ac64(JSON.stringify({title,cat,date:new Date().toISOString().slice(0,10)}))}});
  return acJSON({ok:true,url:MY_ORIGIN+'/archive/item/'+id},200,true);
 }
 if(p==='/archive/logout'&&m==='POST'){
  if(req.headers.get('origin')!==MY_ORIGIN)return acScreen('طلب غير صالح','',403);
  if(Number(req.headers.get('content-length')||0)>2048)return acScreen('طلب غير صالح','',413);const f=await req.formData();if(f.get('csrf')!==s.csrf)return acScreen('طلب غير صالح','',403);
  await env.MY_ARCHIVE.delete(s.key);return acRedirect('/archive/',[acSet(ACSESS,'',0)]);
 }
 if(p==='/archive/'&&m==='GET'){
  const chosen=url.searchParams.get('category');
  const items=[];let cursor,rounds=0;
  do{const page=await env.MY_ARCHIVE.list({prefix:s.prefix,cursor,include:['customMetadata'],limit:1000});for(const o of page.objects){const j=acMeta(o),id=o.key.slice(s.prefix.length);if(j&&acID(id,40))items.push({...j,id})}cursor=page.truncated?page.cursor:undefined}while(cursor&&++rounds<5);
  items.sort((a,b)=>b.date.localeCompare(a.date)||a.title.localeCompare(b.title,'ar'));
  const tabs='<div class="chips"><a class="btn" href="/archive/">كل التصنيفات</a> '+Object.entries(acCats).map(([id,t])=>'<a class="btn" href="/archive/?category='+id+'">'+acEscape(t)+'</a>').join(' · ')+'</div>';
  const sections=Object.entries(acCats).filter(([id])=>!chosen||id===chosen).map(([key,label])=>{
   const matches=items.filter(x=>x.cat===key);
   return '<section class="body"><h2>'+acEscape(label)+'</h2>'+(matches.length?'<ul>'+matches.map(x=>'<li><a href="/archive/item/'+x.id+'">'+acEscape(x.title)+'</a> <small dir="ltr">'+acEscape(x.date)+'</small></li>').join('')+'</ul>':'<p>ما أُضيفت أعمال إلى هذا التصنيف.</p>')+'</section>';
  }).join('');
  return acScreen('أرشيف أعمالي','<p>تظهر هنا نسخ PDF التي اعتمدتها من مستندات الذات فقط.</p>'+tabs+sections+'<form method="post" action="/archive/logout"><input type="hidden" name="csrf" value="'+s.csrf+'"><button type="submit">خروج من الأرشيف</button></form>');
 }
 const match=/^\/archive\/(item|pdf|remove)\/([a-f0-9]{40})$/.exec(p);
 if(!match)return acScreen('الصفحة غير موجودة','',404);
 const [,type,id]=match,key=s.prefix+id;
 if(type==='remove'&&m==='POST'){
  if(req.headers.get('origin')!==MY_ORIGIN)return acScreen('طلب غير صالح','',403);
  if(Number(req.headers.get('content-length')||0)>2048)return acScreen('طلب غير صالح','',413);const f=await req.formData();if(f.get('csrf')!==s.csrf||f.get('confirm')!=='yes')return acScreen('لم يُحذف الملف','<p><a href="/archive/item/'+id+'">العودة إلى العمل</a></p>',400);
  await env.MY_ARCHIVE.delete(key);return acRedirect('/archive/');
 }
 if(m!=='GET'&&m!=='HEAD')return acScreen('طلب غير صالح','',405);
 if(type==='pdf'){
  const o=m==='HEAD'?await env.MY_ARCHIVE.head(key):await env.MY_ARCHIVE.get(key);if(!o)return acScreen('الملف غير متاح','',404);
  return new Response(m==='HEAD'?null:o.body,{headers:acHeaders({'content-type':'application/pdf','content-disposition':'inline; filename="approved-work.pdf"','content-length':String(o.size),'x-frame-options':'SAMEORIGIN','content-security-policy':"default-src 'none'; frame-ancestors 'self'"})});
 }
 if(type!=='item')return acScreen('الصفحة غير موجودة','',404);
 const row=await env.MY_ARCHIVE.head(key),j=row&&acMeta(row);if(!j)return acScreen('العمل غير متاح','',404);
 return acScreen(j.title,'<p>'+acEscape(acCats[j.cat])+' · <span dir="ltr">'+acEscape(j.date)+'</span></p><p><a href="/archive/pdf/'+id+'">فتح PDF في صفحة مستقلة</a> · <a href="/archive/">رجوع للأرشيف</a></p><iframe title="معاينة ملف العمل PDF" src="/archive/pdf/'+id+'" width="100%" height="620"></iframe><form method="post" action="/archive/remove/'+id+'"><input type="hidden" name="csrf" value="'+s.csrf+'"><label><input type="checkbox" name="confirm" value="yes" required> أؤكد حذف نسخة الأرشيف فقط</label> <button type="submit">حذف من الأرشيف</button></form>');
}
