/* Comparateur « remonter le temps » : vue satellite (gauche) / carte de Cassini (droite).
   Cartes en direct : tuiles WMTS de la Géoplateforme de l'IGN (connexion internet requise).
   Moteur de carte minimal (Web Mercator, tuiles 256 px) — aucune librairie externe. */
(function(){
  const cmp = document.getElementById('cmp');
  if(!cmp) return;

  /* ---------- configuration ---------- */
  // Couches de la Géoplateforme de l'IGN (identifiants, formats et grilles relevés dans le GetCapabilities)
  const CATALOGUE = {
    aerienne:  {layer:'ORTHOIMAGERY.ORTHOPHOTOS',                 style:'normal',            format:'image/jpeg', matrice:'PM',      natif:19, titre:'vue aérienne'},
    plan:      {layer:'GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2',        style:'normal',            format:'image/png',  matrice:'PM',      natif:19, titre:'carte IGN'},
    cassini:   {layer:'BNF-IGNF_GEOGRAPHICALGRIDSYSTEMS.CASSINI', style:'normal',            format:'image/png',  matrice:'PM_6_14', natif:14, titre:'carte de Cassini (XVIIIe siècle)'},
    etatmajor: {layer:'GEOGRAPHICALGRIDSYSTEMS.ETATMAJOR40',      style:'normal',            format:'image/jpeg', matrice:'PM_6_15', natif:15, titre:'carte d’état-major (XIXe siècle)'},
    aerien1950:{layer:'ORTHOIMAGERY.ORTHOPHOTOS.1950-1965',       style:'BDORTHOHISTORIQUE', format:'image/png',  matrice:'PM',      natif:18, titre:'première vue aérienne (1950-1965)'}
  };
  const DEFAUT = {moderne:'aerienne', ancien:'cassini'};
  const urlTuile = (c, z, x, y) => 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&STYLE=' + c.style + '&TILEMATRIXSET=' + c.matrice
      + '&FORMAT=' + c.format + '&LAYER=' + c.layer + '&TILEMATRIX=' + z + '&TILEROW=' + y + '&TILECOL=' + x;
  const LIEUX = {
    poses:   {lat:49.2967, lon:1.2489, z:13},
    rouen:   {lat:49.4432, lon:1.0993, z:12},
    paris:   {lat:48.8566, lon:2.3522, z:12},
    maisonsalfort:{lat:48.815699, lon:2.424900, z:15},
    estuaire:{lat:49.4600, lon:0.2600, z:10.5}
  };
  const PINS = [
    {nom:'Poses', lat:49.2967, lon:1.2489},
    {nom:'Maisons-Alfort', lat:48.815699, lon:2.424900}
  ];
  const PIN = LIEUX.poses;
  const ZMIN = 8, ZMAX = 16;
  const BORNES = {latMin:47.5, latMax:50.6, lonMin:-1.8, lonMax:4.2};

  /* ---------- Web Mercator ---------- */
  const R2D = 180 / Math.PI;
  const monde = (lon, lat, z) => {
    const t = 256 * Math.pow(2, z), s = Math.sin(lat / R2D);
    return {x:(lon + 180) / 360 * t, y:(0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * t};
  };
  const lonlat = (x, y, z) => {
    const t = 256 * Math.pow(2, z), n = Math.PI - 2 * Math.PI * y / t;
    return {lon:x / t * 360 - 180, lat:R2D * Math.atan(Math.sinh(n))};
  };

  /* ---------- couches ---------- */
  const vue = document.getElementById('cmp-vue');
  const calques = {};
  ['moderne','ancien'].forEach(k => {
    const conteneur = document.getElementById('cmp-' + k).querySelector('.cmp-tuiles');
    const pins = PINS.map(pn => {
      const el = document.createElement('div');
      el.className = 'cmp-pin'; el.innerHTML = '<span></span><b>' + pn.nom + '</b>';
      conteneur.parentNode.appendChild(el);
      return {el, lat:pn.lat, lon:pn.lon};
    });
    calques[k] = {id:DEFAUT[k], cfg:CATALOGUE[DEFAUT[k]], el:conteneur, tuiles:new Map(), pins};
  });

  /* ---------- choix de la couche de chaque côté ---------- */
  function choisirCouche(cote, id){
    const L = calques[cote];
    if(L.id === id) return;
    L.id = id; L.cfg = CATALOGUE[id];
    for(const [, t] of L.tuiles) t.img.remove();
    L.tuiles.clear();
    document.querySelectorAll('[data-cote="' + cote + '"] button').forEach(b => b.setAttribute('aria-pressed', b.dataset.couche === id ? 'true' : 'false'));
    demander();
  }
  document.querySelectorAll('.cmp-choix button').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation(); choisirCouche(b.closest('.cmp-choix').dataset.cote, b.dataset.couche);
  }));

  let view = {lon:PIN.lon, lat:PIN.lat, z:PIN.z};
  function borner(){
    view.z = Math.max(ZMIN, Math.min(ZMAX, view.z));
    view.lat = Math.max(BORNES.latMin, Math.min(BORNES.latMax, view.lat));
    view.lon = Math.max(BORNES.lonMin, Math.min(BORNES.lonMax, view.lon));
  }
  let pendant = false;
  function demander(){ if(!pendant){ pendant = true; requestAnimationFrame(() => { pendant = false; dessiner(); }); } }

  function dessiner(){
    const w = vue.clientWidth, h = vue.clientHeight;
    if(!w || !h) return;
    const c = monde(view.lon, view.lat, view.z);
    const tlx = c.x - w / 2, tly = c.y - h / 2;
    for(const k in calques){
      const L = calques[k];
      const zt = Math.min(Math.round(view.z), L.cfg.natif);
      const n = Math.pow(2, zt), ts = 256 * Math.pow(2, view.z - zt);
      const x0 = Math.floor(tlx / ts), x1 = Math.floor((tlx + w) / ts);
      const y0 = Math.max(0, Math.floor(tly / ts)), y1 = Math.min(n - 1, Math.floor((tly + h) / ts));
      let toutes = true;
      for(let ty = y0; ty <= y1; ty++){
        for(let tx = x0; tx <= x1; tx++){
          const xm = ((tx % n) + n) % n, cle = zt + '/' + xm + '/' + ty;
          let t = L.tuiles.get(cle);
          if(!t){
            const img = document.createElement('img');
            img.draggable = false; img.alt = '';
            img.onerror = () => { img.dataset.fini = '1'; img.style.visibility = 'hidden'; };
            img.onload = () => { img.dataset.fini = '1'; demander(); };
            img.src = urlTuile(L.cfg, zt, xm, ty);
            L.el.appendChild(img);
            t = {img, zt};
            L.tuiles.set(cle, t);
          }
          if(!t.img.dataset.fini) toutes = false;
        }
      }
      // positionnement de toutes les tuiles présentes (niveaux conservés tant que le niveau courant n'est pas chargé)
      for(const [cle, t] of L.tuiles){
        const [z, x, y] = cle.split('/').map(Number);
        const s = 256 * Math.pow(2, view.z - z);
        const st = t.img.style;
        st.width = st.height = (s + 0.6) + 'px';
        st.left = (x * s - tlx) + 'px'; st.top = (y * s - tly) + 'px';
        st.zIndex = z === zt ? 2 : 1;
        const gx = x * s - tlx, gy = y * s - tly;
        const hors = gx + s < -w || gx > 2 * w || gy + s < -h || gy > 2 * h;
        if(hors || (toutes && z !== zt)){ t.img.remove(); L.tuiles.delete(cle); }
      }
      L.pins.forEach(pn => { const p = monde(pn.lon, pn.lat, view.z); pn.el.style.transform = 'translate(' + (p.x - tlx) + 'px,' + (p.y - tly) + 'px)'; });
    }
  }
  const centrerSur = (lon, lat, z) => { view = {lon, lat, z}; borner(); demander(); };

  /* ---------- zoom animé autour d'un point ---------- */
  let anim = null;
  function zoomVers(zCible, px, py){
    zCible = Math.max(ZMIN, Math.min(ZMAX, zCible));
    const w = vue.clientWidth, h = vue.clientHeight;
    px = px == null ? w / 2 : px; py = py == null ? h / 2 : py;
    const c = monde(view.lon, view.lat, view.z);
    const ancre = lonlat(c.x + (px - w / 2), c.y + (py - h / 2), view.z);
    anim = {z0:view.z, z1:zCible, t0:performance.now(), px, py, ancre};
    (function pas(now){
      if(!anim || anim.ancre !== ancre) return;
      const u = Math.min(1, (now - anim.t0) / 220), e = 1 - Math.pow(1 - u, 3);
      view.z = anim.z0 + (anim.z1 - anim.z0) * e;
      const a = monde(ancre.lon, ancre.lat, view.z);
      const ctr = lonlat(a.x - (px - w / 2), a.y - (py - h / 2), view.z);
      view.lon = ctr.lon; view.lat = ctr.lat; borner(); dessiner();
      if(u < 1) requestAnimationFrame(pas); else anim = null;
    })(anim.t0);
  }
  document.getElementById('cmp-plus').addEventListener('click', () => { arreterDemo(); zoomVers(Math.round(view.z) + 1); });
  document.getElementById('cmp-moins').addEventListener('click', () => { arreterDemo(); zoomVers(Math.round(view.z) - 1); });
  document.getElementById('cmp-lieux').addEventListener('click', e => {
    const b = e.target.closest('button[data-lieu]'); if(!b) return;
    arreterDemo(); anim = null;
    const l = LIEUX[b.dataset.lieu]; centrerSur(l.lon, l.lat, l.z);
  });

  /* ---------- déplacement / pincement ---------- */
  const pts = new Map(); let depart = null, dist0 = 0, z0 = 0;
  vue.addEventListener('pointerdown', e => {
    arreterDemo(); anim = null;
    vue.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, {x:e.clientX, y:e.clientY});
    if(pts.size === 1){ const c = monde(view.lon, view.lat, view.z); depart = {x:e.clientX, y:e.clientY, cx:c.x, cy:c.y, z:view.z}; }
    if(pts.size === 2){ const [a, b] = [...pts.values()]; dist0 = Math.hypot(a.x - b.x, a.y - b.y); z0 = view.z; depart = null; }
  });
  vue.addEventListener('pointermove', e => {
    if(!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, {x:e.clientX, y:e.clientY});
    if(pts.size === 2 && dist0 > 0){
      const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      const r = vue.getBoundingClientRect();
      const zc = Math.max(ZMIN, Math.min(ZMAX, z0 + Math.log2(d / dist0)));
      const w = vue.clientWidth, h = vue.clientHeight, px = (a.x + b.x) / 2 - r.left, py = (a.y + b.y) / 2 - r.top;
      const c = monde(view.lon, view.lat, view.z), anc = lonlat(c.x + (px - w/2), c.y + (py - h/2), view.z);
      view.z = zc; const q = monde(anc.lon, anc.lat, zc), ctr = lonlat(q.x - (px - w/2), q.y - (py - h/2), zc);
      view.lon = ctr.lon; view.lat = ctr.lat; borner(); demander();
    } else if(pts.size === 1 && depart){
      const ctr = lonlat(depart.cx - (e.clientX - depart.x), depart.cy - (e.clientY - depart.y), depart.z);
      view.lon = ctr.lon; view.lat = ctr.lat; borner(); demander();
    }
  });
  const lacher = e => {
    pts.delete(e.pointerId);
    if(pts.size === 1){ const p = [...pts.values()][0], c = monde(view.lon, view.lat, view.z); depart = {x:p.x, y:p.y, cx:c.x, cy:c.y, z:view.z}; }
    if(pts.size === 0) depart = null;
  };
  vue.addEventListener('pointerup', lacher); vue.addEventListener('pointercancel', lacher);
  vue.addEventListener('wheel', e => { e.preventDefault(); arreterDemo(); const r = vue.getBoundingClientRect();
    zoomVers(view.z + (e.deltaY < 0 ? 0.5 : -0.5), e.clientX - r.left, e.clientY - r.top); }, {passive:false});
  vue.addEventListener('dblclick', e => { const r = vue.getBoundingClientRect(); zoomVers(view.z + 1, e.clientX - r.left, e.clientY - r.top); });
  window.addEventListener('resize', demander);

  /* ---------- barre de comparaison ---------- */
  const prise = document.getElementById('cmp-prise');
  let pos = 50, demo = true, t0 = performance.now();
  function arreterDemo(){ demo = false; }
  const appliquer = p => {
    pos = Math.max(0, Math.min(100, p));
    cmp.style.setProperty('--pos', pos + '%');
    prise.setAttribute('aria-valuenow', Math.round(pos));
  };
  (function balayage(t){            // petite démonstration tant que personne n'a touché
    if(!demo) return;
    appliquer(50 + 22 * Math.sin((t - t0) / 1800));
    requestAnimationFrame(balayage);
  })(t0);
  let tire = false;
  const depuis = e => { const r = cmp.getBoundingClientRect(); appliquer((e.clientX - r.left) / r.width * 100); };
  prise.addEventListener('pointerdown', e => { arreterDemo(); tire = true; prise.setPointerCapture(e.pointerId); e.stopPropagation(); depuis(e); });
  prise.addEventListener('pointermove', e => { if(tire) depuis(e); });
  const fin = () => { tire = false; };
  prise.addEventListener('pointerup', fin); prise.addEventListener('pointercancel', fin);
  prise.addEventListener('keydown', e => {
    if(e.key === 'ArrowLeft'){ arreterDemo(); appliquer(pos - 5); e.preventDefault(); }
    if(e.key === 'ArrowRight'){ arreterDemo(); appliquer(pos + 5); e.preventDefault(); }
  });
  dessiner();
})();
