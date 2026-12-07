// A paper dossier followed by one artifact at a time. Image zoom stays independent.
(() => {
  const root=document.getElementById('case'), desk=document.getElementById('desk');
  const esc=escapeHTML;
  let current=-1, steps=[], caseID='', closeCallback=null, scroll=0, touchY=null, wheelLocked=false, wheelIdle=0;
  const lightbox=document.createElement('dialog');
  lightbox.className='image-lightbox';
  lightbox.setAttribute('aria-label','Изображение на весь экран');
  lightbox.innerHTML='<button class="lightbox-close" aria-label="Вернуть изображение">×</button><img alt="" tabindex="-1">';
  document.body.append(lightbox);
  let zoomOrigin=null, liveArtifact=null, livePlaceholder=null;
  let dragState=null, suppressClickUntil=0, topArtifact=30;
  function closeImage(){
    if(!lightbox.open)return;
    if(liveArtifact){const book=liveArtifact.querySelector('.journal-book'),cover=liveArtifact.querySelector('.journal-cover-open');if(book)book.hidden=true;if(cover)cover.hidden=false;livePlaceholder.replaceWith(liveArtifact);liveArtifact=null;livePlaceholder=null;lightbox.querySelector('.focused-artifact')?.remove();lightbox.classList.remove('has-live-artifact');root.classList.remove('is-focusing');lightbox.close();return;}
    root.classList.remove('is-focusing');
    const image=lightbox.querySelector('img');
    if(zoomOrigin?.isConnected&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const from=image.getBoundingClientRect(),to=zoomOrigin.getBoundingClientRect();
      const animation=image.animate([{transform:'none',opacity:1},{transform:`translate(${to.x+to.width/2-from.x-from.width/2}px,${to.y+to.height/2-from.y-from.height/2}px) scale(${to.width/from.width},${to.height/from.height})`,opacity:.3}],{duration:190,easing:'ease-in',fill:'forwards'});
      animation.onfinish=()=>{lightbox.close();animation.cancel();};
    }else lightbox.close();
  }
  function enlarge(button){
    zoomOrigin=button.querySelector('img');
    const image=lightbox.querySelector('img');image.src=zoomOrigin.currentSrc||zoomOrigin.src;image.alt=zoomOrigin.alt;
    const from=zoomOrigin.getBoundingClientRect();lightbox.showModal();image.focus({preventScroll:true});root.classList.add('is-focusing');
    const to=image.getBoundingClientRect();
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)image.animate([{transform:`translate(${from.x+from.width/2-to.x-to.width/2}px,${from.y+from.height/2-to.y-to.height/2}px) scale(${from.width/to.width},${from.height/to.height})`,opacity:.65},{transform:'none',opacity:1}],{duration:230,easing:'cubic-bezier(.2,.75,.25,1)'});
  }
  function focusArtifact(artifact){
    const node=artifact.querySelector('.journal-artifact,.floating-note');if(!node)return;
    const from=node.getBoundingClientRect();
    const book=node.querySelector('.journal-book'),cover=node.querySelector('.journal-cover-open');
    if(book){if(!node.dataset.bookMounted){window.mountJournals?.(node);node.dataset.bookMounted='1';}book.hidden=false;if(cover)cover.hidden=true;window.activateJournal?.(node);}
    liveArtifact=node;livePlaceholder=document.createComment('artifact position');node.replaceWith(livePlaceholder);
    const view=document.createElement('div');view.className='focused-artifact';view.append(node);lightbox.append(view);lightbox.classList.add('has-live-artifact');
    lightbox.showModal();root.classList.add('is-focusing');
    const to=view.getBoundingClientRect();
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)view.animate([{transform:`translate(${from.x+from.width/2-to.x-to.width/2}px,${from.y+from.height/2-to.y-to.height/2}px) scale(.45)`,opacity:.6},{transform:'none',opacity:1}],{duration:280,easing:'cubic-bezier(.2,.75,.25,1)'});
  }
  lightbox.addEventListener('click',e=>{if(e.target.closest('.focused-artifact')&&!e.target.closest('.lightbox-close'))return;closeImage();});
  lightbox.addEventListener('cancel',e=>{e.preventDefault();closeImage();});
  lightbox.addEventListener('keydown',e=>e.stopPropagation());
  function picture(item,title){
    const pic=typeof item==='string'?{id:item}:item,m=MEDIA[pic.id];
    if(!m)return '';
    return `<figure class="case-picture${pic.sticker?' sticker':''}"><div class="image-frame" style="--picture-ratio:${m.width/m.height}"><button type="button" class="picture-zoom" aria-label="Увеличить: ${esc(pic.caption||title)}"><img src="${m.src}" width="${m.width}" height="${m.height}" alt="${esc(pic.caption||m.alt||title)}" draggable="false" decoding="async"></button></div>${pic.caption?`<figcaption>${esc(pic.caption)}</figcaption>`:''}</figure>`;
  }
  function textSections(layers){return layers.map(l=>`<section class="dossier-section">${l.k?`<h2>${esc(l.k)}</h2>`:''}${l.big?`<p class="dossier-big">${esc(l.big)}</p>`:''}${l.p?l.p.split(/\n\n+/).map(p=>`<p>${esc(p)}</p>`).join(''):''}</section>`).join('');}
  function buildSteps(cs){
    const result=[];
    cs.layers.forEach(l=>(l.pics||[]).forEach(pic=>result.push({html:picture(pic,cs.title),sticker:pic.sticker})));
    for(const page of cs.pages||[]){
      if(page.pics){
        const before = page.pics.find(pic=>pic.caption === 'Было');
        const after = page.pics.find(pic=>pic.caption === 'Стало');
        if(before && after) result.push({html:`<div class="case-comparison before-after"><div>${picture(before,cs.title)}<span class="comparison-arrow" aria-hidden="true">→</span>${picture(after,cs.title)}</div></div>`});
        else if(page.together)result.push({html:`<div class="case-comparison"><h2>${esc(page.k)}</h2><div>${page.pics.map(p=>picture(p,cs.title)).join('')}</div></div>`});
        else page.pics.forEach(pic=>result.push({html:picture({...pic,caption:pic.caption?`${page.k} · ${pic.caption}`:undefined},cs.title),sticker:pic.sticker,finale:pic.finale}));
      }
      if(page.flipbook)result.push({html:'<article class="journal-artifact"><button type="button" class="journal-cover-open" aria-label="Открыть журнал на весь экран"><img src="assets/journal/page-01.webp" alt="Обложка журнала СЕЙЧАС" draggable="false"></button><div class="journal-book" hidden tabindex="0" aria-label="Листать журнал"></div></article>',book:true});
    }
    if(cs.links?.length)result.push({html:`<article class="floating-note case-links"><h2>Ссылки</h2>${cs.links.map(link=>`<p><a href="${esc(link.url)}" target="_blank" rel="noopener noreferrer">${esc(link.label.replace(/ ↗$/,''))}</a>${link.note?`<small>${esc(link.note)}</small>`:''}</p>`).join('')}</article>`,note:true});
    return result;
  }
  function update(){
    desk.querySelectorAll('.case-artifact').forEach(element=>{element.classList.add('is-visible');element.inert=false;});
    document.getElementById('c-hint').hidden=true;

  }
  function placeArtifacts(){
    const items=[...desk.querySelectorAll('.case-artifact')];
    const columns=items.length>2?2:1;
    let row=0,col=0;
    const slots=items.map((el,index)=>{
      const wide=!!el.querySelector('.case-comparison,.journal-book,.floating-note');
      if(wide&&col){row++;col=0;}
      const slot={el,index,row,col,wide};
      if(wide||columns===1){row++;col=0;}else if(++col===columns){row++;col=0;}
      return slot;
    });
    const rows=Math.max(1,row+(col?1:0));
    slots.forEach(({el,index,row,col,wide})=>{
      el.style.setProperty('--left',`${wide||columns===1?3:3+col*26}%`);
      el.style.setProperty('--top',`${3+row*94/rows}%`);
      el.style.setProperty('--width',`${columns===1||wide?50:24}%`);
      el.style.setProperty('--height',`${Math.min(65,88/rows)}%`);
      el.style.setProperty('--arrival',`${Math.min(index*70,420)}ms`);
      el.style.setProperty('--drag-x','0px');el.style.setProperty('--drag-y','0px');
      if(el.querySelector('.floating-note')){
        const zoom=document.createElement('button');zoom.className='artifact-focus';zoom.type='button';zoom.textContent='↗';zoom.setAttribute('aria-label','Приблизить артефакт');el.append(zoom);
      }
    });
  }
  window.openCase=(id,callback)=>{
    const cs=CASES[id];if(!cs)return;
    caseID=id;closeCallback=callback;steps=buildSteps(cs);current=-1;scroll=0;wheelLocked=false;clearTimeout(wheelIdle);
    root.className='dossier-case collage-case tracing-case';root.hidden=false;root.scrollTop=0;
    const areas=(CASE_AREAS[id]||[]).map(key=>AREAS[key].name).join(', ');
    const places=caseInstitutions(id);
    const location=places.map(key=>places.length>1?INSTS[key]:(INST_FULL[key]||'').replace(/^X5\s*[·•]\s*/,'')).filter(Boolean).join(', ');
    desk.className=`case-desk ${id==='sovety'?'is-sovety':''} ${steps.length?'':'text-only'}`;
    desk.innerHTML=`<nav class="case-navigation" aria-label="Переход к другому кейсу"><button id="previous-case" aria-label="Предыдущий кейс">←</button><button id="next-case" aria-label="Следующий кейс">→</button></nav><div class="case-file"><article class="dossier-paper"><header><h1>${caseTitleMarkup(id,true)}</h1>${cs.academic?'<p class="academic-project">Учебный проект</p>':''}</header>${textSections([...cs.layers,...(cs.pages||[]).filter(p=>p.p).map(p=>({k:p.k,p:p.p}))])}</article><div class="artifact-field">${steps.map((step,index)=>`<div class="case-artifact${step.sticker?' is-sticker':''}${step.finale?' is-finale':''}${step.note?' is-note':''}${step.book?' is-book':''}" style="--i:${index};--rotation:${[-3,4,-2,3,1][index%5]}deg;z-index:${index+2}">${step.html}</div>`).join('')}</div></div><footer class="case-meta"><span>${esc(areas)}</span>${location?`<span>${esc(location)}</span>`:''}</footer><nav id="c-hint" aria-label="Материалы кейса"><button id="case-prev" aria-label="Предыдущий материал">Назад</button><span id="case-position" aria-live="polite"></span><button id="case-next" aria-label="Следующий материал">Дальше</button></nav>`;

    
    const caseOrder=Object.keys(CASES).filter(key=>key!=='cv').sort((a,b)=>(CASES[a].number||0)-(CASES[b].number||0)),position=caseOrder.indexOf(id);
    document.getElementById('previous-case').disabled=position===0;document.getElementById('next-case').disabled=position===caseOrder.length-1;
    document.getElementById('previous-case').onclick=()=>window.openCase(caseOrder[position-1],closeCallback);
    document.getElementById('next-case').onclick=()=>window.openCase(caseOrder[position+1],closeCallback);
    placeArtifacts();update();root.tabIndex=-1;root.focus({preventScroll:true});
  };
  function close(){if(root.hidden)return;if(lightbox.open){closeImage();return;}root.hidden=true;desk.innerHTML='';closeCallback?.();}
  document.getElementById('case-close').onclick=close;
  desk.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    const el=e.target.closest('.case-artifact');if(!el)return;
    if(e.target.closest('a,.journal-book'))return;
    el.style.zIndex=++topArtifact;
    dragState={el,id:e.pointerId,x:e.clientX,y:e.clientY,dx:parseFloat(el.style.getPropertyValue('--drag-x'))||0,dy:parseFloat(el.style.getPropertyValue('--drag-y'))||0,moved:false};
  });
  desk.addEventListener('pointermove',e=>{
    const d=dragState;if(!d||e.pointerId!==d.id)return;
    const x=e.clientX-d.x,y=e.clientY-d.y;
    if(!d.moved&&Math.hypot(x,y)<6)return;
    if(!d.moved){d.el.setPointerCapture(e.pointerId);d.el.classList.add('is-dragging');d.moved=true;}
    e.preventDefault();
    d.el.style.setProperty('--drag-x',`${Math.max(-innerWidth*.8,Math.min(innerWidth*.8,d.dx+x))}px`);
    d.el.style.setProperty('--drag-y',`${Math.max(-innerHeight*.8,Math.min(innerHeight*.8,d.dy+y))}px`);
  });
  const endDrag=e=>{if(!dragState||e.pointerId!==dragState.id)return;if(dragState.moved){suppressClickUntil=performance.now()+400;dragState.el.classList.remove('is-dragging');}dragState=null;};
  desk.addEventListener('pointerup',endDrag);desk.addEventListener('pointercancel',endDrag);
  desk.addEventListener('click',e=>{
    if(performance.now()<suppressClickUntil){e.preventDefault();return;}
    const image=e.target.closest('.picture-zoom');if(image){enlarge(image);return;}if(e.target.closest('.artifact-focus,.journal-cover-open'))focusArtifact(e.target.closest('.case-artifact'));
  });
  root.addEventListener('wheel',e=>e.stopPropagation(),{passive:true});
  addEventListener('keydown',e=>{if(root.hidden||lightbox.open||e.target.closest('.journal-book'))return;if(e.key==='Escape')close();});

  const cv=document.getElementById('cv');let resumeCallback;
  function closeResume(){cv.hidden=true;resumeCallback?.();}
  window.openResume=callback=>{resumeCallback=callback;cv.hidden=false;cv.scrollTop=0;document.getElementById('cv-close').focus({preventScroll:true});};
  document.getElementById('cv-close').onclick=closeResume;
  cv.addEventListener('click',e=>{if(e.target===cv)closeResume();});
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!cv.hidden)closeResume();});
})();
