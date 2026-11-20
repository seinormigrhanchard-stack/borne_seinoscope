/* Carte des stations de contrôle : schéma statique intégré au projet (aucune connexion nécessaire).
   Les stations sont placées à partir de leurs coordonnées géographiques exactes (WGS 84), projetées sur le schéma ;
   le point est ensuite recalé sur le cours d'eau voisin. Pour déplacer une station, modifier ses coordonnées ci-dessous. */
(function(){
  const svg = document.getElementById('cs-svg'), cadre = document.getElementById('cs-cadre'), pinsEl = document.getElementById('cs-pins');
  if(!svg || !cadre || typeof STATIONS === 'undefined') return;

  // Projection du schéma : [longitude, y de Mercator, 1] -> (x, y) du dessin (calée sur des points de contrôle connus)
  const PROJ = {ax:464.5145, bx:-3317.7228, cx:3459.2620, ay:-6.6470, by:-23436.9269, cy:23909.5327};
  const mercY = lat => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360));
  const proj = (lat, lon) => { const m = mercY(lat); return {x:PROJ.ax * lon + PROJ.bx * m + PROJ.cx, y:PROJ.ay * lon + PROJ.by * m + PROJ.cy}; };

  /* Stations : latitude, longitude, cours d'eau où recaler le point, côté du libellé, décalage éventuel (px du dessin) */
  const POS = {
    'pont-audemer':  {lat:49.352806, lon:0.524107, riv:'r-risle', cote:'d'},
    'poses-rg':      {lat:49.308458, lon:1.235280, riv:'r-seine', cote:'b', dx:-6, dy:12},
    'poses-rd':      {lat:49.311108, lon:1.237675, riv:'r-seine', cote:'d', dx:16, dy:-14, comme:'poses-rg'},   // Amfreville-sous-les-Monts : même point que Poses RG, décalé
    'pontoise':      {lat:49.040639, lon:2.097888, riv:'r-oise',  cote:'g'},
    'choisy-au-bac': {lat:49.431518, lon:2.887515, riv:'r-aisne', cote:'g'},
    'maisons-alfort':{lat:48.815917, lon:2.424672, riv:'r-marne', cote:'d'}
  };
  const COURT = {'poses-rg':'Poses RG', 'poses-rd':'Amfreville (Poses RD)', 'pontoise':'Pontoise', 'choisy-au-bac':'Choisy-au-Bac', 'maisons-alfort':'Maisons-Alfort', 'pont-audemer':'Pont-Audemer'};

  // recale le point sur le cours d'eau le plus proche (s'il est à moins de 30 unités du dessin)
  function recaler(p, idRiv){
    const el = document.getElementById(idRiv); if(!el) return p;
    const L = el.getTotalLength(); let best = null;
    for(let s = 0; s <= L; s += 2){ const q = el.getPointAtLength(s), d = Math.hypot(q.x - p.x, q.y - p.y); if(!best || d < best.d) best = {x:q.x, y:q.y, d}; }
    return best && best.d < 30 ? {x:best.x, y:best.y} : p;
  }

  const pins = STATIONS.filter(s => POS[s.id]).map(s => {
    const c = POS[s.id];
    // deux stations quasi confondues (Poses) partagent le même point recalé, légèrement décalé
    const base = c.comme ? POS[c.comme] : c;
    let p = recaler(proj(base.lat, base.lon), base.riv); p = {x:p.x + (c.dx || 0), y:p.y + (c.dy || 0)};
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'cm-pin tap' + (s.statut ? ' projet' : '') + (c.cote === 'g' ? ' gauche' : '') + (c.cote === 'b' ? ' bas' : '');
    b.dataset.id = s.id;
    b.innerHTML = '<span class="cm-point"></span><span class="cm-label">' + COURT[s.id] + ' · ' + s.riviere + '</span>';
    b.addEventListener('click', () => afficherStation(s.id));
    pinsEl.appendChild(b);
    return {el:b, p};
  });

  function placer(){
    const ctm = svg.getScreenCTM(); if(!ctm) return;
    const r = cadre.getBoundingClientRect(), pt = svg.createSVGPoint();
    pins.forEach(o => { pt.x = o.p.x; pt.y = o.p.y; const q = pt.matrixTransform(ctm); o.el.style.transform = 'translate(' + (q.x - r.left) + 'px,' + (q.y - r.top) + 'px)'; });
  }
  window.addEventListener('resize', placer);
  placer(); requestAnimationFrame(placer);
  if(window.ResizeObserver) new ResizeObserver(placer).observe(cadre);
  const actif = document.querySelector('#station-detail h2'); if(actif) placer();
})();
