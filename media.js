// All display assets are bundled locally; Figma crops are baked into the WebP files.
// Keep Russian prepositions and short conjunctions with the following word.
const keepShortWords = value => {
  let text=String(value);
  for(let n=0;n<3;n++) text=text.replace(/(^|[\s(«„])((?:в|во|на|к|ко|с|со|у|о|об|обо|от|до|из|изо|за|по|под|над|перед|при|про|для|без|через|между|вне|вместо|вокруг|вдоль|и|а|но|да)) +(?=\S)/giu,'$1$2\u00a0');
  return text;
};
const escapeHTML = value => keepShortWords(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mediaSource = id => MEDIA[id]?.src || 'assets/images/' + id + '.webp';
const caseInstitutions = id => [].concat(CASE_INST[id] || []);
function caseTitleMarkup(id,insideCase=false) {
  const lines={kso:['Кассы','самообслуживания'],havas:['Стратегии','для клиентов','агентства'],platform:['Стратегии','категорий','в ритейле'],anecdote:['Где Донстрой,','а где Пятёрочка']};
  return lines[id]&&!insideCase ? lines[id].map(line=>'<span class="title-line">'+escapeHTML(line).replace(/ /g,'&nbsp;')+'</span>').join('') : escapeHTML(CASES[id].title).replace(/(^|\s)(в|к|с|у|о|из|на|по|за|от|до|для|без|при|об|под|над)\s+/giu,'$1$2&nbsp;');
}
function mediaMarkup(id, alt = '', width) {
  const m = MEDIA[id];
  if (!m) return `<img src="${mediaSource(id)}" alt="${escapeHTML(alt)}" draggable="false"${width ? ` style="width:${width}px"` : ''}>`;
  let imageStyle = '';
  if (m.crop) {
    const [[sx,,tx],[,sy,ty]] = m.crop;
    imageStyle = `width:${100/sx}%;height:${100/sy}%;left:${-100*tx/sx}%;top:${-100*ty/sy}%;`;
  }
  return `<span class="asset-clip${id === 'logo1' ? ' round-logo' : ''}" style="--asset-ratio:${m.width/m.height};aspect-ratio:${m.width}/${m.height};${width ? `width:${width}px` : ''}"><img src="${m.src}" alt="${escapeHTML(alt)}" draggable="false" decoding="async" style="${imageStyle}"></span>`;
}
