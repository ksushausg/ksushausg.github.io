// Editable text cells and individually movable artifacts, following the Figma cases.
(() => {
  const root = document.getElementById('case');
  const desk = document.getElementById('desk');
  const esc = escapeHTML;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const icon = name => `<svg class="case-icon" width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><path d="${name==='close'?'M6 6 22 22 M22 6 6 22':name==='prev'?'M24 14H4 M12 6 4 14 12 22':'M4 14H24 M16 6 24 14 16 22'}"/></svg>`;
  const sequence = GALAXY_ORDER.filter(id => id==='cv' || CASE_LAYOUTS[id]);
  let geometry;
  document.getElementById('case-close').innerHTML=icon('close');
  let caseID, callback, opener, drag, suppressedArtifact, suppressClick = 0, topArtifact = 20, layoutFrame;
  const dialog = document.createElement('dialog');
  dialog.className = 'image-lightbox case-image-viewer';
  dialog.setAttribute('aria-label', 'Артефакт на весь экран');
  dialog.innerHTML = `<button type="button" class="lightbox-close" aria-label="Вернуться в кейс">${icon('close')}</button><img alt="" tabindex="-1"><div class="focused-artifact" hidden></div>`;
  document.body.append(dialog);
  let origin, bookArtifact, placeholder, zoomGeneration = 0;

  function closeImage(immediate = false) {
    if (!dialog.open) return;
    ++zoomGeneration;
    const finish = () => {
      dialog.close();
      root.classList.remove('is-focusing');
      if (bookArtifact) {
        placeholder.replaceWith(bookArtifact);
        bookArtifact.hidden = true;
        bookArtifact = placeholder = null;
      }
      dialog.classList.remove('has-live-artifact');
      dialog.querySelector('.focused-artifact').hidden = true;
      if (origin?.isConnected && !immediate) origin.focus({preventScroll:true});
    };
    if (!immediate && !reduced() && origin?.isConnected && !bookArtifact) {
      const image = dialog.querySelector(':scope > img');
      const from = image.getBoundingClientRect(), to = origin.getBoundingClientRect();
      const animation = image.animate([{transform:'none',opacity:1}, {
        transform:`translate(${to.x+to.width/2-from.x-from.width/2}px,${to.y+to.height/2-from.y-from.height/2}px) scale(${to.width/from.width},${to.height/from.height})`,opacity:.2
      }], {duration:180,easing:'ease-in'});
      animation.onfinish = finish;
    } else finish();
  }

  function openImage(button) {
    if (dialog.open) return;
    origin = button;
    const generation = ++zoomGeneration;
    const source = button.querySelector('img');
    const image = dialog.querySelector(':scope > img');
    image.src = source.currentSrc || source.src;
    image.alt = source.alt;
    image.style.setProperty('--image-angle',button.style.getPropertyValue('--angle')||'0deg');
    const fitImage=()=>{
      const angle=parseFloat(image.style.getPropertyValue('--image-angle'))*Math.PI/180;
      const w=image.naturalWidth||source.naturalWidth,h=image.naturalHeight||source.naturalHeight;
      if(!w||!h)return;
      const c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
      const k=Math.min((innerWidth-40)/(w*c+h*s),(innerHeight-90)/(w*s+h*c));
      image.style.width=`${w*k}px`;image.style.height=`${h*k}px`;
    };
    image.onload=fitImage;
    const from = source.getBoundingClientRect();
    dialog.showModal();
    root.classList.add('is-focusing');
    image.focus({preventScroll:true});
    const to = image.getBoundingClientRect();
    fitImage();
    if (!reduced()) image.animate([
      {opacity:.2},
      {opacity:1}
    ], {duration:260,easing:'cubic-bezier(.2,.75,.25,1)'});
    const full = new Image(); full.src = button.dataset.full;
    full.decode().then(() => { if (generation === zoomGeneration && dialog.open) image.src = full.src; }).catch(() => {});
  }

  function openBook(button) {
    if (dialog.open) return;
    origin = button;
    bookArtifact = desk.querySelector('.journal-artifact');
    if (!bookArtifact.dataset.mounted) {
      window.mountJournals(bookArtifact);
      bookArtifact.dataset.mounted = '1';
    }
    placeholder = document.createComment('journal location');
    bookArtifact.replaceWith(placeholder);
    const view = dialog.querySelector('.focused-artifact');
    view.append(bookArtifact); view.hidden = bookArtifact.hidden = false;
    dialog.classList.add('has-live-artifact');
    dialog.showModal(); root.classList.add('is-focusing');
    window.activateJournal(bookArtifact);
    bookArtifact.querySelector('.journal-book').focus({preventScroll:true});
  }
  dialog.addEventListener('click', event => {
    if (event.target.closest('.focused-artifact') && !event.target.closest('.lightbox-close')) return;
    closeImage();
  });
  dialog.addEventListener('cancel', event => { event.preventDefault(); closeImage(); });
  dialog.addEventListener('keydown', event => event.stopPropagation());

  function renderRow(row, layout) {
    const action = layout.action && row.cells.some(c => c.items.some(i => i.text.toLowerCase() === 'попробовать'));
    const blank = row.cells.every(c => !c.items.length);
    const hasPaper = layout.images.some(i => i.field === 'paper' && i.y > row.y && i.y < row.y+row.height);
    const cells = row.cells.map((cell,index) => {
      const labels = cell.items.length && cell.items.every(i => i.label);
      return `<div class="case-cell${labels?' label-cell':''}${index===0?' first-cell':''}" style="--cell-share:${cell.width}">${cell.items.map(i => i.label ? `<h2>${esc(i.text)}</h2>` : `<p${i.width?` style="width:min(100%,calc(${i.width}px * var(--copy-scale)))"`:''}>${esc(i.text)}</p>`).join('')}</div>`;
    }).join('');
    return `<section class="case-grid-row${blank?' is-empty':''}${hasPaper?' has-paper-media':''}${action?' is-action-row':''}" data-y="${row.y}" data-height="${row.height}"><div class="case-rail" aria-hidden="true"></div><div class="case-row-cells" style="grid-template-columns:${row.cells.map(c=>`${c.width}fr`).join(' ')}">${action?`<a class="case-action" href="${esc(layout.action)}" target="_blank" rel="noopener noreferrer">Попробовать</a>`:cells}</div></section>`;
  }
  function renderArtifact(image) {
    const alt = image.name.replace(/\s\d+(?:\s\d+)?$/, '').replace(/_/g,' ');
    const smallWidth = Math.min(1000,image.width);
    return `<button type="button" class="layout-artifact" data-id="${image.id}" data-full="${image.asset}"${image.book?' data-book="true"':''} style="--angle:${image.rotation}deg;--drag-x:0px;--drag-y:0px" aria-label="${image.book?'Полистать журнал на весь экран':`Увеличить: ${esc(alt)}`}"><img src="${image.small}" srcset="${image.small} ${smallWidth}w, ${image.asset} ${image.width}w" sizes="(max-width: 1023px) 85vw, 40vw" width="${image.width}" height="${image.height}" alt="${esc(alt)}" draggable="false" decoding="async"></button>`;
  }

  // Fixed viewport rows with typography measured inside each cell.
function arrange() {
  const layout=CASE_LAYOUTS[caseID],canvas=desk.querySelector('.case-canvas');
  if(!layout||!canvas||root.hidden)return;
  const W=root.clientWidth,H=root.clientHeight,portrait=W/H<1.05;
  const metaH=portrait?40:Math.max(36,H*(layout.height-layout.footerY)/layout.height);
  const copyY=portrait?44:0,hasGallery=caseID!=='mag'&&layout.images.some(i=>i.field==='gallery');
  const compactArt=caseID==='art';
  const emptyRows=compactArt?layout.rows.filter(r=>r.cells.every(c=>!c.items.length)):[];
  const compactY=y=>y-emptyRows.reduce((n,r)=>n+Math.max(0,Math.min(r.height,y-r.y)),0);
  const copyUnits=compactY(layout.footerY);
  const contentH=(H-metaH-copyY)*(portrait&&hasGallery?(compactArt?.36:.64):1);
  const copyAt=y=>portrait&&compactArt
    ? y<=layout.header?y/layout.header*44:44+(compactY(y)-layout.header)/(copyUnits-layout.header)*(contentH-44)
    : compactY(y)/copyUnits*contentH;
  const copyW=portrait?W:W*layout.panel/layout.width,railW=copyW*layout.rail/layout.panel;
  const gallery=portrait?{x:0,y:copyY+contentH,w:W,h:H-metaH-copyY-contentH}:{x:copyW,y:0,w:W-copyW,h:H};
  const xCopy=x=>x/layout.panel*copyW;
  const yCopy=y=>y<=layout.footerY+.05?copyY+copyAt(Math.min(y,layout.footerY)):portrait?H-metaH+(y-layout.footerY)/(layout.height-layout.footerY)*metaH:contentH+(y-layout.footerY)/(layout.height-layout.footerY)*metaH;
  const pad=Math.max(4,Math.min(9,4*Math.min(copyW/layout.panel,contentH/layout.footerY)));
  geometry={W,H,portrait,copyW,copyY,contentH,metaH,gallery,pad,xCopy,yCopy};
  canvas.classList.toggle('portrait-case',portrait);
  canvas.style.setProperty('--cell-pad',`${pad}px`);
  canvas.style.setProperty('--copy-scale',copyW/layout.panel);
  canvas.style.setProperty('--rail-width',`${railW}px`);
  const copy=canvas.querySelector('.case-copy');
  Object.assign(copy.style,{left:'0px',top:`${copyY}px`,width:`${copyW}px`,height:`${contentH}px`});
  const header=copy.querySelector('.case-heading');
  header.style.height=`${copyAt(layout.header)}px`;
  copy.querySelectorAll('.case-grid-row').forEach(row=>{
    const y=Number(row.dataset.y),h=Number(row.dataset.height);
    row.style.display=compactArt&&row.classList.contains('is-empty')?'none':'';
    row.style.top=`${copyAt(y)}px`;
    row.style.height=`${copyAt(y+h)-copyAt(y)}px`;
  });
  const actions=copy.querySelector('.case-actions');
  if(actions)Object.assign(actions.style,{left:`${railW}px`,top:`${(layout.footerY-22.4)/layout.footerY*contentH}px`,width:`${copyW-railW}px`,height:`${22.4/layout.footerY*contentH}px`});
  const meta=canvas.querySelector('.layout-meta');
  Object.assign(meta.style,{left:'0px',top:`${H-metaH}px`,width:`${portrait?W:copyW}px`,height:`${metaH}px`});
  const cells=[...copy.querySelectorAll('.case-cell')];
  const fits=()=>cells.every(cell=>{
    const b=cell.getBoundingClientRect();
    return [...cell.children].every(e=>{const r=e.getBoundingClientRect();return r.top>=b.top+pad-.6&&r.bottom<=b.bottom-pad+.6&&e.scrollWidth<=e.clientWidth+.6;});
  });
  let hi=portrait?Math.min(14,Math.max(11,W/32)):Math.min(24,9*Math.min(copyW/layout.panel,contentH/layout.footerY)),lo=6;
  canvas.style.setProperty('--copy-size',`${hi}px`);
  if(!fits()){
    for(let k=0;k<12;k++){const mid=(lo+hi)/2;canvas.style.setProperty('--copy-size',`${mid}px`);if(fits())lo=mid;else hi=mid;}
    canvas.style.setProperty('--copy-size',`${Math.floor(lo*100)/100}px`);
  }
  const heading=header.querySelector('h1'),title=heading.querySelector('span');
  let titleSize=Math.min(portrait?32:60,24*Math.min(copyW/layout.panel,contentH/layout.footerY));
  if(portrait&&compactArt)titleSize=24;
  heading.style.fontSize=`${titleSize}px`;
  for(let k=0;k<60;k++){
    const b=heading.getBoundingClientRect(),r=title.getBoundingClientRect();
    if(r.height<=b.height-2*pad+.1&&title.scrollWidth<=b.width-2*pad+.1)break;
    titleSize-=.5;heading.style.fontSize=`${titleSize}px`;
  }
  const lines=[];
  for(const rule of layout.rules||[]){
    const horizontal=Math.abs(rule.y2-rule.y1)<.1;
    if(portrait&&horizontal){
      const y=yCopy(rule.y1);
      if(rule.y1<=layout.footerY+.05)lines.push([0,y,W,y]);
      if(rule.full&&hasGallery&&!compactArt){const gy=gallery.y+rule.y1/layout.height*gallery.h;lines.push([0,gy,W,gy]);}
    }else if(horizontal)lines.push([0,yCopy(rule.y1),rule.full?W:copyW,yCopy(rule.y1)]);
    else{
      const x=xCopy(rule.x1);
      if(portrait&&rule.x1>=layout.panel-.1)continue;
      lines.push([x,rule.y1<1?0:yCopy(rule.y1),x,yCopy(rule.y2)]);
    }
  }
  if(portrait&&compactArt)for(const y of [0,.39,.69])lines.push([0,gallery.y+gallery.h*y,W,gallery.y+gallery.h*y]);
  if(portrait)lines.push([0,H-metaH,W,H-metaH]);
  canvas.querySelector('.case-rules').innerHTML=lines.map(a=>`<line x1="${a[0]}" y1="${a[1]}" x2="${a[2]}" y2="${a[3]}"/>`).join('');
  // Fit the visible composition, rather than shrinking it with the empty source canvas.
  // A group retains the relative spacing and overlaps designed in Figma.
  const groups=new Map(),bands=[0,...layout.fullLines.filter(y=>y>0&&y<layout.height),layout.height];
  const galleryY=v=>portrait?gallery.y+v/layout.height*gallery.h:yCopy(v);
  for(const data of layout.images.filter(i=>!i.book&&!(layout.embed&&i.id==='297:1276'))){
    const row=layout.rows.findIndex(r=>data.y>=r.y&&data.y<=r.y+r.height);
    const band=Math.max(0,bands.findIndex((v,i)=>i<bands.length-1&&data.y>=v&&data.y<=bands[i+1]));
    const key=data.field==='paper'?`paper:${row}`:`gallery:${band}`;
    if(!groups.has(key)){
      const r=layout.rows[row],paper=data.field==='paper';
      const box=paper?{left:railW+pad,right:copyW-pad,top:yCopy(r?.y||layout.header)+pad,bottom:yCopy(r?r.y+r.height:layout.footerY)-pad}:
        {left:gallery.x+pad,right:gallery.x+gallery.w-pad,top:galleryY(bands[band])+pad,bottom:galleryY(bands[band+1])-pad};
      if(!portrait&&!paper&&box.top<60)box.top=60;
      if(!paper&&caseID==='serendipity')box.bottom-=Math.max(32,gallery.h*.04);
      groups.set(key,{items:[],box,paper});
    }
    groups.get(key).items.push(data);
  }
  for(const {items,box,paper} of groups.values()){
    let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
    for(const d of items){
      const a=d.rotation*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));
      const rx=(d.w*c+d.h*s)/2,ry=(d.w*s+d.h*c)/2;
      left=Math.min(left,d.x-rx);right=Math.max(right,d.x+rx);top=Math.min(top,d.y-ry);bottom=Math.max(bottom,d.y+ry);
    }
    const cx=(left+right)/2,cy=(top+bottom)/2;
    const fit=Math.min((box.right-box.left)/(right-left),(box.bottom-box.top)/(bottom-top));
    const preferred=paper?copyW/layout.panel:gallery.w/(layout.width-layout.panel);
    const scale=portrait&&!paper?fit*.94:Math.min(preferred,fit);
    let x=paper?xCopy(cx):portrait?(box.left+box.right)/2:gallery.x+(cx-layout.panel)*preferred;
    let y=paper?yCopy(cy):portrait?(box.top+box.bottom)/2:galleryY(cy);
    const rx=(right-left)*scale/2,ry=(bottom-top)*scale/2;
    x=Math.max(box.left+rx,Math.min(box.right-rx,x));y=Math.max(box.top+ry,Math.min(box.bottom-ry,y));
    for(const d of items){
      const el=canvas.querySelector(`[data-id="${d.id}"]`),w=d.w*scale,h=d.h*scale;
      const px=x+(d.x-cx)*scale,py=y+(d.y-cy)*scale;
      Object.assign(el.style,{left:`${px-w/2}px`,top:`${py-h/2}px`,width:`${w}px`,height:`${h}px`});
      el.dataset.centerX=px;el.dataset.centerY=py;
    }
  }
  const embed=canvas.querySelector('.case-site-preview');
  if(embed){
    const mobile=W<=760,mode=mobile?'snapshot':'live';
    if(embed.dataset.mode!==mode){
      const media=document.createElement(mobile?'img':'iframe');
      media.src=mobile?'assets/cases/sovety-website.webp':window.portfolioFetchDocument?'about:blank':layout.embed.src;
      if(mobile)media.alt='Первый экран Вредных советов';
      else{media.title=layout.embed.title;media.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups');}
      embed.replaceChildren(media);embed.dataset.mode=mode;embed.style.background=mobile?'#070707':'white';
      if(!mobile&&window.portfolioFetchDocument)window.portfolioFetchDocument(layout.embed.src).then(html=>{if(media.isConnected)media.srcdoc=html;}).catch(()=>{media.title='Не удалось загрузить превью';});
    }
    const inset=pad*2,top=portrait?gallery.y+inset:60;
    Object.assign(embed.style,{left:`${gallery.x+inset}px`,top:`${top}px`,width:`${gallery.w-inset*2}px`,height:`${(portrait?gallery.y+gallery.h:H)-top-inset}px`});
  }
  const book=canvas.querySelector('.case-inline-book');
  if(book){
    const source=layout.images.find(i=>i.book),caption=layout.rows.find(r=>r.cells.some(c=>c.items.some(i=>!i.label)));
    const left=Math.max(railW+pad,(source.x-source.w/2)/layout.width*W),right=Math.min(W-pad,(source.x+source.w/2)/layout.width*W);
    const top=yCopy(layout.header)+pad*2,bottom=yCopy(caption?.y||layout.footerY)-pad*2;
    Object.assign(book.style,{left:`${left}px`,top:`${top}px`,width:`${right-left}px`,height:`${bottom-top}px`});
  }
  if(portrait&&caseID==='kso'){
    const put=(d,x,y,w,h)=>{const el=canvas.querySelector(`[data-id="${d.id}"]`);Object.assign(el.style,{left:`${x-w/2}px`,top:`${y-h/2}px`,width:`${w}px`,height:`${h}px`});el.dataset.centerX=x;el.dataset.centerY=y;};
    const pairs=arrowPairs.kso;
    pairs.forEach((ids,row)=>{
      const ds=ids.map(id=>layout.images.find(d=>d.id===id)),ratios=ds.map(d=>d.w/d.h);
      const h=Math.min((gallery.h-pad*4)/2*.82,(W*.62-30)/(ratios[0]+ratios[1])),gap=22;
      const x=W*.32,y=gallery.y+gallery.h*(row===0?.27:.73);
      put(ds[0],x-gap/2-h*ratios[0]/2,y,h*ratios[0],h);
      put(ds[1],x+gap/2+h*ratios[1]/2,y,h*ratios[1],h);
    });
    const d=layout.images.find(d=>!pairs.flat().includes(d.id)&&d.field==='gallery');
    if(d){const k=Math.min(W*.29/d.w,(gallery.h-pad*4)/d.h);put(d,W*.82,gallery.y+gallery.h/2,d.w*k,d.h*k);}
  }
  if(portrait&&compactArt){
    const put=(d,x,y,w,h)=>{
      const el=canvas.querySelector(`[data-id="${d.id}"]`);
      Object.assign(el.style,{left:`${x-w/2}px`,top:`${y-h/2}px`,width:`${w}px`,height:`${h}px`});
      el.dataset.centerX=x;el.dataset.centerY=y;
    };
    const products=['323:1384','323:1382','323:1383'];
    products.forEach((id,i)=>{
      const d=layout.images.find(d=>d.id===id);
      const k=Math.min(W*.25/d.w,gallery.h*.33/d.h);
      put(d,W*[.19,.5,.81][i],gallery.y+gallery.h*.19,d.w*k,d.h*k);
    });
    arrowPairs.art.forEach((ids,row)=>{
      const ds=ids.map(id=>layout.images.find(d=>d.id===id)),ratios=ds.map(d=>d.w/d.h),gap=22;
      const h=Math.min(gallery.h*.26,(W-pad*4-gap)/(ratios[0]+ratios[1]));
      const x=W/2,y=gallery.y+gallery.h*(row===0?.53:.84);
      put(ds[0],x-gap/2-h*ratios[0]/2,y,h*ratios[0],h);
      put(ds[1],x+gap/2+h*ratios[1]/2,y,h*ratios[1],h);
    });
  }
  updateArrows();
}
  const arrowPairs = {
    kso:[['327:1418','327:1419'],['327:1420','327:1421']],
    art:[['323:1388','323:1387'],['323:1385','323:1386']]
  };
  function updateArrows() {
    desk.querySelectorAll('.case-flow-arrow').forEach((arrow,index) => {
      const pair=arrowPairs[caseID][index].map(id=>desk.querySelector(`[data-id="${id}"]`));
      if (pair.some(el=>!el)) return;
      const bounds=pair.map(el=>el.getBoundingClientRect());
      const points=bounds.map(b=>({x:b.x+b.width/2,y:b.y+b.height/2}));
      const dx=points[1].x-points[0].x,dy=points[1].y-points[0].y,length=Math.hypot(dx,dy)||1,nx=dx/length,ny=dy/length;
      const radii=bounds.map(b=>Math.min(Math.abs(nx)>1e-6?b.width/2/Math.abs(nx):Infinity,Math.abs(ny)>1e-6?b.height/2/Math.abs(ny):Infinity));
      const gap=Math.max(0,length-radii[0]-radii[1]);
      const size=Math.min(geometry.portrait?24:28,Math.max(6,gap-4));
      arrow.style.width=arrow.style.height=`${size}px`;
      const origin=desk.getBoundingClientRect();
      arrow.style.left=`${(points[0].x+points[1].x+nx*(radii[0]-radii[1]))/2-origin.x}px`;
      arrow.style.top=`${(points[0].y+points[1].y+ny*(radii[0]-radii[1]))/2-origin.y}px`;
      arrow.style.rotate=`${Math.atan2(dy,dx)*180/Math.PI}deg`;
    });
  }
  const scheduleArrange = () => { cancelAnimationFrame(layoutFrame); layoutFrame=requestAnimationFrame(arrange); };
  const observer = new ResizeObserver(scheduleArrange);
  observer.observe(root);
  document.fonts.ready.then(scheduleArrange);

function navigation(id,klass='layout-navigation'){
  const index=sequence.indexOf(id);
  return `<nav class="${klass}" aria-label="Другие кейсы"><button type="button" data-case="${sequence[index-1]||''}" aria-label="Предыдущий кейс" ${index===0?'disabled':''}>${icon('prev')}</button><button type="button" data-case="${sequence[index+1]||''}" aria-label="Следующий кейс" ${index===sequence.length-1?'disabled':''}>${icon('next')}</button></nav>`;
}
function navigate(id){
  if(id==='cv'){root.hidden=true;desk.replaceChildren();window.openResume(callback,true);}
  else{cv.hidden=true;window.openCase(id,callback,true);}
}
window.openCase = function openCase(id,onClose,fromSequence=false){
  const layout=CASE_LAYOUTS[id];if(!layout)return;
  if(dialog.open)closeImage(true);
  if(!fromSequence&&root.hidden)opener=document.activeElement;
  document.body.classList.add('case-open');
  caseID=id;callback=onClose;drag=null;
  root.className='layout-case viewport-case';root.hidden=false;root.scrollTop=0;
  root.setAttribute('aria-label',layout.title);
  const areas=(CASE_AREAS[id]||[]).map(key=>AREAS[key].name).join(', ');
  const places=caseInstitutions(id).map(key=>INSTS[key]).filter(Boolean).join(', ');
  desk.className='case-layout-desk';
  desk.innerHTML=`${navigation(id)}<div class="case-canvas" data-case="${id}"><svg class="case-rules" aria-hidden="true"></svg><article class="case-copy"><header class="case-heading"><div class="case-rail" aria-hidden="true"></div><h1><span>${esc(layout.title)}</span></h1></header>${layout.rows.map(row=>renderRow(row,layout)).join('')}${layout.links?`<div class="case-actions">${layout.links.map(link=>`<a href="${esc(window.portfolioProjectURL?.(link.url)||link.url)}" style="--action-color:${link.color}" target="_blank" rel="noopener noreferrer">${esc(link.label)}</a>`).join('')}</div>`:''}</article><footer class="layout-meta"><span>${esc(areas)}</span><span>${esc(places)}</span></footer><div class="case-artifact-layer">${layout.images.filter(i=>!i.book&&!(layout.embed&&i.id==="297:1276")).map(renderArtifact).join('')}${(arrowPairs[id]||[]).map(()=>`<span class="case-flow-arrow" aria-hidden="true">${icon('next')}</span>`).join('')}</div>${layout.embed?`<div class="case-site-preview"></div>`:''}${id==='mag'?'<article class="journal-artifact case-inline-book"><div class="journal-book" tabindex="0" aria-label="Листать журнал"></div></article>':''}</div>`;
  if(id==='mag'){window.mountJournals(desk);window.activateJournal(desk);}
  arrange();
  desk.querySelectorAll('img').forEach(image=>image.addEventListener('load',scheduleArrange,{once:true}));
  root.tabIndex=-1;root.focus({preventScroll:true});
};
  function closeCase() {
    if (root.hidden) return;
    if (dialog.open) { closeImage(); return; }
    root.hidden=true; desk.replaceChildren(); drag=null;document.body.classList.remove('case-open');
    callback?.(); if(opener?.isConnected) opener.focus({preventScroll:true});
  }
  document.getElementById('case-close').onclick=closeCase;
  desk.addEventListener('pointerdown',event=>{
    const element=event.target.closest('.layout-artifact');
    if (!element || event.button!==0) return;
    element.style.zIndex=++topArtifact;
    drag={element,id:event.pointerId,x:event.clientX,y:event.clientY,
      dx:parseFloat(element.style.getPropertyValue('--drag-x'))||0,
      dy:parseFloat(element.style.getPropertyValue('--drag-y'))||0,moved:false};
  });
  desk.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.id) return;
    const x=event.clientX-drag.x, y=event.clientY-drag.y;
    if(!drag.moved && Math.hypot(x,y)<6) return;
    if(!drag.moved) {drag.element.setPointerCapture(event.pointerId);drag.element.classList.add('is-dragging');drag.moved=true;}
    event.preventDefault();
    const canvas=desk.querySelector('.case-canvas');
    const cx=Number(drag.element.dataset.centerX),cy=Number(drag.element.dataset.centerY);
    const halfW=drag.element.offsetWidth/2, halfH=drag.element.offsetHeight/2;
    // Keep an artifact reachable even after a long drag at a screen edge.
    const dx=Math.max(24-cx-halfW,Math.min(canvas.clientWidth-24-cx+halfW,drag.dx+x));
    const dy=Math.max(24-cy-halfH,Math.min(canvas.offsetHeight-24-cy+halfH,drag.dy+y));
    drag.element.style.setProperty('--drag-x',`${dx}px`);
    drag.element.style.setProperty('--drag-y',`${dy}px`);
    updateArrows();
  });
  const endDrag=event=>{
    if(!drag||event.pointerId!==drag.id) return;
    if(drag.moved) {suppressedArtifact=drag.element;suppressClick=performance.now()+350;drag.element.classList.remove('is-dragging');}
    drag=null;
  };
  desk.addEventListener('pointerup',endDrag); desk.addEventListener('pointercancel',endDrag);
  desk.addEventListener('click',event=>{
    if(performance.now()<suppressClick && event.target.closest('.layout-artifact')===suppressedArtifact) {event.preventDefault();return;}
    const navigation=event.target.closest('.layout-navigation [data-case]');
    if(navigation?.dataset.case) {navigate(navigation.dataset.case);return;}
    const artifact=event.target.closest('.layout-artifact');
    if(artifact) artifact.dataset.book ? openBook(artifact) : openImage(artifact);
  });
  for(const view of [root,dialog,document.getElementById('cv')])view.addEventListener('dblclick',event=>{event.preventDefault();event.stopPropagation();});
  root.addEventListener('wheel',event=>event.stopPropagation(),{passive:true});
  root.addEventListener('keydown',event=>{
    if(dialog.open) return;
    if(event.key==='Escape') {event.stopPropagation();closeCase();return;}
    if(event.key==='Tab') {
      const items=[...root.querySelectorAll('button:not(:disabled),a[href],[tabindex="0"]')].filter(el=>!el.closest('[hidden]'));
      const first=items[0],last=items.at(-1);
      if(event.shiftKey && (document.activeElement===first||document.activeElement===root)) {event.preventDefault();last?.focus();}
      else if(!event.shiftKey && document.activeElement===last) {event.preventDefault();first?.focus();}
    }
  });
  const cv=document.getElementById('cv');let resumeCallback,resumeOpener,resumeSequence=false;
  document.getElementById('cv-close').innerHTML=icon('close');
  const resumeNav=document.createElement('div');resumeNav.innerHTML=navigation('cv','resume-navigation');
  cv.querySelector('.resume-toolbar').insertBefore(resumeNav,document.getElementById('cv-close'));
  resumeNav.hidden=true;
  function closeResume(){cv.hidden=true;document.body.classList.remove('case-open');(resumeSequence?callback:resumeCallback)?.();(resumeSequence?opener:resumeOpener)?.focus({preventScroll:true});}
  window.openResume=(onClose,fromSequence=false)=>{
    document.body.classList.add('case-open');
    resumeSequence=fromSequence;resumeCallback=onClose;resumeOpener=document.activeElement;
    cv.hidden=false;cv.scrollTop=0;cv.classList.add('viewport-resume');resumeNav.hidden=!fromSequence;
    document.getElementById('cv-close').focus({preventScroll:true});
  };
  document.getElementById('cv-close').onclick=closeResume;
  cv.addEventListener('click',event=>{
    const target=event.target.closest('.resume-navigation [data-case]');
    if(target?.dataset.case){navigate(target.dataset.case);return;}
    if(event.target===cv)closeResume();
  });
  addEventListener('keydown',event=>{if(event.key==='Escape'&&!cv.hidden)closeResume();});
})();
