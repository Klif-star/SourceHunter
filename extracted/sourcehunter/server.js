// Server lokal (npm start) — memakai logika yang sama dengan Vercel Functions.
const http=require('http'),fs=require('fs'),path=require('path');
const{fetchHandler,pingHandler}=require('./lib/fetcher');
const PORT=+process.env.PORT||3000,HOST=process.env.HOST||'127.0.0.1';
http.createServer((q,s)=>{
  const p=new URL(q.url,'http://x').pathname;
  if(p==='/api/ping')return pingHandler(q,s);
  if(p==='/api/fetch')return fetchHandler(q,s);
  if(p==='/'||p==='/index.html')return fs.readFile(path.join(__dirname,'public','index.html'),(e,d)=>{if(e){s.writeHead(500);return s.end('index.html tidak ditemukan')}s.writeHead(200,{'content-type':'text/html; charset=utf-8'});s.end(d)});
  s.writeHead(404);s.end('Not found');
}).listen(PORT,HOST,()=>console.log(`SOURCEHUNTER berjalan di http://${HOST}:${PORT}`));
