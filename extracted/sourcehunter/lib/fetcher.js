// Logika fetch aman (SSRF-protected) — dipakai oleh api/*.js (Vercel) dan server.js (lokal)
const http=require('http'),https=require('https'),dns=require('dns').promises,net=require('net'),zlib=require('zlib');
// Vercel membatasi body respons function ±4.5 MB, jadi default 4 MB.
const MAX=+process.env.MAX_BYTES||4*1024*1024,IDLE=15000,TOTAL=25000;
const bad4=ip=>{const[a,b]=ip.split('.').map(Number);return a===0||a===10||a===127||a>=224||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&b===168)||(a===192&&b===0)||(a===100&&b>=64&&b<=127)||(a===198&&(b===18||b===19))};
const bad=ip=>{if(net.isIPv4(ip))return bad4(ip);const l=ip.toLowerCase();if(l==='::'||l==='::1')return true;if(l.startsWith('::ffff:')){const m=l.slice(7);return net.isIPv4(m)?bad4(m):true}return /^(fc|fd|fe[89ab])/.test(l)};
const MSG={ENOTFOUND:'Domain tidak ditemukan',EAI_AGAIN:'DNS gagal, coba lagi',ECONNREFUSED:'Koneksi ditolak oleh server tujuan',ECONNRESET:'Koneksi terputus',ETIMEDOUT:'Timeout',ERR_INVALID_URL:'URL tidak valid',CERT_HAS_EXPIRED:'Sertifikat SSL kedaluwarsa',DEPTH_ZERO_SELF_SIGNED_CERT:'Sertifikat SSL tidak tepercaya'};
async function resolve(u){
  if(!/^https?:$/.test(u.protocol))throw new Error('Protokol harus HTTP atau HTTPS');
  const h=u.hostname.replace(/^\[|\]$/g,'').toLowerCase();
  if(h==='localhost'||/\.(localhost|local|internal)$/.test(h))throw new Error('Host internal ditolak');
  const list=net.isIP(h)?[{address:h,family:net.isIP(h)}]:await dns.lookup(h,{all:true});
  if(!list.length||list.some(x=>bad(x.address)))throw new Error('Alamat IP internal/privat ditolak (proteksi SSRF)');
  return list[0];
}
function get(u,hops=0,dl=Date.now()+TOTAL){return new Promise(async(res,rej)=>{try{
  if(dl-Date.now()<=0)throw Object.assign(new Error('Timeout'),{code:'ETIMEDOUT'});
  const ip=await resolve(u);let t;
  const req=(u.protocol==='https:'?https:http).request(u,{method:'GET',timeout:IDLE,headers:{'user-agent':'Mozilla/5.0 SourceHunter/1.0','accept':'*/*','accept-encoding':'gzip, deflate, br'},
    lookup:(h,o,cb)=>o&&o.all?cb(null,[{address:ip.address,family:ip.family}]):cb(null,ip.address,ip.family)},r=>{
    if([301,302,303,307,308].includes(r.statusCode)&&r.headers.location){clearTimeout(t);r.resume();if(hops>=5)return rej(new Error('Terlalu banyak redirect'));let n;try{n=new URL(r.headers.location,u)}catch{return rej(new Error('Redirect tidak valid'))}return get(n,hops+1,dl).then(res,rej)}
    let s=r;const enc=r.headers['content-encoding'];
    if(enc==='gzip')s=r.pipe(zlib.createGunzip());else if(enc==='br')s=r.pipe(zlib.createBrotliDecompress());else if(enc==='deflate')s=r.pipe(zlib.createInflate());
    const ch=[];let n=0;
    s.on('data',c=>{n+=c.length;if(n>MAX){clearTimeout(t);req.destroy();rej(new Error(`Respons melebihi batas ${Math.round(MAX/1048576)} MB (batas Vercel)`))}else ch.push(c)});
    s.on('end',()=>{clearTimeout(t);res({status:r.statusCode,type:r.headers['content-type']||'application/octet-stream',url:u.href,body:Buffer.concat(ch)})});
    s.on('error',e=>{clearTimeout(t);rej(e)});
  });
  t=setTimeout(()=>req.destroy(Object.assign(new Error('Timeout'),{code:'ETIMEDOUT'})),Math.max(1,dl-Date.now()));
  req.on('timeout',()=>req.destroy(Object.assign(new Error('Timeout'),{code:'ETIMEDOUT'})));
  req.on('error',e=>{clearTimeout(t);rej(e)});req.end();
}catch(e){rej(e)}})}
const block=(q,s)=>{
  if(q.headers['sec-fetch-site']==='cross-site'){s.writeHead(403);s.end();return true}
  if(q.method!=='GET'){s.writeHead(405,{allow:'GET'});s.end();return true}
  return false;
};
async function fetchHandler(q,s){
  if(block(q,s))return;
  try{
    const raw=new URL(q.url,'http://x').searchParams.get('url')||'';
    if(raw.length>2048)throw new Error('URL terlalu panjang');
    const r=await get(new URL(raw));
    s.writeHead(200,{'content-type':'application/octet-stream','x-upstream-status':r.status,'x-final-url':r.url,'x-upstream-type':encodeURIComponent(r.type),'cache-control':'no-store'});
    s.end(r.body);
  }catch(e){s.writeHead(502,{'content-type':'application/json','cache-control':'no-store'});s.end(JSON.stringify({error:MSG[e.code]||e.message}))}
}
function pingHandler(q,s){if(block(q,s))return;s.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});s.end('{"ok":true}')}
module.exports={fetchHandler,pingHandler};
