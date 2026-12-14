/* Carte interactive vectorielle « La restauration de la continuité écologique de la Seine »
   Dépend de js/continuite-data.js (CC_MARQUEURS) et js/continuite-geo.js (CC_GEO). Aucune librairie externe. */
(function(){
  const LARG = 2400, HAUT = 1500, NS = 'http://www.w3.org/2000/svg';
  const GROUPES = [
    {titre:'Les poissons peuvent passer', cls:'g-ok', cats:[
      ['barrage','Barrage équipé'],['micro_eq','Micro-centrale équipée d’une passe à poissons'],['chambre','Chambre de visualisation']]},
    {titre:'Travaux en cours', cls:'g-tx', cats:[
      ['travaux','Projet en cours de travaux'],['micro_travaux','Micro-centrale et passe à poissons en travaux']]},
    {titre:'Études et projets', cls:'g-et', cats:[
      ['moe','En cours d’études MOE'],['lancement','Études en lancement'],['micro_projet','Micro-centrale et passe à poissons en projet']]},
    {titre:'Rien de programmé', cls:'g-no', cats:[
      ['non','Non programmé à ce jour']]}
  ];
  const LIBELLE = {};
  GROUPES.forEach(g => g.cats.forEach(c => LIBELLE[c[0]] = c[1]));
  const EXPL = {
    barrage:'Les poissons peuvent franchir cet ouvrage.',
    micro_eq:'La micro-centrale est équipée d’une passe à poissons.',
    chambre:'Une vitre permet d’observer les poissons qui remontent.',
    travaux:'Des travaux sont en cours pour créer une passe à poissons.',
    micro_travaux:'La passe à poissons de la micro-centrale est en travaux.',
    moe:'La conception de la passe à poissons est en cours d’études.',
    lancement:'Les études viennent d’être lancées.',
    micro_projet:'Une passe à poissons est prévue avec la micro-centrale.',
    non:'Aucun aménagement n’est programmé à ce jour.'
  };
  const PASSANT = new Set(['barrage','micro_eq']);   // ouvrages franchissables
  const cadre = document.getElementById('cc-cadre'), scene = document.getElementById('cc-scene');
  const legende = document.getElementById('cc-filtres'), fiche = document.getElementById('cc-fiche');
  if(!cadre || !scene || !legende || typeof CC_GEO === 'undefined') return;

  const el = (nom, attrs, parent) => {
    const e = document.createElementNS(NS, nom);
    for(const k in attrs) e.setAttribute(k, attrs[k]);
    if(parent) parent.appendChild(e);
    return e;
  };

  /* ================= dessin de la carte ================= */
  const svg = el('svg', {viewBox:'0 0 '+LARG+' '+HAUT, width:LARG, height:HAUT, role:'img',
    'aria-label':'Carte du bassin de la Seine : état d’avancement des dispositifs de franchissement piscicole'}, scene);
  el('rect', {width:LARG, height:HAUT, fill:'#F3EFE3'}, svg);
  const forme = (d, fill, extra) => el('path', Object.assign({d, fill, 'fill-rule':'evenodd'}, extra||{}), svg);
  forme(CC_GEO.sea,   '#BFE3F2');
  forme(CC_GEO.basin + 'M918,997L1201,997L1201,1330Z', '#E1ECEC');
  forme(CC_GEO.cyan,  '#A9D9E6');
  forme(CC_GEO.lilac, '#8CA6EE');
  forme(CC_GEO.blue,  '#1C57D6');
  // boussole et noms de cours d'eau
  const txtFleuve = (t, x, y, rot, size, cls) => {
    const e = el('text', {x, y, class:cls||'cc-fleuve', transform:'rotate('+rot+' '+x+' '+y+')', 'text-anchor':'middle', 'font-size':size}, svg);
    e.textContent = t;
  };
  txtFleuve('Manche', 520, 130, 0, 64, 'cc-mer');
  txtFleuve('Seine', 938, 772, 50, 34);  txtFleuve('Oise', 1280, 694, -52, 30);
  txtFleuve('Aisne', 1716, 575, -12, 30); txtFleuve('Marne', 1845, 788, -8, 30);
  txtFleuve('Yonne', 1707, 1392, 78, 30); txtFleuve('Somme', 1146, 195, 26, 28);
  const bou = el('g', {transform:'translate(150 185)', class:'cc-boussole'}, svg);
  el('circle', {r:44, fill:'#fff', stroke:'#1C57D6', 'stroke-width':4}, bou);
  el('path', {d:'M0,-30 L14,22 L0,12 L-14,22 Z', fill:'#1C57D6'}, bou);
  const n = el('text', {y:-58, 'text-anchor':'middle', class:'cc-fleuve', 'font-size':36, style:'font-style:normal;font-weight:800'}, bou); n.textContent = 'N';

  /* étiquettes des sites */
  const calqueLbl = el('g', {}, svg);
  const etiquettes = {};
  CC_GEO.labels.forEach(l => {
    const t = el('text', {x:l.x, y:l.y, 'text-anchor':l.a, class:'cc-lbl'}, calqueLbl);
    t.textContent = l.t; etiquettes[l.t] = t;
  });

  /* trajets de l'animation (invisibles) et couches animées */
  const calqueAnim = el('g', {class:'cc-calque-anim', style:'pointer-events:none'});
  const calqueFront = el('g', {}, calqueAnim);
  const calqueFish = el('g', {}, calqueAnim);

  /* traits reliant chaque chambre de visualisation à la passe à poissons où elle est installée (indices dans CC_MARQUEURS) */
  const LIENS = [[0, 2], [7, 11], [18, 22], [28, 34]];
  const calqueLiens = el('g', {class:'cc-liens'}, svg);
  const liens = LIENS.map(([a, b]) => {
    const A = CC_MARQUEURS[a], B = CC_MARQUEURS[b], g = el('g', {class:'cc-lien'}, calqueLiens);
    el('line', {x1:A[2], y1:A[3], x2:B[2], y2:B[3], class:'cc-lien-halo'}, g);
    el('line', {x1:A[2], y1:A[3], x2:B[2], y2:B[3], class:'cc-lien-trait'}, g);
    return {g, a, b};
  });

  /* ================= pastilles ================= */
  const calqueMk = el('g', {}, svg);
  let deplace = false, selection = null;
  const marqueurs = CC_MARQUEURS.map(([cat, nom, x, y], i) => {
    const g = el('g', {class:'cc-marq', transform:'translate('+x+' '+y+')', tabindex:0, role:'button', 'aria-label':nom+' — '+LIBELLE[cat]}, calqueMk);
    const k = el('g', {class:'cc-mk'}, g);
    el('circle', {r:25, fill:'#fff', 'fill-opacity':.001}, k);
    el('circle', {class:'cc-anneau', r:23, fill:'none'}, k);
    el('image', {href:'img/pictos/'+cat+'.png', x:-21, y:-21, width:42, height:42}, k);
    g.addEventListener('click', e => { e.stopPropagation(); if(!deplace) choisir(i); });
    g.addEventListener('keydown', e => { if(e.key==='Enter'||e.key===' '){ e.preventDefault(); choisir(i); } });
    return {el:g, cat, nom, x, y};
  });
  const sites = {};
  marqueurs.forEach(m => (sites[m.nom] = sites[m.nom] || []).push(m));

  svg.appendChild(calqueAnim);   // animation au-dessus des pastilles

  /* ================= filtres ================= */
  const masquees = new Set();
  const compte = {}; marqueurs.forEach(m => compte[m.cat] = (compte[m.cat]||0) + 1);
  GROUPES.forEach(gr => {
    const bloc = document.createElement('div'); bloc.className = 'cc-groupe ' + gr.cls;
    bloc.innerHTML = '<h3>'+gr.titre+'</h3>';
    gr.cats.forEach(([id, lib]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'cc-filtre'; b.dataset.cat = id; b.setAttribute('aria-pressed','true');
      b.innerHTML = '<img src="img/pictos/'+id+'.png" alt="" draggable="false"><span class="cc-filtre-txt">'+lib+'</span><span class="cc-filtre-n">'+(compte[id]||0)+'</span>';
      b.addEventListener('click', () => basculer(id));
      bloc.appendChild(b);
    });
    legende.appendChild(bloc);
  });
  function appliquer(){
    marqueurs.forEach(m => m.el.classList.toggle('cache', masquees.has(m.cat)));
    liens.forEach(l => l.g.classList.toggle('cache', masquees.has(marqueurs[l.a].cat) || masquees.has(marqueurs[l.b].cat)));
    legende.querySelectorAll('.cc-filtre').forEach(b => {
      const on = !masquees.has(b.dataset.cat);
      b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.classList.toggle('off', !on);
    });
    for(const nom in etiquettes){
      const visible = sites[nom].some(m => !masquees.has(m.cat));
      etiquettes[nom].classList.toggle('cache', !visible);
    }
    const vis = marqueurs.filter(m => !masquees.has(m.cat)).length;
    document.getElementById('cc-total').textContent = vis + ' ouvrage' + (vis>1?'s':'') + ' affiché' + (vis>1?'s':'') + ' sur ' + marqueurs.length;
    if(selection !== null && masquees.has(marqueurs[selection].cat)) fermer();
  }
  function basculer(cat){ masquees.has(cat) ? masquees.delete(cat) : masquees.add(cat); appliquer(); }
  document.getElementById('cc-tout-afficher').addEventListener('click', () => { masquees.clear(); appliquer(); });
  document.getElementById('cc-tout-masquer').addEventListener('click', () => { Object.keys(LIBELLE).forEach(c => masquees.add(c)); appliquer(); });

  /* ================= fiche ================= */
  function choisir(i){
    if(selection !== null) marqueurs[selection].el.classList.remove('sel');
    selection = i; const m = marqueurs[i];
    m.el.classList.add('sel'); calqueMk.appendChild(m.el);
    fiche.querySelector('img').src = 'img/pictos/'+m.cat+'.png';
    fiche.querySelector('.cc-fiche-nom').textContent = m.nom;
    fiche.querySelector('.cc-fiche-etat').textContent = LIBELLE[m.cat];
    fiche.querySelector('.cc-fiche-expl').textContent = EXPL[m.cat];
    fiche.classList.add('ouverte');
  }
  function fermer(){
    if(selection !== null) marqueurs[selection].el.classList.remove('sel');
    selection = null; fiche.classList.remove('ouverte');
  }
  document.getElementById('cc-fiche-fermer').addEventListener('click', fermer);

  /* ================= fenêtre « En savoir plus » ================= */
  const modal = document.getElementById('cc-modal');
  document.getElementById('cc-savoir').addEventListener('click', () => { modal.hidden = false; });
  document.getElementById('cc-modal-fermer').addEventListener('click', () => { modal.hidden = true; });
  modal.addEventListener('click', e => { if(e.target === modal) modal.hidden = true; });

  /* ================= animation : remontée des poissons ================= */
  const VITESSE = 120;                       // px (repère carte) par seconde
  const COULEURS_POISSON = '#FF8A3D';
  // Ouvrages qui gênent la remontée, par cours d'eau :
  //  'frein' = fortement freinés, quelques poissons seulement passent ; 'bloc' = poissons bloqués (front de colonisation)
  const REGLES = {
    seine:{Suresnes:'frein', 'Créteil':'bloc'},
    oise:{},
    aisne:{'Villeneuve-Saint-Germain':'bloc'}
  };
  const NB_POISSONS = {seine:5, oise:3, aisne:2};
  const trajets = [];
  Object.keys(CC_GEO.routes).forEach(nom => {
    const p = el('path', {d:CC_GEO.routes[nom], fill:'none', stroke:'none'}, calqueAnim);
    const L = p.getTotalLength();
    const pas = 3, pts = [];
    for(let s = 0; s <= L; s += pas){ const q = p.getPointAtLength(s); pts.push([q.x, q.y]); }
    // position (le long du trajet) des ouvrages à règle ; ouvrages franchissables pour l'onde verte
    const rg = REGLES[nom] || {}, ev = [], regles = [];
    marqueurs.forEach((m, i) => {
      let best = 1e9, bs = 0;
      pts.forEach((q, j) => { const d = Math.hypot(q[0]-m.x, q[1]-m.y); if(d < best){ best = d; bs = j*pas; } });
      if(best >= 22 || m.cat === 'chambre') return;
      if(rg[m.nom] && !regles.some(r => r.nom === m.nom)) regles.push({i, nom:m.nom, type:rg[m.nom], s:bs});
      else if(!rg[m.nom] && PASSANT.has(m.cat)) ev.push({s:bs});
    });
    regles.sort((a, b) => a.s - b.s);
    const frein = regles.find(r => r.type === 'frein'), bloc = regles.find(r => r.type === 'bloc');
    trajets.push({nom, p, L, ev, regles, frein, bloc, n:NB_POISSONS[nom] || 2, fish:[]});
  });

  const forme_poisson = 'M14,0 C8,-7 -2,-8 -9,-3 L-16,-8 L-14,0 L-16,8 L-9,3 C-2,8 8,7 14,0 Z';
  function creerPoisson(decalage){
    const g = el('g', {opacity:0}, calqueFish);
    el('path', {d:forme_poisson, fill:COULEURS_POISSON, stroke:'#fff', 'stroke-width':2.5, 'stroke-linejoin':'round'}, g);
    el('circle', {cx:8, cy:-1.5, r:1.7, fill:'#0B1F3A'}, g);
    const bulle = el('g', {opacity:0}, calqueFish);
    const fond = el('circle', {r:19, fill:'#E0314B', stroke:'#fff', 'stroke-width':3}, bulle);
    const x = el('text', {y:8, 'text-anchor':'middle', 'font-size':26, 'font-weight':800, fill:'#fff'}, bulle); x.textContent = '✕';
    return {g, bulle, fond, signe:x, s:0, etat:'attente', t:-decalage, op:0, passer:false, ancienS:0, cible:0};
  }
  trajets.forEach(tr => {
    for(let i = 0; i < tr.n; i++) tr.fish.push(creerPoisson(i * 2.4));
    // balises : ouvrages à règle (ou « Passage libre » en bout de trajet)
    const balises = tr.regles.map(r => ({type:r.type, x:marqueurs[r.i].x, y:marqueurs[r.i].y}));
    balises.forEach(bl => {
      const g = el('g', {class:'cc-balise ' + (bl.type === 'bloc' ? 'front' : bl.type), transform:'translate('+bl.x+' '+bl.y+')'}, calqueFront);
      el('circle', {class:'cc-onde', r:22, fill:'none'}, g);
      el('circle', {class:'cc-onde o2', r:22, fill:'none'}, g);
      const txt = bl.type === 'bloc' ? 'Front de colonisation' : (bl.type === 'frein' ? 'Fortement freinés' : 'Passage libre');
      const w = txt.length * 11.4 + 26, dy = bl.type === 'frein' ? 62 : (bl.type === 'bloc' ? -58 : -50);
      const etq = el('g', {transform:'translate(0 '+dy+')'}, g);
      el('rect', {x:-w/2, y:-20, width:w, height:36, rx:18, class:'cc-balise-fond'}, etq);
      const t = el('text', {y:5, 'text-anchor':'middle', class:'cc-balise-txt'}, etq); t.textContent = txt;
    });
  });

  function ondeFranchissement(x, y){
    const c = el('circle', {cx:x, cy:y, r:12, fill:'none', stroke:'#2FBF71', 'stroke-width':5, opacity:.9}, calqueFish);
    const t0 = performance.now();
    (function f(t){ const u = (t - t0)/700; if(u >= 1){ c.remove(); return; }
      c.setAttribute('r', 12 + u*34); c.setAttribute('opacity', .9*(1-u)); requestAnimationFrame(f); })(t0);
  }
  let anim = true, derniere = performance.now(), horloge = 0;
  function pointSur(tr, s){
    s = Math.max(0, Math.min(tr.L, s));
    const a = tr.p.getPointAtLength(s), b = tr.p.getPointAtLength(Math.min(tr.L, s + 5));
    let ang = Math.atan2(b.y - a.y, b.x - a.x);
    if(s + 5 > tr.L){ const c = tr.p.getPointAtLength(Math.max(0, s - 5)); ang = Math.atan2(a.y - c.y, a.x - c.x); }
    return {x:a.x, y:a.y, ang};
  }
  // chaque poisson : nage → (freiné) → bute → pause → disparaît → repart
  function nouveauDepart(tr, f){
    f.s = 0; f.ancienS = 0; f.op = 0; f.entree = 0; f.etat = 'nage'; f.t = 0;
    f.passer = !!tr.frein && tr.bloc && Math.random() < 0.4;                    // quelques poissons seulement franchissent le frein
    const arret = f.passer ? tr.bloc : (tr.frein || tr.bloc);
    f.cible = arret ? Math.max(40, arret.s - 24) : tr.L;
    f.typeArret = arret ? arret.type : 'libre';
  }
  function image(now){
    requestAnimationFrame(image);
    const dt = Math.min(0.05, (now - derniere) / 1000); derniere = now;
    if(!anim) return;
    horloge += dt;
    trajets.forEach(tr => {
      tr.fish.forEach(f => {
        if(f.etat === 'attente'){ f.t += dt; if(f.t >= 0){ nouveauDepart(tr, f); } else return; }
        f.t += dt;
        let deport = 0, bulle = 0;
        if(f.etat === 'nage'){
          let v = VITESSE;
          if(f.passer && tr.frein){                                            // le poisson peine à franchir le frein, puis repart
            const d = f.s - tr.frein.s;
            if(d > -70 && d < 60){ v = VITESSE * 0.3; deport = Math.sin(horloge * 14) * 3.4; }
          }
          f.s += v * dt; f.entree = Math.min(1, f.entree + dt * 2);
          deport += Math.sin(horloge * 5 + f.cible) * 2.4;
          if(f.typeArret === 'libre'){                                         // aucun obstacle : le poisson continue et s'estompe peu à peu
            f.op = Math.min(f.entree, Math.max(0, (tr.L - f.s) / 190));
            if(f.s >= tr.L){ f.etat = 'repos'; f.t = 0; f.op = 0; }
          } else {
            f.op = f.entree;
            if(f.s >= f.cible){ f.s = f.cible; f.etat = 'bute'; f.t = 0; }
          }
        } else if(f.etat === 'bute'){
          const dureeBute = 1.9;
          f.s = f.cible - Math.abs(Math.sin(f.t * 5.2)) * 22 * (1 - f.t / dureeBute * .35); deport = Math.sin(f.t * 21) * 2.4;
          bulle = f.t > .7 ? 1 : 0;
          if(f.t >= dureeBute){ f.etat = 'pause'; f.t = 0; }
        } else if(f.etat === 'pause'){
          bulle = 1; if(f.t >= 1.2){ f.etat = 'fondu'; f.t = 0; }
        } else if(f.etat === 'fondu'){
          f.op = Math.max(0, 1 - f.t / .5); bulle = f.op; if(f.t >= .5){ f.etat = 'repos'; f.t = 0; f.op = 0; }
        } else if(f.etat === 'repos'){
          f.op = 0; if(f.t >= 1.2) nouveauDepart(tr, f);
        }
        if(f.etat === 'repos'){ f.g.setAttribute('opacity', 0); f.bulle.setAttribute('opacity', 0); return; }
        // ouvrages franchis (onde verte)
        tr.ev.forEach(e => { if(f.ancienS < e.s && f.s >= e.s){ const q = pointSur(tr, e.s); ondeFranchissement(q.x, q.y); } });
        f.ancienS = Math.max(f.ancienS, f.s);
        const q = pointSur(tr, f.s);
        const nx = -Math.sin(q.ang) * deport, ny = Math.cos(q.ang) * deport;
        f.g.setAttribute('transform', 'translate('+(q.x+nx)+' '+(q.y+ny)+') rotate('+(q.ang*180/Math.PI)+') scale(1.9)');
        f.g.setAttribute('opacity', f.op);
        // bulle : ✕ rouge (bloqué) ou « ! » orange (freiné)
        const frein = f.typeArret === 'frein';
        f.fond.setAttribute('fill', frein ? '#F08A1C' : '#E0314B'); f.signe.textContent = frein ? '!' : '✕';
        f.bulle.setAttribute('transform', 'translate('+(q.x+nx)+' '+(q.y+ny-44)+')');
        f.bulle.setAttribute('opacity', bulle);
      });
    });
  }
  requestAnimationFrame(image);
  const btnAnim = document.getElementById('cc-anim');
  btnAnim.addEventListener('click', () => {
    anim = !anim;
    btnAnim.classList.toggle('actif', anim); btnAnim.setAttribute('aria-pressed', anim ? 'true' : 'false');
    calqueAnim.style.display = anim ? '' : 'none';
    if(anim) derniere = performance.now();
  });

  /* ================= zoom / déplacement ================= */
  let s0 = 1, s = 1, tx = 0, ty = 0;
  const SMAX = 6;
  function limites(){
    const cw = cadre.clientWidth, ch = cadre.clientHeight, w = LARG*s, h = HAUT*s;
    tx = w <= cw ? (cw - w)/2 : Math.min(0, Math.max(cw - w, tx));
    ty = h <= ch ? (ch - h)/2 : Math.min(0, Math.max(ch - h, ty));
  }
  function dessiner(){
    limites();
    scene.style.transform = 'translate('+tx+'px,'+ty+'px) scale('+s+')';
    const k = Math.max(.6, Math.min(1.5, 1.5 * Math.pow(s0 / s, .75)));
    scene.style.setProperty('--k', k.toFixed(3));
  }
  function ajuster(){ s0 = Math.min(cadre.clientWidth / LARG, cadre.clientHeight / HAUT); if(s < s0) s = s0; dessiner(); }
  function zoomer(f, cx, cy){
    const n = Math.max(s0, Math.min(s0*SMAX, s*f)), r = n / s;
    tx = cx - (cx - tx)*r; ty = cy - (cy - ty)*r; s = n; dessiner();
  }
  const centre = () => [cadre.clientWidth/2, cadre.clientHeight/2];
  function vueInitiale(){
    const xs = marqueurs.map(m => m.x), ys = marqueurs.map(m => m.y), marge = 130;
    const x0 = Math.min(...xs) - marge - 200, x1 = Math.max(...xs) + marge, y0 = Math.min(...ys) - marge, y1 = Math.max(...ys) + marge;
    const cw = cadre.clientWidth, ch = cadre.clientHeight;
    s = Math.max(s0, Math.min(cw/(x1-x0), ch/(y1-y0)));
    tx = cw/2 - s*(x0+x1)/2; ty = ch/2 - s*(y0+y1)/2; dessiner();
  }
  document.getElementById('cc-zoom-plus').addEventListener('click', () => zoomer(1.6, ...centre()));
  document.getElementById('cc-zoom-moins').addEventListener('click', () => zoomer(1/1.6, ...centre()));
  document.getElementById('cc-zoom-reset').addEventListener('click', vueInitiale);
  const pts = new Map(); let depart = null, dist0 = 0, sPinch = 1;
  cadre.addEventListener('pointerdown', e => {
    if(e.target.closest('.cc-controles, .cc-fiche')) return;
    pts.set(e.pointerId, {x:e.clientX, y:e.clientY}); deplace = false;
    if(pts.size === 1) depart = {x:e.clientX, y:e.clientY, tx, ty};
    if(pts.size === 2){ const [a,b] = [...pts.values()]; dist0 = Math.hypot(a.x-b.x, a.y-b.y); sPinch = s; depart = null; }
  });
  cadre.addEventListener('pointermove', e => {
    if(!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, {x:e.clientX, y:e.clientY});
    const r = cadre.getBoundingClientRect();
    if(pts.size === 2){
      const [a,b] = [...pts.values()], d = Math.hypot(a.x-b.x, a.y-b.y);
      if(dist0 > 0){ deplace = true; zoomer(Math.max(s0, Math.min(s0*SMAX, sPinch*d/dist0)) / s, (a.x+b.x)/2 - r.left, (a.y+b.y)/2 - r.top); }
    } else if(pts.size === 1 && depart){
      const dx = e.clientX - depart.x, dy = e.clientY - depart.y;
      if(!deplace && Math.hypot(dx,dy) > 8) deplace = true;
      if(deplace){ tx = depart.tx + dx; ty = depart.ty + dy; dessiner(); }
    }
  });
  function lacher(e){
    pts.delete(e.pointerId);
    if(pts.size === 1){ const p = [...pts.values()][0]; depart = {x:p.x, y:p.y, tx, ty}; }
    if(pts.size === 0){ depart = null; setTimeout(() => { deplace = false; }, 30); }
  }
  cadre.addEventListener('pointerup', e => {
    const tap = !deplace && pts.size === 1 && !e.target.closest('.cc-marq, .cc-controles, .cc-fiche');
    lacher(e); if(tap) fermer();
  });
  cadre.addEventListener('pointercancel', lacher);
  cadre.addEventListener('wheel', e => { e.preventDefault(); const r = cadre.getBoundingClientRect(); zoomer(e.deltaY < 0 ? 1.2 : 1/1.2, e.clientX - r.left, e.clientY - r.top); }, {passive:false});
  window.addEventListener('resize', ajuster);
  ajuster(); appliquer(); requestAnimationFrame(vueInitiale);
})();
