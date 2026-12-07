import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import app from './worker.mjs';
const root='https://my.athat.app';
async function get(p,opts){const r=await app.fetch(new Request(root+p,opts));let b=Buffer.from(await r.arrayBuffer());if(b.length&&r.headers.get('content-encoding')==='gzip')b=gunzipSync(b);return [r,b]}
const [r,home]=await get('/');assert.equal(r.status,200);const html=home.toString();
assert.match(html,/عبدالمحسن العتيبي/);assert.equal((html.match(/data-article=/g)||[]).length,39);
const entries=new Set([...html.matchAll(/href="(\/articles\/\d+\/)"/g)].map(x=>x[1]));
assert.equal(entries.size,39);let images=new Set();
for(const url of entries){
 const [res,body]=await get(url);assert.equal(res.status,200);assert.match(body.toString(),/<article class="body">/);
 assert.doesNotMatch(body.toString(),/<(?:iframe|object|embed|form)[\s>]|\son\w+=|\s(?:href|src)="javascript:/i);
 for(const i of body.toString().matchAll(/src="(\/media\/\d+.webp)"/g))images.add(i[1]);
}
assert.equal(images.size,40);for(const url of images){const [res,image]=await get(url);assert.equal(res.headers.get('content-type'),'image/webp');assert.equal(image.subarray(0,4).toString(),'RIFF')}
for(const p of ['/about/','/search.js','/style.css','/sitemap.xml','/robots.txt'])assert.equal((await get(p))[0].status,200);
assert.equal((await get('/articles/1564'))[0].headers.get('location'),'/articles/1564/');
assert.equal((await get('/2026/05/03/'+encodeURIComponent('تنمية-الدافعية')+'/'))[0].headers.get('location'),'/articles/1564/');
assert.equal((await get('/missing'))[0].status,404);assert.equal((await get('/',{method:'POST'}))[0].status,405);
console.log('39 articles, 40 image assets, routes, Arabic layout and content checks passed');
