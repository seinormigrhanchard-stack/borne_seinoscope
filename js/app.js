/* ============================================================
   NAVIGATION ENTRE LES PAGES HTML
   ============================================================ */
const PAGES = {
  accueil: 'index.html',
  poissons: 'poissons.html',
  seine: 'seine.html',
  suivi: 'suivi.html',
  restauration: 'restauration.html',
  carte: 'carte.html',
  jeunes: 'jeunes.html'
};
function allerA(id){
  const destination = PAGES[id] || 'index.html';
  window.location.href = destination;
}

// Depuis l'écran de veille, afficher l'accueil de cette même page sans la recharger.
function demarrerAccueil(){
  const veille = document.getElementById('veille');
  const accueil = document.getElementById('accueil');
  if(veille) veille.classList.remove('active');
  if(accueil) accueil.classList.add('active');
}
function resetVeilleTimer(){ /* Plus de retour automatique : chaque rubrique est une page indépendante. */ }

/* ============================================================
   ESPACE JEUNES PUBLICS : bascule d'onglets
   ============================================================ */
function choisirJeu(nom){
  document.querySelectorAll('#jeunes .onglet').forEach(b => b.classList.toggle('actif', b.dataset.jeu === nom));
  document.querySelectorAll('#jeunes .panneau-onglet').forEach(p => p.classList.remove('actif'));
  document.getElementById('jeu-' + nom).classList.add('actif');
  if(nom === 'labyrinthe'){ renderLabyrinthe(); }
  if(nom === 'anguille' && window.anguilleVoir){ anguilleVoir(); }
}

/* ---------- Jeu 1 : Memory des poissons ---------- */
let memoryState = { cards:[], flipped:[], matched:new Set(), moves:0, locked:false };

function initMemory(){
  let cards = [];
  POISSONS.forEach(p => { cards.push({especeId:p.id}); cards.push({especeId:p.id}); });
  for(let i = cards.length - 1; i > 0; i--){
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  cards = cards.map((c, i) => ({...c, uid:i}));
  memoryState = { cards, flipped:[], matched:new Set(), moves:0, locked:false };
  const victoire = document.getElementById('memory-victoire');
  if(victoire) victoire.remove();
  renderMemory();
  updateMemoryInfo();
}

function renderMemory(){
  const cible = document.getElementById('memory-grille');
  if(!cible) return;
  cible.innerHTML = memoryState.cards.map(c => {
    const p = POISSONS.find(x => x.id === c.especeId);
    const estRetournee = memoryState.flipped.includes(c.uid) || memoryState.matched.has(c.uid);
    return `<button class="memory-carte tap ${estRetournee ? 'retournee' : ''} ${memoryState.matched.has(c.uid) ? 'trouvee' : ''}" data-uid="${c.uid}" onclick="retournerCarte(${c.uid})">
      <span class="dos">〜</span>
      <span class="face"><img src="illustrations-memory/${p.id}.png" alt="" draggable="false"><b>${p.nom}</b></span>
    </button>`;
  }).join('');
}

function updateMemoryInfo(){
  const el = document.getElementById('memory-info');
  if(!el) return;
  el.textContent = `Coups : ${memoryState.moves} · Paires trouvées : ${memoryState.matched.size / 2} / ${POISSONS.length}`;
}

function retournerCarte(uid){
  if(memoryState.locked) return;
  if(memoryState.flipped.includes(uid) || memoryState.matched.has(uid)) return;
  memoryState.flipped.push(uid);
  renderMemory();
  if(memoryState.flipped.length === 2){
    memoryState.moves++;
    memoryState.locked = true;
    const [a, b] = memoryState.flipped;
    const ca = memoryState.cards.find(c => c.uid === a);
    const cb = memoryState.cards.find(c => c.uid === b);
    if(ca.especeId === cb.especeId){
      memoryState.matched.add(a); memoryState.matched.add(b);
      memoryState.flipped = [];
      memoryState.locked = false;
      updateMemoryInfo();
      renderMemory();
      if(memoryState.matched.size === memoryState.cards.length){
        setTimeout(() => {
          const cible = document.getElementById('jeu-memory');
          if(!document.getElementById('memory-victoire')){
            const msg = document.createElement('p');
            msg.id = 'memory-victoire';
            msg.className = 'lab-victoire';
            msg.textContent = `🎉 Bravo ! Toutes les paires trouvées en ${memoryState.moves} coups.`;
            cible.appendChild(msg);
          }
        }, 200);
      }
    } else {
      updateMemoryInfo();
      setTimeout(() => {
        memoryState.flipped = [];
        memoryState.locked = false;
        renderMemory();
      }, 900);
    }
  }
}

/* ---------- Jeu 2 : Labyrinthe de l'alose ---------- */
// Chaque partie génère un nouveau labyrinthe (avec des culs-de-sac). Rangée 0 = la mer (départ), dernière rangée = les frayères (arrivée).
const LAB_NC = 6, LAB_NL = 5;                 // cases du labyrinthe : 6 colonnes × 5 rangées
const LAB_W = 2*LAB_NC + 1, LAB_M = 2*LAB_NL + 1, LAB_H = LAB_M + 2;
let LAB_ROWS = [];
let labPos = { row:0, col:0 };

function genererLabyrinthe(){
  const voisins = [[-1,0],[1,0],[0,-1],[0,1]];
  for(let essai = 0; essai < 60; essai++){
    const M = Array.from({length:LAB_M}, () => Array(LAB_W).fill(0));
    const vu = Array.from({length:LAB_NL}, () => Array(LAB_NC).fill(false));
    const pile = [[Math.floor(Math.random()*LAB_NL), Math.floor(Math.random()*LAB_NC)]];
    vu[pile[0][0]][pile[0][1]] = true; M[2*pile[0][0]+1][2*pile[0][1]+1] = 1;
    while(pile.length){
      const [i, j] = pile[pile.length-1];
      const libres = voisins.filter(([di,dj]) => { const a = i+di, b = j+dj; return a>=0 && a<LAB_NL && b>=0 && b<LAB_NC && !vu[a][b]; });
      if(!libres.length){ pile.pop(); continue; }
      const [di, dj] = libres[Math.floor(Math.random()*libres.length)], a = i+di, b = j+dj;
      vu[a][b] = true; M[2*a+1][2*b+1] = 1; M[2*i+1+di][2*j+1+dj] = 1;
      pile.push([a, b]);
    }
    const ce = 2*Math.floor(Math.random()*LAB_NC)+1, cs = 2*Math.floor(Math.random()*LAB_NC)+1;
    M[0][ce] = 1; M[LAB_M-1][cs] = 1;
    // longueur du chemin solution : on exige un parcours assez long
    const dist = Array.from({length:LAB_M}, () => Array(LAB_W).fill(-1));
    dist[0][ce] = 0; const file = [[0, ce]];
    while(file.length){
      const [m, c] = file.shift();
      voisins.forEach(([dm,dc]) => { const a = m+dm, b = c+dc;
        if(a>=0 && a<LAB_M && b>=0 && b<LAB_W && M[a][b] === 1 && dist[a][b] < 0){ dist[a][b] = dist[m][c]+1; file.push([a,b]); } });
    }
    if(dist[LAB_M-1][cs] >= 34 || essai === 59){
      const mer = Array(LAB_W).fill(1), frayeres = Array(LAB_W).fill(1);
      LAB_ROWS = [mer, ...M, frayeres];
      return ce;
    }
  }
}

function initLabyrinthe(){
  const entree = genererLabyrinthe();
  labPos = { row:0, col:entree };
  const victoire = document.getElementById('lab-victoire');
  if(victoire) victoire.remove();
  renderLabyrinthe();
}

function renderLabyrinthe(){
  const cible = document.getElementById('lab-grille');
  if(!cible) return;
  const alose = POISSONS.find(p => p.id === 'alose');
  let html = '';
  for(let r = LAB_ROWS.length - 1; r >= 0; r--){
    for(let c = 0; c < LAB_W; c++){
      const ouverte = LAB_ROWS[r][c] === 1;
      let cls = 'lab-cell ' + (ouverte ? 'ouverte' : 'fermee');
      if(r === 0) cls += ' depart';
      if(r === LAB_ROWS.length - 1) cls += ' but';
      const occ = (labPos.row === r && labPos.col === c) ? `<span class="occupant">${svgFish(alose, false)}</span>` : '';
      html += `<div class="${cls}">${occ}</div>`;
    }
  }
  cible.style.gridTemplateColumns = `repeat(${LAB_W}, 1fr)`;
  cible.style.aspectRatio = `${LAB_W}/${LAB_ROWS.length}`;
  cible.innerHTML = html;
}

function deplacerAlose(dCol, dRow){
  const nr = labPos.row + dRow, nc = labPos.col + dCol;
  if(nr < 0 || nr >= LAB_ROWS.length || nc < 0 || nc >= LAB_W) return;
  if(LAB_ROWS[nr][nc] !== 1) return;
  labPos = { row:nr, col:nc };
  renderLabyrinthe();
  if(nr === LAB_ROWS.length - 1){
    setTimeout(() => {
      const cible = document.getElementById('jeu-labyrinthe');
      if(!document.getElementById('lab-victoire')){
        const msg = document.createElement('p');
        msg.id = 'lab-victoire';
        msg.className = 'lab-victoire';
        msg.textContent = "🎉 Bravo, l'alose a rejoint les frayères de l'amont !";
        cible.appendChild(msg);
      }
    }, 150);
  }
}
document.addEventListener('keydown', e => {
  if(!document.getElementById('lab-grille') || !document.getElementById('jeu-labyrinthe').classList.contains('actif')) return;
  const m = {ArrowUp:[0,1], ArrowDown:[0,-1], ArrowLeft:[-1,0], ArrowRight:[1,0]}[e.key];
  if(m){ e.preventDefault(); deplacerAlose(m[0], m[1]); }
});

/* ============================================================
   Petits poissons flottants sur l'écran de veille
   ============================================================ */
function initVeillePoissons(){
  const cible = document.getElementById('veille-poissons');
  const choix = [POISSONS[0], POISSONS[2], POISSONS[5], POISSONS[3]];
  cible.innerHTML = choix.map((p,i) => `
    <div class="veille-poisson" style="width:${8+i*2}vw; top:${12+i*20}%; left:${-15}%; animation: nager${i} ${26+i*6}s linear infinite;">${svgFish(p,false)}</div>
  `).join('');
  const style = document.createElement('style');
  style.textContent = choix.map((p,i) => `
    @keyframes nager${i} { from { transform: translateX(0) scaleX(-1);} 49%{transform: translateX(130vw) scaleX(-1);} 50%{transform: translateX(130vw) scaleX(1);} to { transform: translateX(0) scaleX(1);} }
  `).join('');
  document.head.appendChild(style);
}

/* ============================================================
   INITIALISATION ADAPTEE A LA PAGE COURANTE
   ============================================================ */
if(document.getElementById('grille-poissons')) initGrillePoissons();
if(document.getElementById('liste-especes-sci')) initListeEspecesSci();
if(document.getElementById('rn-fishes')) initNavRiviere();
if(document.getElementById('veille-poissons')) initVeillePoissons();
if(document.getElementById('station-detail')) afficherStation('poses-rg');
if(document.getElementById('memory-grille')) initMemory();
if(document.getElementById('lab-grille')) initLabyrinthe();
if(document.getElementById('riviere-nav') && document.getElementById('veille-poissons')) {
  document.getElementById('riviere-nav').classList.add('masquee');
}


/* ============================================================
   ÉCRAN INTERACTIF : AUTRES POISSONS DU SEINOSCOPE
   Les illustrations sont appelées depuis les URL de l'OPSN.
   Elles sont également référencées dans le dossier d'illustrations.
   ============================================================ */
const HOLOBIO_POISSONS = [
  {id:'brochet',nom:'Brochet',latin:'Esox lucius',image:'illustration poissons holobiotiques/brochet.png',texte:'Prédateur emblématique des eaux calmes et végétalisées, le brochet chasse à l’affût. Il se reproduit en fin d’hiver et au début du printemps, dans les prairies inondées et les herbiers peu profonds.'},
  {id:'sandre',nom:'Sandre',latin:'Sander lucioperca',image:'illustration poissons holobiotiques/sandre.png',texte:'Le sandre est un grand prédateur aux yeux adaptés à la faible luminosité. Il fréquente surtout les eaux calmes ou lentes et chasse principalement des poissons, souvent au crépuscule et la nuit.'},
  {id:'perche',nom:'Perche',latin:'Perca fluviatilis',image:'illustration poissons holobiotiques/perche.png',texte:'Reconnaissable à ses bandes sombres et à ses nageoires orangées, la perche vit en groupes, surtout lorsqu’elle est jeune. Elle se nourrit de petits invertébrés puis devient progressivement piscivore.'},
  {id:'breme',nom:'Brème commune',latin:'Abramis brama',image:'illustration poissons holobiotiques/breme-commune.png',texte:'La brème commune possède un corps haut et comprimé. Elle affectionne les eaux lentes, les plans d’eau et les fonds vaseux, où elle recherche de petits organismes dans les sédiments.'},
  {id:'gardon',nom:'Gardon',latin:'Rutilus rutilus',image:'illustration poissons holobiotiques/gardon.png',texte:'Très commun dans les rivières lentes et les plans d’eau, le gardon est un poisson grégaire. Il consomme des végétaux, des petits invertébrés et du plancton, et constitue une proie importante pour les carnassiers.'},
  {id:'carpe',nom:'Carpe commune',latin:'Cyprinus carpio',image:'illustration poissons holobiotiques/carpe-commune.png',texte:'La carpe commune est un poisson robuste qui fréquente les eaux calmes et riches en végétation. Grâce à ses barbillons, elle fouille les fonds à la recherche de larves, mollusques, crustacés et végétaux.'},
  {id:'ablette',nom:'Ablette',latin:'Alburnus alburnus',image:'illustration poissons holobiotiques/ablette.png',texte:'L’ablette est un petit poisson argenté qui nage souvent en banc près de la surface. Elle se nourrit de plancton et d’insectes et représente une ressource alimentaire importante pour de nombreux prédateurs.'},
  {id:'barbeau',nom:'Barbeau fluviatile',latin:'Barbus barbus',image:'illustration poissons holobiotiques/barbeau-fluviatile.png',texte:'Le barbeau est adapté aux rivières courantes, fraîches et bien oxygénées. Ses quatre barbillons lui permettent de détecter sa nourriture près du fond : larves d’insectes, mollusques et petits invertébrés.'},
  {id:'ide',nom:'Ide mélanote',latin:'Leuciscus idus',image:'illustration poissons holobiotiques/ide-melanote.png',texte:'L’ide mélanote est un poisson élancé qui fréquente les grands cours d’eau, les lacs et les secteurs à courant modéré. Il vit souvent en bancs et présente un régime alimentaire varié.'},
  {id:'chevesne',nom:'Chevesne',latin:'Squalius cephalus',image:'illustration poissons holobiotiques/chevesne.png',texte:'Le chevesne est une espèce très adaptable, présente dans de nombreux cours d’eau. Omnivore, il consomme aussi bien des insectes et des fruits tombés dans l’eau que des végétaux et de petits poissons.'},
  {id:'silure',nom:'Silure glane',latin:'Silurus glanis',image:'illustration poissons holobiotiques/silure-glane.png',texte:'Le silure est le plus grand poisson d’eau douce de France. Il possède six barbillons sensoriels et chasse surtout à proximité du fond, où il repère poissons et autres proies.'}
];
let holobioTimer = null;

/* Tailles réelles moyennes (en cm) : les poissons sont affichés à l'échelle les uns par rapport aux autres.
   cm    = longueur moyenne de l'espèce dans la nature
   cadre = part de la largeur de l'image occupée par le poisson (le reste est du vide transparent)
   asp   = hauteur / largeur de l'image
   y     = hauteur de nage (% de la zone)
   Pour agrandir ou réduire TOUS les poissons d'un coup : variable --u dans css/style.css (.holobio-screen). */
const HOLOBIO_TAILLES = {
  silure:  {cm:180, cadre:.854, asp:.668, y:42},
  brochet: {cm:100, cadre:.936, asp:.371, y:6},
  sandre:  {cm:80,  cadre:.917, asp:.480, y:26},
  carpe:   {cm:80,  cadre:.889, asp:.788, y:68},
  barbeau: {cm:70,  cadre:.950, asp:.511, y:54},
  breme:   {cm:50,  cadre:.954, asp:.833, y:14},
  ide:     {cm:40,  cadre:.938, asp:.531, y:76},
  chevesne:{cm:40,  cadre:.971, asp:.457, y:34},
  perche:  {cm:40,  cadre:.928, asp:.536, y:60},
  gardon:  {cm:20,  cadre:.974, asp:.515, y:20},
  ablette: {cm:15,  cadre:.946, asp:.419, y:48}
};
function initHolobio(){
  const zone=document.getElementById('holobio-swim');
  if(!zone) return;
  zone.innerHTML=HOLOBIO_POISSONS.map((p,i)=>{
    const t=HOLOBIO_TAILLES[p.id]||{cm:50,cadre:.93,asp:.5,y:(i%7)*11+2};
    const duree=(26+t.cm*.12+(i%3)*2).toFixed(0);          // les grands poissons nagent un peu plus lentement
    return `<img class="holobio-fish" data-id="${p.id}" src="${p.image}" alt="${p.nom}" loading="eager" style="--cm:${t.cm};--cadre:${t.cadre};--asp:${t.asp};--y:${t.y}%;--duration:${duree}s;--delay:-${i*3}s;--bob:${5+(i%4)*1.3}s;--bd:-${(i*1.7).toFixed(1)}s" onclick="selectionnerHolobio('${p.id}')">`;
  }).join('');
}
function ouvrirHolobio(){
  const e=document.getElementById('holobio-screen'); if(!e) return;
  e.classList.add('ouverte'); e.setAttribute('aria-hidden','false');
  initHolobio();
  eauDemarrer();
}
function fermerHolobio(){
  const e=document.getElementById('holobio-screen'); if(!e) return;
  clearTimeout(holobioTimer); eauArreter(); e.classList.remove('ouverte','en-pause');
  e.setAttribute('aria-hidden','true');
  const info=document.getElementById('holobio-info'); if(info) info.classList.remove('visible');
}
function selectionnerHolobio(id){
  const p=HOLOBIO_POISSONS.find(x=>x.id===id); if(!p) return;
  const e=document.getElementById('holobio-screen');
  const info=document.getElementById('holobio-info');
  clearTimeout(holobioTimer);
  eauRafale(id);
  e.classList.add('en-pause');
  document.querySelectorAll('.holobio-fish').forEach(img=>img.classList.toggle('selectionne',img.dataset.id===id));
  info.innerHTML=`<h2>${p.nom}</h2><div class="latin">${p.latin}</div><p>${p.texte}</p><small>RETOUR À LA NAGE DANS QUELQUES INSTANTS</small>`;
  info.classList.add('visible');
  holobioTimer=setTimeout(()=>{
    info.classList.remove('visible'); e.classList.remove('en-pause');
    document.querySelectorAll('.holobio-fish').forEach(img=>img.classList.remove('selectionne'));
  },7000);
}
if(document.getElementById('holobio-screen')) initHolobio();


/* ============================================================
   AMBIANCE AQUATIQUE : plantes, sable, bulles
   Tout est généré ici en SVG / CSS (aucune image, aucune librairie).
   Pour ajuster : nombre de plantes -> EAU_PLANTES_ARRIERE / EAU_PLANTES_AVANT,
   quantité de bulles -> eauConstruireBulles(), tailles en vh / vmin.
   ============================================================ */
function eauAlea(graine){            // petit générateur pseudo-aléatoire : rendu identique à chaque ouverture
  return function(){
    graine |= 0; graine = graine + 0x6D2B79F5 | 0;
    let t = Math.imul(graine ^ graine >>> 15, 1 | graine);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
let eauUid = 0;

/* Chaque « touffe » est une liste d'éléments SVG (feuilles, tiges). Elle est ensuite découpée en
   petits calques (eauPlante) qui ondulent séparément : fluide, car animés par la carte graphique. */

/* Vallisnérie / rubans : longues feuilles souples */
function eauTouffeRubans(r, couleurs, n){
  const W = 120, H = 300, items = [];
  for(let i = 0; i < n; i++){
    const x = 14 + r() * 92, h = 120 + r() * 175, w = 2 + r() * 2.4, l = (r() - .5) * 56;
    items.push(`<path d="M${x-w},${H} C${x-w+l*.15},${H-h*.35} ${x+l*.85-w*.4},${H-h*.68} ${x+l},${H-h} C${x+l*.85+w*.4},${H-h*.68} ${x+w+l*.15},${H-h*.35} ${x+w},${H}Z" fill="url(#@G@)"/>`);
  }
  return {W, H, items, grad:couleurs, pas:3, amp:4, dur:6.5};
}

/* Roseaux et massettes : tiges fines et droites */
function eauTouffeRoseaux(r, couleurs, n){
  const W = 100, H = 400, items = [];
  for(let i = 0; i < n; i++){
    const x = 15 + r() * 70, h = 240 + r() * 150, w = 1.5 + r() * 1.3, l = (r() - .5) * 26;
    let s = `<path d="M${x-w},${H} C${x-w},${H-h*.4} ${x+l*.8-w*.5},${H-h*.7} ${x+l},${H-h} C${x+l*.8+w*.5},${H-h*.7} ${x+w},${H-h*.4} ${x+w},${H}Z" fill="url(#@G@)"/>`;
    if(r() > .55){                      // massette : épi brun
      const hx = x + l * .93, hy = H - h * .93;
      s += `<rect x="${hx-3.2}" y="${hy}" width="6.4" height="${30 + r()*14}" rx="3.2" fill="#5b3a26"/>`;
    }
    items.push(s);
  }
  return {W, H, items, grad:couleurs, pas:2, amp:2.2, dur:8};
}

/* Élodée / cératophylle : tiges à petites feuilles en verticilles */
function eauTouffeElodee(r, couleur, n){
  const W = 120, H = 240, items = [];
  for(let i = 0; i < n; i++){
    const x0 = 22 + r() * 76, h = 110 + r() * 100, pas = 9, N = Math.floor(h / pas);
    const ph = r() * 6, lean = (r() - .5) * 30;
    let tige = '', feuilles = '';
    for(let k = 0; k <= N; k++){
      const px = x0 + Math.sin(k * .38 + ph) * 6 + lean * k / N, py = H - k * pas;
      tige += (k ? 'L' : 'M') + px.toFixed(1) + ',' + py.toFixed(1);
      if(k > 0){
        const L = (6 + r() * 6) * (1 - k / N * .45);
        feuilles += `M${px.toFixed(1)},${py.toFixed(1)}L${(px-L).toFixed(1)},${(py-L*.55).toFixed(1)}M${px.toFixed(1)},${py.toFixed(1)}L${(px+L).toFixed(1)},${(py-L*.55).toFixed(1)}`;
      }
    }
    items.push(`<path d="${tige}" fill="none" stroke="${couleur}" stroke-width="1.6" stroke-linecap="round"/><path d="${feuilles}" fill="none" stroke="${couleur}" stroke-width="2.3" stroke-linecap="round"/>`);
  }
  return {W, H, items, grad:null, pas:2, amp:5, dur:5.5};
}

function eauPlante(t, xPct, hauteurVh, r){
  const w = hauteurVh * t.W / t.H;
  let out = '';
  for(let i = 0; i < t.items.length; i += t.pas){
    const id = 'eg' + (++eauUid);
    const corps = t.items.slice(i, i + t.pas).join('').split('@G@').join(id);
    const defs = t.grad ? `<defs><linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${t.grad[0]}"/><stop offset="1" stop-color="${t.grad[1]}"/></linearGradient></defs>` : '';
    out += `<svg class="eau-plante" viewBox="0 0 ${t.W} ${t.H}" style="left:${xPct}%;margin-left:-${(w/2).toFixed(2)}vh;height:${hauteurVh}vh;width:${w.toFixed(2)}vh;--a:${(t.amp * (.6 + r() * .8)).toFixed(1)}deg;--t:${(t.dur * (.8 + r() * .5)).toFixed(1)}s;--dl:-${(r() * 8).toFixed(1)}s" aria-hidden="true">${defs}${corps}</svg>`;
  }
  return out;
}

/* x en %, hauteur en vh, type : r = rubans, o = roseaux, e = élodée */
const EAU_PLANTES_ARRIERE = [
  ['r', 4, 36], ['e', 11, 28], ['o', 19, 40], ['r', 27, 28], ['e', 36, 22], ['r', 45, 32],
  ['o', 55, 34], ['e', 63, 26], ['r', 72, 38], ['e', 80, 28], ['o', 89, 42], ['r', 96, 30]
];
const EAU_PLANTES_AVANT = [
  ['r', 2, 22], ['e', 15, 16], ['o', 32, 20], ['e', 60, 14], ['r', 84, 20], ['o', 98, 24]
];
const EAU_COULEURS = {
  arriere:{ r:['#0f4a3a','#58b08a'], o:['#1b4a33','#7fa35a'], e:'#4ea58a' },
  avant:  { r:['#08301f','#2f8a58'], o:['#10331f','#5c8a3c'], e:'#2f7d55' }
};

function eauConstruirePlantes(){
  const cibleAr = document.getElementById('eau-plantes-arriere');
  const cibleAv = document.getElementById('eau-plantes-avant');
  if(!cibleAr || !cibleAv) return;
  const r = eauAlea(42);
  const fabriquer = (liste, pal) => liste.map(([type, x, h]) => {
    const t = type === 'r' ? eauTouffeRubans(r, pal.r, 8 + Math.floor(r() * 4))
            : type === 'o' ? eauTouffeRoseaux(r, pal.o, 4 + Math.floor(r() * 3))
            :                eauTouffeElodee(r, pal.e, 3 + Math.floor(r() * 3));
    return eauPlante(t, x, h, r);
  }).join('');
  cibleAr.innerHTML = fabriquer(EAU_PLANTES_ARRIERE, EAU_COULEURS.arriere);
  cibleAv.innerHTML = fabriquer(EAU_PLANTES_AVANT, EAU_COULEURS.avant);
}

/* Sable + galets */
function eauConstruireSol(){
  const sol = document.getElementById('eau-sol');
  if(!sol) return;
  const r = eauAlea(9);
  let galets = '';
  const teintes = ['#6e6a58','#8a7f62','#4d5a55','#9a8d6c','#5d5f52'];
  for(let i = 0; i < 34; i++){
    const cx = r() * 1000, cy = 52 + r() * 40, rx = 4 + r() * 9, ry = rx * (.5 + r() * .25);
    galets += `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${teintes[Math.floor(r()*teintes.length)]}"/><ellipse cx="${(cx-rx*.25).toFixed(1)}" cy="${(cy-ry*.35).toFixed(1)}" rx="${(rx*.45).toFixed(1)}" ry="${(ry*.3).toFixed(1)}" fill="rgba(255,255,255,.13)"/>`;
  }
  sol.innerHTML = `<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="eau-sable" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6d6548"/><stop offset=".45" stop-color="#3f3b2a"/><stop offset="1" stop-color="#1d1c14"/></linearGradient></defs><path d="M0,40 C120,22 230,50 360,36 S620,20 760,40 S920,26 1000,36 V100 H0Z" fill="url(#eau-sable)"/>${galets}</svg>`;
}

/* Bulles : ambiantes (grosses devant, petites derrière), 3 « sources » depuis le fond, et poussières en suspension */
function eauConstruireBulles(){
  const ar = document.getElementById('eau-bulles-arriere');
  const av = document.getElementById('eau-bulles-avant');
  if(!ar || !av) return;
  const r = eauAlea(7);
  let hAr = '', hAv = '';
  const bulle = (x, s, dur, dl, wt, wa) => `<span class="eau-bulle" style="left:${x.toFixed(1)}%;--s:${s.toFixed(2)}vmin;--dur:${dur.toFixed(1)}s;--dl:${dl.toFixed(1)}s;--wt:${wt.toFixed(1)}s;--wa:${wa.toFixed(0)}px"><i></i></span>`;
  for(let i = 0; i < 18; i++){                       // bulles ambiantes
    const s = .35 + r() * r() * 2.3, dur = 10 + r() * 12;
    const b = bulle(r() * 100, s, dur, -r() * dur, 2 + r() * 2.5, 8 + r() * 26);
    if(s > 1.3) hAv += b; else hAr += b;
  }
  [12, 55, 86].forEach((x, j) => {                    // trois filets de bulles montant du fond
    for(let k = 0; k < 5; k++){
      const dur = 7 + r() * 2;
      hAr += bulle(x + (r() - .5) * 2.5, .45 + r() * .65, dur, -(k * dur / 5 + j * .9), 1.4 + r(), 5 + r() * 9);
    }
  });
  let poussieres = '';
  for(let i = 0; i < 16; i++){
    const dur = 30 + r() * 40;
    poussieres += `<span class="eau-poussiere" style="left:${(r()*100).toFixed(1)}%;top:${(10 + r()*85).toFixed(1)}%;--s:${(1.5 + r()*2.5).toFixed(1)}px;--dur:${dur.toFixed(0)}s;--dl:-${(r()*dur).toFixed(0)}s;--dx:${((r()-.5)*10).toFixed(1)}vw"></span>`;
  }
  ar.innerHTML = poussieres + hAr;
  av.innerHTML = hAv;
}

/* Bulles émises par les poissons (petites, remontent puis disparaissent) */
let eauTimer = null;
function eauBulleDe(rect, i){
  const av = document.getElementById('eau-bulles-avant'); if(!av) return;
  const b = document.createElement('span');
  b.className = 'eau-bulle eau-bulle-poisson';
  b.style.cssText = `left:${(rect.left + rect.width * .05 + Math.random() * 10).toFixed(0)}px;top:${(rect.top + rect.height * .42).toFixed(0)}px;--s:${(.45 + Math.random() * .85).toFixed(2)}vmin;--dur:${(3.5 + Math.random() * 2.5).toFixed(1)}s;--dl:${(i * .22).toFixed(2)}s;--wt:${(1.2 + Math.random()).toFixed(1)}s;--wa:${(4 + Math.random() * 8).toFixed(0)}px;--rise:-${(16 + Math.random() * 22).toFixed(0)}vh`;
  b.innerHTML = '<i></i>';
  b.addEventListener('animationend', ev => { if(ev.target === b) b.remove(); });
  av.appendChild(b);
}
function eauBullesPoissons(){
  const e = document.getElementById('holobio-screen');
  if(!e || !e.classList.contains('ouverte') || e.classList.contains('en-pause')) return;
  const visibles = [...document.querySelectorAll('.holobio-fish')].filter(f => {
    const q = f.getBoundingClientRect();
    return q.right > 60 && q.left < window.innerWidth - 60;
  });
  if(!visibles.length) return;
  const f = visibles[Math.floor(Math.random() * visibles.length)];
  const q = f.getBoundingClientRect();
  const n = 1 + Math.floor(Math.random() * 3);
  for(let i = 0; i < n; i++) eauBulleDe(q, i);
}
function eauRafale(id){                                // quand on touche un poisson : petite gerbe de bulles
  const f = document.querySelector(`.holobio-fish[data-id="${id}"]`); if(!f) return;
  const q = f.getBoundingClientRect();
  for(let i = 0; i < 9; i++) eauBulleDe({left:q.left + Math.random() * q.width * .6, top:q.top + Math.random() * q.height * .3, width:q.width * .1, height:q.height}, i * .35);
}
/* Qualité adaptative : on mesure la fluidité à l'ouverture ; si elle est insuffisante, on passe en mode « léger ».
   Forçage possible dans l'URL : poissons.html?eau=leger  ou  poissons.html?eau=complet */
let eauMode = new URLSearchParams(location.search).get('eau');   // 'leger' | 'complet' | null = automatique
let eauMesureId = 0;
function eauAppliquerMode(){
  const e = document.getElementById('holobio-screen');
  if(e) e.classList.toggle('eau-leger', eauMode === 'leger');
}
function eauMesurerFluidite(){
  if(eauMode) return;                                   // mode déjà fixé (forcé ou mesuré)
  const id = ++eauMesureId;
  setTimeout(() => {
    if(id !== eauMesureId || document.hidden) return;
    let n = 0; const t0 = performance.now();
    (function boucle(){
      if(id !== eauMesureId) return;
      n++;
      const dt = performance.now() - t0;
      if(dt < 2500) return requestAnimationFrame(boucle);
      if(document.hidden) return;
      if(n / (dt / 1000) < 26){ eauMode = 'leger'; eauAppliquerMode(); }
      else eauMode = 'complet';
    })();
  }, 2500);                                             // on laisse d'abord se charger les illustrations
}
function eauDemarrer(){
  eauAppliquerMode();
  clearInterval(eauTimer);
  eauTimer = setInterval(eauBullesPoissons, 1600);
  eauMesurerFluidite();
}
function eauArreter(){
  eauMesureId++;
  clearInterval(eauTimer); eauTimer = null;
  const av = document.getElementById('eau-bulles-avant');
  if(av) av.querySelectorAll('.eau-bulle-poisson').forEach(b => b.remove());
}

if(document.getElementById('holobio-screen')){
  eauConstruirePlantes();
  eauConstruireSol();
  eauConstruireBulles();
}

/* ============================================================
   LECTEUR EXTERNE : les liens vers un autre site s'ouvrent dans une fenêtre
   de consultation (sans barre d'adresse, sans nouvel onglet) avec un bouton « Fermer ».
   ============================================================ */
(function(){
  let lecteur = null;
  function fermer(){
    if(!lecteur) return;
    const cadre = lecteur.querySelector('iframe'); if(cadre) cadre.src = 'about:blank';   // coupe vidéos et sons
    lecteur.remove(); lecteur = null; document.removeEventListener('keydown', surTouche);
  }
  function surTouche(e){ if(e.key === 'Escape') fermer(); }
  function ouvrir(url){
    fermer();
    let hote = url; try{ hote = new URL(url).hostname.replace(/^www\./, ''); }catch(_){}
    lecteur = document.createElement('div');
    lecteur.className = 'lecteur-externe';
    lecteur.setAttribute('role', 'dialog'); lecteur.setAttribute('aria-modal', 'true'); lecteur.setAttribute('aria-label', 'Consultation de ' + hote);
    lecteur.innerHTML =
      '<div class="lecteur-barre"><span class="lecteur-titre">Consultation · <b></b></span>' +
      '<button type="button" class="lecteur-fermer tap">✕ Fermer</button></div>' +
      '<div class="lecteur-corps"><p class="lecteur-chargement">Chargement de la page…</p>' +
      '<iframe title="Page externe" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-forms"></iframe></div>';
    lecteur.querySelector('.lecteur-titre b').textContent = hote;
    const cadre = lecteur.querySelector('iframe');
    cadre.addEventListener('load', () => { const c = lecteur && lecteur.querySelector('.lecteur-chargement'); if(c) c.remove(); });
    lecteur.querySelector('.lecteur-fermer').addEventListener('click', fermer);
    document.body.appendChild(lecteur);
    cadre.src = url;
    lecteur.querySelector('.lecteur-fermer').focus();
    document.addEventListener('keydown', surTouche);
  }
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]'); if(!a) return;
    let u; try{ u = new URL(a.href, location.href); }catch(_){ return; }
    if(!/^https?:$/.test(u.protocol)) return;                       // liens internes (fichiers du projet) : inchangés
    if(location.protocol !== 'file:' && u.origin === location.origin) return;
    e.preventDefault(); ouvrir(u.href);
  }, true);
  window.fermerLecteurExterne = fermer;
})();
