// Delivery is configured by the small entry page; local previews keep relative URLs.
(()=>{
 const config=window.__portfolioDelivery;if(!config)return;
 const bases=config.bases,decoder=new TextDecoder();
 const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(v=>v.toString(16).padStart(2,'0')).join('');
 async function fetchAsset(path){
  path=path.split('?')[0].replace(/^\/+/,'');
  for(const base of bases){
   const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),10000);
   try{
    const response=await fetch(base+path,{signal:stop.signal});
    if(!response.ok)throw Error('HTTP '+response.status);
    const bytes=await response.arrayBuffer();
    if(config.hashes[path]&&await digest(bytes)!==config.hashes[path])throw Error('Content mismatch');
    return {bytes,base,type:response.headers.get('content-type')||'application/octet-stream'};
   }catch(error){console.warn('Asset source unavailable',path,error.message);}
   finally{clearTimeout(timer);}
  }
  throw Error('Asset unavailable');
 }
 window.portfolioFetchText=async path=>decoder.decode((await fetchAsset(path)).bytes);
 window.portfolioFetchDocument=async path=>{
  const result=await fetchAsset(path),dir=path.split('?')[0].replace(/[^/]*$/,'');
  return decoder.decode(result.bytes).replace(/<head([^>]*)>/i,'<head$1><base href="'+result.base+dir+'">');
 };
 const watched=new WeakSet();
 function watch(img){
  if(watched.has(img))return;watched.add(img);let moved=false;
  const fallback=()=>{
   if(moved||!img.isConnected||img.complete&&img.naturalWidth)return;
   const source=img.currentSrc||img.src,base=bases.find(b=>source.startsWith(b));
   if(!base)return;moved=true;
   img.removeAttribute('srcset');img.src=bases.find(b=>b!==base)+source.slice(base.length);
  };
  img.addEventListener('error',fallback);
  setTimeout(fallback,10000);
 }
 document.querySelectorAll('img').forEach(watch);
 new MutationObserver(records=>records.forEach(record=>record.addedNodes.forEach(node=>{
  if(node.nodeType!==1)return;if(node.tagName==='IMG')watch(node);node.querySelectorAll?.('img').forEach(watch);
 }))).observe(document.documentElement,{childList:true,subtree:true});
 window.portfolioProjectURL=url=>url.includes('ksushausg.github.io/kak-progulivat-rabotu/')?location.origin+location.pathname+'?project=advice':url;
 document.addEventListener('click',async event=>{
  const a=event.target.closest('a[download]');
  if(!a||!bases.some(base=>a.href.startsWith(base)))return;
  event.preventDefault();
  try{
   const base=bases.find(b=>a.href.startsWith(b)),result=await fetchAsset(a.href.slice(base.length));
   const url=URL.createObjectURL(new Blob([result.bytes],{type:result.type})),link=document.createElement('a');
   link.href=url;link.download=a.download;link.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }catch{window.portfolioShowError?.();}
 });
})();