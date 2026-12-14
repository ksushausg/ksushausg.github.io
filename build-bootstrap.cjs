// After publishing portfolio.html and assets, generate the entry page:
// node build-bootstrap.cjs <full content commit SHA>
const fs=require('fs'),crypto=require('crypto');
(async()=>{
 const revision=process.argv[2];if(!/^[a-f0-9]{40}$/.test(revision||''))throw Error('Pass the published content commit SHA');
 const repo='ksushausg/ksushausg.github.io';
 const bases=['https://cdn.jsdelivr.net/gh/'+repo+'@'+revision+'/', 'https://raw.githubusercontent.com/'+repo+'/'+revision+'/'];
 const hash=path=>crypto.createHash('sha256').update(fs.readFileSync(path)).digest('hex');
 const hashes={'portfolio.html':hash('portfolio.html'),'projects/harmful-advice/index.html':hash('projects/harmful-advice/index.html')};
 let code=String.raw`
 (async()=>{
  const bases=BASES,hashes=HASHES,path=new URLSearchParams(location.search).get('project')==='advice'?'projects/harmful-advice/index.html':'portfolio.html';
  const hex=bytes=>Array.from(new Uint8Array(bytes)).map(v=>v.toString(16).padStart(2,'0')).join('');
  for(const base of bases){
   const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),10000);
   try{
    const response=await fetch(base+path,{signal:stop.signal});if(!response.ok)throw Error('HTTP '+response.status);
    const bytes=await response.arrayBuffer();
    if(hex(await crypto.subtle.digest('SHA-256',bytes))!==hashes[path])throw Error('Content mismatch');
    const config={bases:[base,...bases.filter(b=>b!==base)],hashes};
    const dir=path.replace(/[^/]*$/,'');
    const html=new TextDecoder().decode(bytes).replace(/<head([^>]*)>/i,'<head$1><base href="'+base+dir+'"><script>window.__portfolioDelivery='+JSON.stringify(config)+';<\/script>');
    document.open();document.write(html);document.close();return;
   }catch(error){console.warn('Document source unavailable',error.message);}
   finally{clearTimeout(timer);}
  }
  document.querySelector('#message').textContent='Не удалось загрузить портфолио. Попробуйте ещё раз.';
  document.querySelector('button').hidden=false;
 })();
`;
 code=code.replace('BASES',JSON.stringify(bases)).replace('HASHES',JSON.stringify(hashes));
 try{code=(await require('terser').minify(code)).code;}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;}
 const html='<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Xeniia — портфолио</title><style>body{margin:0;background:#070707;color:#f1f1ee;font:14px/1.4 system-ui,sans-serif;min-height:100dvh;display:grid;place-content:center;justify-items:center;text-align:center;padding:0 24px}img{width:76px;height:76px;animation:turn 5s linear infinite}button{font:inherit;background:none;color:inherit;border:0;border-bottom:1px solid;padding:8px;cursor:pointer}.hint{display:none;position:fixed;top:24px;left:20px;right:20px;color:#7c7c7f;font-size:11px}@keyframes turn{to{transform:rotate(360deg)}}@media(max-width:760px){.hint{display:block}}@media(prefers-reduced-motion:reduce){img{animation-duration:16s}}</style></head><body data-build="101-entry"><p class="hint">Для просмотра портфолио лучше использовать компьютер</p><img src="'+bases[0]+'loading-galaxy.svg" alt="Загружаю портфолио" onerror="this.onerror=null;this.src=\''+bases[1]+'loading-galaxy.svg\'"><p id="message" aria-live="polite"></p><button hidden onclick="location.reload()">Попробовать ещё раз</button><script>'+code.replace(/<\/script/gi,'<\\/script')+'</script></body></html>';
 fs.writeFileSync('index.html',html);
 console.log(JSON.stringify({entryBytes:Buffer.byteLength(html),revision,hashes}));
})().catch(e=>{console.error(e);process.exitCode=1;});
