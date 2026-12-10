import {acSession} from './archive.mjs';
import {css,articles,legacySection} from './magazine-design.mjs';
import {brandHead,brandSocial,mastLogo,editorialCover} from './magazine-brand.mjs';
const ORIGIN='https://my.athat.app', ROOT='magazine/v1/', INDEX=ROOT+'catalog';
const types={article:'مقال',news:'خبر',event:'فعالية',poster:'منشور توعوي',community:'مشاركة مجتمعية',issue:'عدد أسبوعي'};
const feeds={articles:'المقالات',news:'أخبار المدرسة',events:'الفعاليات',community:'المدرسة والمجتمع',issues:'الأعداد الأسبوعية'};
const legacyIds=new Set(articles.map(x=>x.id));
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const clean=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,n):'';
const idOK=x=>typeof x==='string'&&/^[0-9a-f]{32}$/.test(x);
const dateOK=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x+'T12:00:00Z').toISOString().slice(0,10)===x;
const utcDate=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const num=n=>new Intl.NumberFormat('ar-SA',{useGrouping:false}).format(n);
const hijri=x=>dateOK(x)?new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura',{dateStyle:'long',timeZone:'Asia/Riyadh'}).format(new Date(x+'T12:00:00Z')):'';
const fmt=x=>x?'<time datetime="'+e(x)+'">'+e(hijri(x))+'</time>':'';
const unique=a=>[...new Set(a)];
const order=(a,b)=>(b.publishedAt||b.published||'').localeCompare(a.publishedAt||a.published||'')||a.title.localeCompare(b.title,'ar');
function hdr(priv=false){return {'content-type':'text/html; charset=utf-8','cache-control':priv?'private, no-store':'public, max-age=60','x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY','content-security-policy':"default-src 'none'; style-src 'self'; font-src 'self'; script-src 'self'; img-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",...(priv?{'x-robots-tag':'noindex, nofollow'}:{})}}
const redirect=(to,code=303)=>new Response(null,{status:code,headers:{location:to,'cache-control':'no-store'}});
const search='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="19" height="19" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m14 14 6 6"/></svg>';
function page(title,body,{path='/',priv=false,status=200,section='',script=false,desc='مجلة مدرسية رقمية: مقالات وأخبار وفعاليات ومشاركات من المدرسة والمجتمع.'}={}){
 const links=[['/','الرئيسية','home'],['/articles/','المقالات','articles'],['/news/','الأخبار','news'],['/events/','الفعاليات','events'],['/community/','المجتمع','community'],['/issues/','الأعداد','issues']];
 return new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#14282b"><title>'+e(title)+'</title><meta name="description" content="'+e(desc)+'">'+(priv?'':'<link rel="canonical" href="'+ORIGIN+path+'"><meta property="og:title" content="'+e(title)+'"><meta property="og:description" content="'+e(desc)+'">')+'<link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/magazine.css">'+brandHead+(priv?'':brandSocial)+(script?'<script defer src="/search.js"></script>':'')+'<body class="mag"><a class="skip" href="#main">انتقل للمحتوى</a><div class="mwrap"><header class="mhead"><div class="mtop"><strong>متوسطة العلاء بن الحضرمي · مكة المكرمة</strong><span>من المدرسة إلى المجتمع</span></div><div class="mmast">'+mastLogo+'<div><div class="zeyebrow">مَجَلَّةٌ مَدْرَسِيَّةٌ رَقْمِيَّة</div><a class="zword" href="/">مجلة الذات</a><p>بإشراف عبدالمحسن العتيبي</p></div></div><nav class="mnav" aria-label="أقسام المجلة">'+links.map(([u,t,k])=>'<a href="'+u+'"'+(k===section?' aria-current="page"':'')+'>'+t+'</a>').join('')+'<a href="/articles/#q" aria-label="بحث في المقالات">'+search+'</a></nav></header><main id="main">'+body+'</main><footer class="mfoot"><a href="/issues/">الأعداد السابقة</a><a href="/articles/">المقالات</a><a href="/about/">عن صاحب المجلة</a><a href="/magazine/admin/">إدارة المجلة</a></footer></div></body></html>',{status,headers:hdr(priv)});
}
const head=(title,href,label)=>'<div class="msection"><h2>'+e(title)+'</h2>'+(href?'<a href="'+href+'">'+e(label)+' ←</a>':'')+'</div>';
const urlFor=x=>x.type==='issue'?'/issues/'+x.id+'/':'/magazine/'+x.id+'/';
const card=x=>'<article class="mcard"><b>'+e(types[x.type])+'</b><h3><a href="'+urlFor(x)+'">'+e(x.title)+'</a></h3><p>'+e(x.type==='event'&&x.eventDate?[hijri(x.eventDate),x.place].filter(Boolean).join(' · '):x.summary)+'</p></article>';
const empty=s=>'<p class="mempty">'+e(s)+'</p>';
const realArticle=x=>'<article class="mcard"><b>'+e(x.category)+'</b><h3><a href="/articles/'+x.id+'/">'+e(x.title)+'</a></h3><p>'+e(x.summary)+'</p></article>';
function home(pub){
 const issue=pub.filter(x=>x.type==='issue').sort((a,b)=>b.number-a.number)[0], news=pub.filter(x=>x.type==='news'), ev=pub.filter(x=>x.type==='event'&&x.eventDate>=utcDate()).sort((a,b)=>a.eventDate.localeCompare(b.eventDate)), community=pub.find(x=>x.type==='community');
 const hero='<section class="mcover"><div class="zcover-art"><span class="ztag">غلاف المجلة</span>'+editorialCover+'</div><div class="mintro"><small>'+(issue?'العدد '+num(issue.number):'من المدرسة إلى المجتمع')+'</small><h1>'+e(issue?.title||'مبادرات تبدأ من الفصل ويكبر أثرها في الحي')+'</h1><p>'+e(issue?.summary||'مساحة لمقالات التوجيه الطلابي وأخبار المدرسة وفعاليات المجتمع المحلي.')+'</p><a class="mbtn" href="'+(issue?urlFor(issue):'/articles/')+'">'+(issue?'تصفّح العدد':'تصفّح المقالات')+' ←</a></div></section>';
 const daily=head('اليوم في المدرسة','/news/','كل الأخبار')+(news.length?news.slice(0,3).map(x=>'<div class="mrow"><a href="'+urlFor(x)+'">'+e(x.title)+'</a>'+fmt(x.published)+'</div>').join(''):empty('تظهر أخبار المدرسة هنا بعد نشرها.'));
 const comm=head('المدرسة والمجتمع','/magazine/propose/','اقترح مشاركة')+'<div class="mcards">'+(ev[0]?card(ev[0]):'<article class="mcard"><b>الفعاليات القادمة</b><p>لا توجد فعاليات معلنة حاليًا.</p></article>')+(community?card(community):'<article class="mcard"><b>مشاركات المجتمع</b><p>نسعد بمقترحات المدرسة والأسر والمجتمع المحلي.</p></article>')+'</div>';
 const modern=pub.filter(x=>x.type==='article'||x.type==='poster').slice(0,2);
 const reading='<section id="articles">'+head('من مقالات المجلة','/articles/','كل المقالات')+'<div class="mcards">'+modern.map(card).join('')+articles.slice(0,4-modern.length).map(realArticle).join('')+'</div></section>';
 return page('مجلة الذات | عبدالمحسن العتيبي','<div class="mgrid"><div>'+hero+'</div><div>'+daily+comm+'</div></div>'+reading,{section:'home'});
}
const escBody=s=>e(s).split(/\n\s*\n+/).map(t=>'<p>'+t.replace(/\n/g,'<br>')+'</p>').join('');
const navLink=()=>'<p><a href="/magazine/admin/">العودة إلى إدارة المجلة ←</a></p>';
async function read(b,key){const o=await b.get(key);return o?{data:await o.json(),etag:o.etag}:{data:null,etag:''}}
const mlist=async b=>{const r=await read(b,INDEX);return {...r,data:r.data||{records:[]}}};
function fil(pub,f){return pub.filter(x=>({articles:['article','poster'],news:['news'],events:['event'],community:['community','event'],issues:['issue']})[f].includes(x.type))}
function feed(f,pub){
 const rows=fil(pub,f);
 if(f==='articles'){
 const extra=rows.map(x=>'<article class="card" data-article="magazine"><div class="meta"><span>'+e(types[x.type])+'</span>'+fmt(x.published)+'</div><h3><a href="'+urlFor(x)+'">'+e(x.title)+'</a></h3><p>'+e(x.summary)+'</p></article>').join('');
 const html=legacySection.replace('<div class="posts">','<div class="posts">'+extra).replace('عدد المقالات: ٣٩','عدد المقالات: '+num(articles.length+rows.length));
 return page('المقالات | مجلة الذات','<h1 class="mpagetitle">مقالات مجلة الذات</h1>'+html,{path:'/articles/',section:f,script:true});
 }
 const fallback={news:'لا توجد أخبار منشورة بعد.',events:'لا توجد فعاليات منشورة بعد.',community:'لا توجد مشاركات منشورة بعد.',issues:'لم يصدر العدد الأول بعد.'};
 return page(feeds[f]+' | مجلة الذات','<h1 class="mpagetitle">'+feeds[f]+'</h1>'+(f==='community'?'<p><a class="mbtn inv" href="/magazine/propose/">اقترح مشاركة</a></p>':'')+(rows.length?'<div class="mcards">'+rows.map(card).join('')+'</div>':empty(fallback[f])),{section:f,path:'/'+f+'/'});
}
function details(x,pub){
 const refs=(x.refs||[]).map(ref=>idOK(ref)?pub.find(y=>y.id===ref&&y.type!=='issue'):articles.find(y=>y.id===ref)).filter(Boolean);
 const extras=x.type==='issue'?head('في هذا العدد')+'<div class="mcards">'+refs.map(y=>y.type?card(y):realArticle(y)).join('')+'</div>':'';
 const title=x.type==='issue'?'العدد '+num(x.number)+' · '+x.title:x.title;
 const share='https://wa.me/?text='+encodeURIComponent(x.title+'\n'+ORIGIN+urlFor(x));
 return page(title+' | مجلة الذات','<article class="mread"><div class="mkicker">'+e(types[x.type])+' · '+fmt(x.published)+'</div><h1>'+e(title)+'</h1><p class="mlead">'+e(x.summary)+'</p>'+(x.type==='event'&&x.eventDate?'<p class="mdateline">موعد الفعالية: '+fmt(x.eventDate)+(x.place?' · '+e(x.place):'')+'</p>':'')+escBody(x.body)+extras+'<p><a class="mbtn inv" rel="noopener noreferrer" href="'+share+'">شارك على واتساب</a></p></article>',{path:urlFor(x),section:x.type==='issue'?'issues':x.type==='event'?'events':x.type==='news'?'news':x.type==='community'?'community':'articles',desc:x.summary});
}
function bad(title,status=400,priv=true){return page(title+' | مجلة الذات','<h1 class="mpagetitle">'+e(title)+'</h1><p><a href="/">العودة إلى المجلة</a></p>',{priv,status})}
async function readForm(req){
 if(req.headers.get('origin')!==ORIGIN||!req.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')||!req.body)return null;
 const stream=req.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let size=0,out='';
 try{while(true){const k=await stream.read();if(k.done)break;if((size+=k.value.byteLength)>65536){await stream.cancel();return null}out+=decoder.decode(k.value,{stream:true})}return new URLSearchParams(out+decoder.decode())}catch{return null}
}
function formStart(path){return '<form method="post" action="'+path+'" class="mform">'}
const field=(label,name,value='',max=120,tag='input',required=false)=>'<label>'+label+(tag==='textarea'?'<textarea name="'+name+'" maxlength="'+max+'" rows="'+(max>1000?9:3)+'"'+(required?' required':'')+'>'+e(value)+'</textarea>':'<input type="'+(tag==='date'?'date':'text')+'" name="'+name+'" maxlength="'+max+'" value="'+e(value)+'"'+(required?' required':'')+'>')+'</label>';
const hidden=(key,val)=>'<input type="hidden" name="'+key+'" value="'+e(val)+'">';
const submit=(name,value,label)=>'<button class="mbtn inv" type="submit" name="'+name+'" value="'+value+'">'+label+'</button>';
function edit(session,item,records,etag,proposal=''){
 const x=item||{}, chosen=new Set(x.refs||[]);
 const links=[...records.filter(y=>y.status==='published'&&y.type!=='issue'),...articles].map(y=>'<label class="mcheck"><input type="checkbox" name="refs" value="'+y.id+'"'+(chosen.has(y.id)?' checked':'')+'> '+e(y.title)+'</label>').join('');
 return formStart('/magazine/admin/save')+hidden('csrf',session.csrf)+hidden('id',x.id||'')+hidden('etag',etag)+hidden('proposal',proposal)+'<label>نوع المادة<select name="type">'+Object.entries(types).map(([k,t])=>'<option value="'+k+'"'+(x.type===k?' selected':'')+'>'+t+'</option>').join('')+'</select></label>'+field('العنوان','title',x.title,120,'input',true)+field('نبذة قصيرة للبطاقة أو الغلاف','summary',x.summary,260,'textarea',true)+field('النص','body',x.body,10000,'textarea')+'<details'+(x.type==='event'?' open':'')+'><summary>موعد ومكان الفعالية (للفعاليات فقط)</summary>'+field('موعد الفعالية (اختر التاريخ من التقويم؛ يُعرض هجريًا)','eventDate',x.eventDate,10,'date')+field('المكان','place',x.place,120)+'</details><details'+(x.type==='issue'?' open':'')+'><summary>مواد العدد الأسبوعي (للأعداد فقط)</summary><p>اختر مواد منشورة أو من مقالاتك الحالية. رقم العدد يُضاف تلقائيًا.</p><div class="mchoices">'+links+'</div></details><p class="mnote">لا تنشر أسماء الطلاب أو بياناتهم أو صورهم دون الإذن والموافقات اللازمة.</p><label class="mcheck"><input type="checkbox" value="yes" name="confirm"> راجعت المحتوى وأوافق على عرضه للعامة</label><div class="mactions">'+submit('intent','draft',x.status==='published'?'إيقاف النشر وحفظ كمسودة':'حفظ كمسودة')+submit('intent','publish',x.status==='published'?'حفظ التعديلات ونشرها':'نشر الآن')+'</div></form>';
}
const propKey=day=>ROOT+'inbox/'+day;
async function inbox(b){
 const days=(await b.list({prefix:ROOT+'inbox/',limit:1000})).objects.slice(-14).reverse();
 return (await Promise.all(days.map(o=>read(b,o.key)))).flatMap(o=>Array.isArray(o.data)?o.data:[]).slice(0,120);
}
function proposalPage(ok=false){return page('اقترح مشاركة | مجلة الذات','<div class="mread"><h1>اقترح مشاركة</h1>'+(ok?'<p>وصل اقتراحك للمراجعة. لا يظهر في المجلة إلا بعد اعتماده.</p>':'<p>عندك فكرة لمقال أو فعالية مدرسية أو مبادرة من الحي؟ أرسلها للتحرير والمراجعة. لا تكتب بيانات الطلاب أو أرقام التواصل هنا.</p>'+formStart('/magazine/propose/')+field('عنوان المقترح','title','',120,'input',true)+field('فكرة المشاركة','body','',2200,'textarea',true)+submit('intent','send','إرسال للمراجعة')+'</form>')+'</div>',{priv:true,path:'/magazine/propose/'});}
async function admin(req,url,b){
 const s=await acSession(req,{MY_ARCHIVE:b});
 if(!s)return page('إدارة مجلة الذات','<div class="mread"><h1>إدارة المجلة</h1><p>هذه اللوحة لصاحب المجلة فقط. بعد تسجيل الدخول، افتح «إدارة المجلة» من رابطها في الأرشيف أو تذييل المجلة.</p><p><a class="mbtn inv" href="/archive/link">الدخول بحساب مستندات الذات</a></p></div>',{priv:true,status:401});
 const {data,etag}=await mlist(b);const records=data.records;
 if(req.method==='POST'&&url.pathname==='/magazine/admin/save'){
  const f=await readForm(req);if(!f||f.get('csrf')!==s.csrf)return bad('هذا الطلب غير معتمد',403);
  if(f.get('etag')!==etag)return bad('تغيّرت نسخة المجلة. ارجع للإدارة وأعد فتح المادة.',409);
  const oldId=f.get('id'),old=records.find(x=>x.id===oldId);
  const type=f.get('type'),intent=f.get('intent'),title=clean(f.get('title'),120),summary=clean(f.get('summary'),260),body=clean(f.get('body'),10000);
  let eventDate=f.get('eventDate')||'';
  if((oldId&&!old)||!Object.hasOwn(types,type)||!['draft','publish'].includes(intent)||title.length<3||summary.length<5||(!old&&records.length>=500)||(old?.type==='issue'&&old.published&&type!=='issue')||((type==='event'&&eventDate)&&!dateOK(eventDate)))return bad('راجع العنوان والنبذة ونوع المادة وتاريخها.');
  if(type!=='event')eventDate='';
  const publish=intent==='publish';
  const refs=type==='issue'?unique(f.getAll('refs')).filter(id=>legacyIds.has(id)||records.some(y=>y.id===id&&y.status==='published'&&y.type!=='issue')).slice(0,40):[];
  if(publish&&(f.get('confirm')!=='yes'||(type==='issue'&&!refs.length)||(type==='event'&&!eventDate)||(!body&&type!=='issue'&&type!=='event')))return bad('للنشر: راجع المحتوى، وأكمل النص أو تفاصيل الفعالية أو مواد العدد، ثم وافق على عرضه للعامة.');
  const proposalKey=f.get('proposal')||old?.proposal||'';
  if(proposalKey&&(!idOK(proposalKey)||(!old&&records.some(x=>x.proposal===proposalKey))))return bad('هذا المقترح حُوّل إلى مادة من قبل.',409);
  const number=type==='issue'?(old?.number||(publish?Math.max(0,...records.map(x=>x.number||0))+1:0)):0;
  const effectivePublished=old?.published||(publish?utcDate():'');
  const x={id:old?.id||crypto.randomUUID().replaceAll('-',''),type,title,summary,body,status:publish?'published':'draft',published:effectivePublished,publishedAt:old?.publishedAt||(publish?new Date().toISOString():''),eventDate,place:type==='event'?clean(f.get('place'),120):'',refs,number,proposal:proposalKey,updated:new Date().toISOString()};
  const next=records.filter(y=>y.id!==x.id);next.push(x);
  const saved=await b.put(INDEX,JSON.stringify({records:next}),{onlyIf:etag?{etagMatches:etag}:{etagDoesNotMatch:'*'}});
  if(!saved)return bad('حُفظ تعديل أحدث. أعد فتح المادة قبل الحفظ.',409);
  return redirect('/magazine/admin/?saved='+intent);
 }
 if(req.method!=='GET')return bad('الطريقة غير متاحة',405);
 const editId=url.searchParams.get('edit'),proposal=url.searchParams.get('proposal');
 if(editId==='new'||editId||proposal){
  const match=editId==='new'?null:records.find(x=>x.id===editId);
  if(!match&&editId&&editId!=='new')return bad('المادة غير موجودة',404);
  const suggested=proposal&&(await inbox(b)).find(x=>x.id===proposal);
  if(proposal&&(!suggested||records.some(x=>x.proposal===proposal)))return bad('المقترح غير متاح',404);
  return page('تحرير مادة | مجلة الذات',navLink()+'<h1 class="mpagetitle">'+(match?'تعديل المادة':'إضافة مادة')+'</h1>'+edit(s,match||(suggested?{type:'community',title:suggested.title,summary:suggested.body.slice(0,240),body:suggested.body}:null),records,etag,suggested?.id),{priv:true});
 }
 const pending=(await inbox(b)).filter(x=>!records.some(y=>y.proposal===x.id));
 const msg=url.searchParams.get('saved');
 return page('إدارة مجلة الذات','<h1 class="mpagetitle">إدارة المجلة</h1>'+(msg==='publish'||msg==='draft'?'<p class="mempty" role="status">'+(msg==='publish'?'نُشرت المادة.':'حُفظت المسودة.')+'</p>':'')+'<p><a class="mbtn inv" href="?edit=new">إضافة مادة +</a></p>'+head('مواد المجلة')+(records.length?records.slice().sort((a,b)=>b.updated.localeCompare(a.updated)).map(x=>'<div class="mrow"><a href="?edit='+x.id+'">'+e(x.title)+'</a><span>'+e(types[x.type])+' · '+(x.status==='published'?'<a href="'+urlFor(x)+'">منشور ↗</a>':'مسودة خاصة')+'</span></div>').join(''):empty('ابدأ بإضافة خبر أو مقال أو فعالية أو عدد أسبوعي.'))+head('مقترحات للمراجعة')+(pending.length?pending.map(x=>'<div class="mrow"><a href="?proposal='+x.id+'">'+e(x.title)+'</a><span>فتح للمراجعة</span></div>').join(''):empty('لا توجد مقترحات جديدة.'))+'<p class="mnote">مقالاتك السابقة تظهر ضمن <a href="/articles/">مقالات المجلة</a> بروابطها الأصلية.</p>',{priv:true});
}
async function proposal(req,url,b){
 if(req.method==='GET')return proposalPage(url.searchParams.get('sent')==='1');
 if(req.method!=='POST')return bad('الطريقة غير متاحة',405);
 const f=await readForm(req);if(!f)return bad('تعذّر إرسال المقترح.',403);
 const title=clean(f.get('title'),120),body=clean(f.get('body'),2200);
 if(title.length<3||body.length<15)return bad('أضف عنوانًا وفكرة واضحة للمشاركة.');
 const key=propKey(utcDate()),r=await read(b,key),queue=Array.isArray(r.data)?r.data:[];
 if(queue.length>=20)return bad('وصلت المجلة إلى الحد اليومي للمقترحات. حاول غدًا.',429);
 if(queue.some(x=>x.title===title&&x.body===body))return redirect('/magazine/propose/?sent=1');
 const saved=await b.put(key,JSON.stringify([...queue,{id:crypto.randomUUID().replaceAll('-',''),title,body}]),{onlyIf:r.etag?{etagMatches:r.etag}:{etagDoesNotMatch:'*'}});
 if(!saved)return bad('تعذّر حفظ المقترح الآن. أعد المحاولة.',409);
 return redirect('/magazine/propose/?sent=1');
}
export async function magazineRoute(req,env,url){
 if(url.origin!==ORIGIN)return null;
 const p=url.pathname,b=env.MY_ARCHIVE;
 if(p==='/magazine.css'&&['GET','HEAD'].includes(req.method))return new Response(req.method==='HEAD'?null:css,{headers:{'content-type':'text/css; charset=utf-8','cache-control':'public, max-age=300','x-content-type-options':'nosniff'}});
 if(['/articles','/news','/events','/issues','/community','/magazine/admin','/magazine/propose'].includes(p)&&['GET','HEAD'].includes(req.method))return redirect(p+'/'+url.search,308);
 const priv=p.startsWith('/magazine/admin/')||p==='/magazine/propose/';
 if(!priv&&!['GET','HEAD'].includes(req.method))return null;
 try{
  if(p.startsWith('/magazine/admin/'))return b?await admin(req,url,b):bad('الإدارة غير متاحة الآن.',503);
  if(p==='/magazine/propose/')return b?await proposal(req,url,b):bad('المشاركة غير متاحة الآن.',503);
  const slug=Object.keys(feeds).find(f=>p==='/'+f+'/'),detail=p.match(/^\/(magazine|issues)\/([a-f0-9]{32})\/$/);
  if(p!=='/'&&!slug&&!detail)return null;
  const pub=b?(await mlist(b)).data.records.filter(x=>x.status==='published').sort(order):[];
  let response=p==='/'?home(pub):slug?feed(slug,pub):null;
  if(detail){const x=pub.find(x=>x.id===detail[2]&&(x.type==='issue')===(detail[1]==='issues'));response=x?details(x,pub):bad('المادة غير موجودة',404,false)}
  return req.method==='HEAD'?new Response(null,{status:response.status,headers:response.headers}):response;
 }catch(err){console.error('magazine request failed:',err?.name);if(priv)return bad('تعذر إكمال العملية الآن. حاول مرة أخرى.',503);return p==='/'?home([]):p==='/articles/'?feed('articles',[]):bad('القسم غير متاح الآن.',503,false)}
}
