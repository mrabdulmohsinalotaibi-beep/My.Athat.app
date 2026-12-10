import blog from './worker.mjs';
import {magazineRoute} from "./magazine.mjs";
import {archiveRoute} from './archive.mjs';
import {brandAsset,legacyBrand} from './magazine-brand.mjs';

export default {async fetch(request,env){
 const url=new URL(request.url);
 const asset=brandAsset(request,url);if(asset)return asset;
 if(URL.canParse(url.href)&&(url.pathname==='/archive'||url.pathname.startsWith('/archive/')||url.pathname.startsWith('/api/archive/'))){
  try{const response=await archiveRoute(request,env,url);return legacyBrand(request,response,{isPrivate:true})}catch{
   return new Response('الأرشيف غير متاح الآن. حاول لاحقًا.',{status:503,headers:{'content-type':'text/plain; charset=utf-8','cache-control':'no-store','x-robots-tag':'noindex, nofollow'}});
  }
 }
 const magazine=await magazineRoute(request,env,url);if(magazine)return magazine;
 return legacyBrand(request,await blog.fetch(request));
}};
