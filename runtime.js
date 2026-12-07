const CSP="default-src 'none'; style-src 'self'; script-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors 'none'";
function response(path,status,method){
 const [type,code,data]=FILES[path];
 const h={'content-type':type,'cache-control':status===200?(type.startsWith('image/')?'public, max-age=604800':'public, max-age=300'):'no-store','content-security-policy':CSP,'x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
 if(code==='gzip')h['content-encoding']='gzip';
 const bytes=method==='HEAD'?null:Uint8Array.from(atob(data),ch=>ch.charCodeAt(0));
 return new Response(bytes,{status,headers:h,encodeBody:'manual'});
}
export default {fetch(req){
 const url=new URL(req.url),method=req.method;
 if(method!=='GET'&&method!=='HEAD')return new Response('Method Not Allowed',{status:405,headers:{allow:'GET, HEAD'}});
 let path;
 try{path=decodeURIComponent(url.pathname)}catch{return response('/404/',404,method)}
 if(!path.endsWith('/')&&Object.hasOwn(FILES,path+'/'))return new Response(null,{status:308,headers:{location:path+'/'+url.search}});
 const alias=path.endsWith('/')?path:path+'/';
 if(Object.hasOwn(ALIASES,alias))return new Response(null,{status:308,headers:{location:ALIASES[alias]+url.search}});
 if(path!=='/404/'&&Object.hasOwn(FILES,path))return response(path,200,method);
 return response('/404/',404,method);
}};
