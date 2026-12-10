import blog from './worker.mjs';
import {magazineRoute} from "./magazine.mjs";
import {archiveRoute} from './archive.mjs';

export default {async fetch(request,env){
 const url=new URL(request.url);
 if(URL.canParse(url.href)&&(url.pathname==='/archive'||url.pathname.startsWith('/archive/')||url.pathname.startsWith('/api/archive/'))){
  try{return await archiveRoute(request,env,url)}catch{
   return new Response('الأرشيف غير متاح الآن. حاول لاحقًا.',{status:503,headers:{'content-type':'text/plain; charset=utf-8','cache-control':'no-store','x-robots-tag':'noindex, nofollow'}});
  }
 }
 const magazine=await magazineRoute(request,env,url);if(magazine)return magazine;
 const response=await blog.fetch(request);
 if(url.origin!=='https://my.athat.app'||request.method!=='GET'||response.status!==200||!response.headers.get('content-type')?.startsWith('text/html')||typeof HTMLRewriter==='undefined')return response;
 const headers=new Headers(response.headers);
 const body=headers.get('content-encoding')==='gzip'?response.body.pipeThrough(new DecompressionStream('gzip')):response.body;
 headers.delete('content-encoding');headers.delete('content-length');
 const html=new Response(body,{status:response.status,headers});
 return new HTMLRewriter().on('header nav',{element(el){el.append('<a href="/archive/">أرشيف أعمالي</a>',{html:true});}}).transform(html);
}};
