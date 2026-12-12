// Rebuild index.html after changing application JS: node build-inline.cjs
// Terser is optional; without it the same scripts are embedded unminified.
const fs=require('fs'),vm=require('vm'),zlib=require('zlib');
(async()=>{
 const files=['media-data.js','media.js','data.js','case-layouts.js','case-viewer.js','scene-geometry.js','graph-physics.js','idle-stars.js','main.js','book.js'];
 let code=files.map(f=>fs.readFileSync(f,'utf8')).join('\n;\n');
 try{const terser=require('terser');code=(await terser.minify(code,{compress:true,mangle:true})).code;}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;}
 const ctx={};vm.createContext(ctx);
 vm.runInContext(fs.readFileSync('scene-geometry.js','utf8')+'\nthis.geo=PortfolioGeometry;',ctx);
 const pattern=ctx.geo.layoutSpiral(Array(50).fill(100),360,580,60);
 const points=[];let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 const rnd=n=>{const x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);};
 for(let i=0;i<560;i++){
  const p=ctx.geo.sampleSpiral(pattern,(i+.5)/560);
  p.r+=(rnd(i+4)-.5)*12;
  const {x,y}=ctx.geo.spiralPoint(pattern,p,-.4);
  minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
  points.push('<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="'+(1.8+rnd(i+8)*2).toFixed(1)+'" opacity="'+(.35+rnd(i+12)*.65).toFixed(2)+'"/>');
 }
 const svg='<svg class="load-galaxy" viewBox="'+[minX-6,minY-6,maxX-minX+12,maxY-minY+12].map(x=>x.toFixed(1)).join(' ')+'" aria-hidden="true" fill="currentColor">'+points.join('')+'</svg>';
 let html=fs.readFileSync('index.template.html','utf8');
 html=html.replace(/<link rel="stylesheet" href="(style|cases|case-layout)\.css[^"]*">/g,(_,name)=>'<style>'+fs.readFileSync(name+'.css','utf8')+'</style>');
 html=html.replace(/<\/body>[\s\S]*$/,'');
 const ui='<style>#load-status{position:fixed;inset:0;z-index:45;display:grid;place-content:center;justify-items:center;gap:14px;padding:24px;text-align:center;font-size:14px;color:#f1f1ee;pointer-events:none}#load-status[hidden]{display:none}.load-galaxy{width:64px;height:84px;animation:load-stars 2.4s ease-in-out infinite}#load-status button{pointer-events:auto;border-bottom:1px solid currentColor}#load-status p{max-width:480px}#load-status [hidden]{display:none}@keyframes load-stars{0%,100%{opacity:.7}50%{opacity:1}}@media(prefers-reduced-motion:reduce){.load-galaxy{animation:none}}</style>\n<div id="load-status" role="status" aria-label="Загружаю портфолио">'+svg+'<p hidden></p><button type="button" hidden onclick="location.reload()">Попробовать ещё раз</button></div>\n';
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
 const model=document.createElement('script');model.src='model/model-lowpoly.js?v=50';model.async=true;
 model.onload=()=>dispatchEvent(new Event('portfolio-model-ready'));
 model.onerror=()=>console.warn('Optional avatar unavailable');
 document.head.appendChild(model);
`;
 html+='<!-- portfolio-inline -->\n'+ui+'<script>\n(()=>{'+bootstrap+'})();\n</script>\n<script>\ntry{\n'+code.replace(/<\/script/gi,'<\\/script')+'\n}catch(error){window.portfolioShowError();console.error(error);}\n</script>\n<script>\n(()=>{'+finish.replace('clearTimeout(guard);','')+'})();\n</script>\n</body>\n</html>\n';
 fs.writeFileSync('index.html',html);
 console.log(JSON.stringify({inlineScripts:files.length,htmlBytes:Buffer.byteLength(html),gzipBytes:zlib.gzipSync(html).length,loaderStars:points.length}));
})().catch(e=>{console.error(e);process.exitCode=1;});
