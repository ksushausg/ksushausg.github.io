// Rebuild portfolio.html after changing application JS: node build-inline.cjs
// Terser is optional; without it the same scripts are embedded unminified.
const fs=require('fs'),vm=require('vm'),zlib=require('zlib');
(async()=>{
 const files=['delivery-runtime.js','media-data.js','media.js','data.js','case-layouts.js','case-viewer.js','scene-geometry.js','graph-physics.js','idle-stars.js','main.js','book.js'];
 let code=files.map(f=>fs.readFileSync(f,'utf8')).join('\n;\n');
 try{const terser=require('terser');code=(await terser.minify(code,{compress:true,mangle:true})).code;}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;}

 const points=[];
 const rnd=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
 const normal=(a,b)=>Math.sqrt(-2*Math.log(Math.max(.0001,rnd(a))))*Math.cos(2*Math.PI*rnd(b));
 for(let i=0;i<620;i++){
  const t=rnd(i+5),arm=i%2*Math.PI,r=2+28*t;
  const angle=arm+t*Math.PI*2.35-.8;
  const spread=.8+1.6*t;
  const x=Math.cos(angle)*r+normal(i+17,i+31)*spread;
  const y=Math.sin(angle)*r+normal(i+47,i+63)*spread;
  const opacity=(.18+.65*rnd(i+77))*Math.pow(1-t,.35);
  points.push('<circle cx="'+x.toFixed(2)+'" cy="'+y.toFixed(2)+'" r="'+(.22+.46*rnd(i+81)).toFixed(2)+'" opacity="'+opacity.toFixed(2)+'"/>');
 }
 for(let i=0;i<100;i++){
  const x=normal(i+900,i+1000)*3.1,y=normal(i+1100,i+1200)*3.1;
  points.push('<circle cx="'+x.toFixed(2)+'" cy="'+y.toFixed(2)+'" r="'+(.2+.45*rnd(i+1300)).toFixed(2)+'" opacity="'+(.25+.55*rnd(i+1400)).toFixed(2)+'"/>');
 }

 const bands=new Map();
 for(const star of points){
  const [,x,y,r,alpha]=star.match(/cx="([^"]+)" cy="([^"]+)" r="([^"]+)" opacity="([^"]+)"/);
  const size=+r<.35?.5:+r<.5?.8:1.1,opacity=+alpha<.25?.2:+alpha<.5?.4:.7,key=size+':'+opacity;
  if(!bands.has(key))bands.set(key,{size,opacity,d:''});
  bands.get(key).d+='M'+x+' '+y+'h.01';
 }
 const particles=[...bands.values()].map(b=>'<path d="'+b.d+'" stroke-width="'+b.size+'" opacity="'+b.opacity+'"/>').join('');
 const svg='<svg class="load-galaxy" viewBox="-40 -40 80 80" aria-hidden="true" fill="currentColor"><defs><filter id="loader-soft" x="-35%" y="-35%" width="170%" height="170%"><feGaussianBlur stdDeviation=".65"/></filter><g id="loader-particles" fill="none" stroke="currentColor" stroke-linecap="round">'+particles+'</g></defs><use href="#loader-particles" opacity=".55" filter="url(#loader-soft)"/><use href="#loader-particles"/></svg>';
 let html=fs.readFileSync('index.template.html','utf8');
 html=html.replace(/<link rel="stylesheet" href="(style|cases|case-layout)\.css[^"]*">/g,(_,name)=>'<style>'+fs.readFileSync(name+'.css','utf8')+'</style>');
 html=html.replace(/<\/body>[\s\S]*$/,'');
 const ui='<style>#load-status{position:fixed;inset:0;z-index:45;display:grid;place-content:center;justify-items:center;gap:14px;padding:24px;text-align:center;font-size:14px;color:#f1f1ee;pointer-events:none}#load-status[hidden]{display:none}.load-galaxy{width:76px;height:76px;transform-origin:50% 50%;animation:load-turn 5s linear infinite}#load-status button{pointer-events:auto;border-bottom:1px solid currentColor}#load-status p{max-width:480px}#load-status [hidden]{display:none}@keyframes load-turn{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.load-galaxy{animation-duration:16s}}</style>\n<div id="load-status" role="status" aria-label="Загружаю портфолио">'+svg+'<p hidden></p><button type="button" hidden onclick="location.reload()">Попробовать ещё раз</button></div>\n';
 const bootstrap=String.raw`
 const status=document.getElementById('load-status');
 window.portfolioCasesReady=Promise.resolve();
 window.portfolioShowError=()=>{
  status.hidden=false;status.querySelector('svg').setAttribute('hidden','');
  const text=status.querySelector('p');text.hidden=false;
  text.textContent='Не удалось открыть портфолио. Попробуйте загрузить страницу ещё раз.';
  status.querySelector('button').hidden=false;
  status.setAttribute('aria-label','Ошибка загрузки');
 };
 const guard=setTimeout(()=>{if(document.body.dataset.portfolioReady!=='true')window.portfolioShowError();},30000);
 addEventListener('error',()=>{if(document.body.dataset.portfolioReady!=='true')window.portfolioShowError();});
`;
 const finish=String.raw`
 const status=document.getElementById('load-status');
 if(document.body.dataset.portfolioReady==='true'){status.hidden=true;}
 else window.portfolioShowError();
 const readyModel=()=>dispatchEvent(new Event('portfolio-model-ready'));
 if(window.portfolioFetchText){
  window.portfolioFetchText('model/model-lowpoly.js').then(code=>{const model=document.createElement('script');model.textContent=code;document.head.appendChild(model);readyModel();}).catch(error=>console.warn('Optional avatar unavailable',error));
 }else{
  const model=document.createElement('script');model.src='model/model-lowpoly.js?v=50';model.async=true;model.onload=readyModel;document.head.appendChild(model);
 }
`;
 html+='<!-- portfolio-inline -->\n'+ui+'<script>\n(()=>{'+bootstrap+'})();\n</script>\n<script>\ntry{\n'+code.replace(/<\/script/gi,'<\\/script')+'\n}catch(error){window.portfolioShowError();console.error(error);}\n</script>\n<script>\n(()=>{'+finish.replace('clearTimeout(guard);','')+'})();\n</script>\n</body>\n</html>\n';
 fs.writeFileSync('portfolio.html',html);
 fs.writeFileSync('loading-galaxy.svg',svg.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '));
 console.log(JSON.stringify({inlineScripts:files.length,htmlBytes:Buffer.byteLength(html),gzipBytes:zlib.gzipSync(html).length,loaderStars:points.length}));
})().catch(e=>{console.error(e);process.exitCode=1;});
