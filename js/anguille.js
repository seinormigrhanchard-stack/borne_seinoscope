/* Jeu 3 : l'anguille gourmande (type « serpent »).
   L'anguille attrape des proies (vers) et grandit. Les bords sont « ouverts » : elle ressort de l'autre côté.
   Le jeu s'arrête si elle se mord la queue. Commandes : 4 flèches en bas, clavier ou glissement sur le jeu. */
(function(){
  const canvas = document.getElementById('ang-canvas');
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  const NC = 18, NL = 12, T = canvas.width / NC;          // 18 × 12 cases
  const msg = document.getElementById('ang-message'), score = document.getElementById('ang-score');
  let corps, dir, file, proie, mange, record = 0, etat = 'attente', timer = null, vitesse;

  function nouvellePartie(){
    clearInterval(timer);
    corps = [{x:7, y:6}, {x:6, y:6}, {x:5, y:6}, {x:4, y:6}, {x:3, y:6}];          // tête en premier
    dir = {x:1, y:0}; file = []; mange = 0; vitesse = 190; etat = 'attente';
    placerProie(); majScore();
    msg.innerHTML = '<b>Prêt ?</b><span>Touchez une flèche pour faire nager l’anguille</span>'; msg.classList.add('visible');
  }
  function placerProie(){
    let p;
    do { p = {x:Math.floor(Math.random()*NC), y:Math.floor(Math.random()*NL)}; }
    while(corps.some(c => c.x === p.x && c.y === p.y));
    proie = p;
  }
  function majScore(){ score.textContent = 'Proies attrapées : ' + mange + '  ·  Record : ' + record; }
  function demarrer(){ etat = 'jeu'; msg.classList.remove('visible'); clearInterval(timer); timer = setInterval(pas, vitesse); }

  function tourner(dx, dy){
    if(etat === 'fin') return;
    const ref = file.length ? file[file.length-1] : dir;
    if(dx === -ref.x && dy === -ref.y) return;              // pas de demi-tour
    if(dx === ref.x && dy === ref.y && etat === 'jeu') return;
    if(file.length < 2) file.push({x:dx, y:dy});
    if(etat === 'attente') demarrer();
  }
  function pas(){
    if(!document.getElementById('jeu-anguille').classList.contains('actif')) return;   // en pause hors de l'onglet
    if(file.length) dir = file.shift();
    const t = corps[0];
    const n = {x:(t.x + dir.x + NC) % NC, y:(t.y + dir.y + NL) % NL};
    const grandit = (n.x === proie.x && n.y === proie.y);
    const reste = grandit ? corps : corps.slice(0, -1);
    if(reste.some(c => c.x === n.x && c.y === n.y)){ fin(); return; }
    corps.unshift(n);
    if(grandit){
      mange++; record = Math.max(record, mange); placerProie(); majScore();
      vitesse = Math.max(105, 190 - mange * 5); clearInterval(timer); timer = setInterval(pas, vitesse);
    } else corps.pop();
  }
  function fin(){
    etat = 'fin'; clearInterval(timer);
    msg.innerHTML = '<b>Aïe ! L’anguille s’est mordu la queue</b><span>' + mange + ' proie' + (mange > 1 ? 's' : '') + ' attrapée' + (mange > 1 ? 's' : '') + ' — touchez « Rejouer »</span>';
    msg.classList.add('visible'); majScore();
  }

  /* ---------- dessin ---------- */
  const px = c => ({x:(c.x + .5) * T, y:(c.y + .5) * T});
  function dessiner(now){
    requestAnimationFrame(dessiner);
    const W = canvas.width, H = canvas.height;
    const f = ctx.createLinearGradient(0, 0, 0, H); f.addColorStop(0, '#16596E'); f.addColorStop(1, '#0B2E3C');
    ctx.fillStyle = f; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(127,180,194,.10)'; ctx.lineWidth = 2;
    for(let i = 0; i < 6; i++){                                   // petites vagues de fond
      ctx.beginPath();
      for(let x = 0; x <= W; x += 12){ const y = 50 + i*80 + Math.sin(x/60 + now/1400 + i) * 7; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    }
    // proie : un ver qui frétille
    const p = px(proie), w = Math.sin(now / 160);
    ctx.save(); ctx.translate(p.x, p.y); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#F08FA0'; ctx.lineWidth = 9; ctx.beginPath();
    for(let i = -12; i <= 12; i += 2){ const y = Math.sin(i / 3.2 + now / 150) * 6 + w; i === -12 ? ctx.moveTo(i, y) : ctx.lineTo(i, y); }
    ctx.stroke();
    ctx.strokeStyle = '#FFC9D2'; ctx.lineWidth = 3; ctx.stroke();
    ctx.restore();
    // anguille : corps effilé vers la queue
    const n = corps.length;
    for(const passe of [0, 1]){                                    // d'abord le corps, puis la ligne claire du ventre
      for(let i = n - 1; i > 0; i--){
        const a = px(corps[i]), b = px(corps[i-1]);
        const larg = 12 + 16 * (1 - i / n);
        if(Math.hypot(a.x - b.x, a.y - b.y) > T * 1.5){                 // passage d'un bord à l'autre
          if(passe === 0){ ctx.fillStyle = '#6D7326'; ctx.beginPath(); ctx.arc(a.x, a.y, larg / 2, 0, 7); ctx.fill(); }
          continue;
        }
        ctx.lineCap = 'round';
        ctx.strokeStyle = passe === 0 ? '#6D7326' : '#C9C77A'; ctx.lineWidth = passe === 0 ? larg : larg * .38;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    const h = px(corps[0]);
    ctx.fillStyle = '#7C832C'; ctx.beginPath(); ctx.arc(h.x, h.y, 17, 0, 7); ctx.fill();
    const ex = dir.x * 6, ey = dir.y * 6, px_ = -dir.y * 8, py_ = dir.x * 8;
    [[1],[-1]].forEach(([s]) => {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(h.x + ex + px_*s, h.y + ey + py_*s, 5.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#0B1F3A'; ctx.beginPath(); ctx.arc(h.x + ex*1.4 + px_*s, h.y + ey*1.4 + py_*s, 2.6, 0, 7); ctx.fill();
    });
  }
  function pointCorps(a, i, n){
    const larg = 12 + 16 * (1 - i / n);
    ctx.fillStyle = '#6D7326'; ctx.beginPath(); ctx.arc(a.x, a.y, larg / 2, 0, 7); ctx.fill();
  }

  /* ---------- commandes ---------- */
  window.anguilleDir = (dx, dy) => tourner(dx, dy);
  window.anguilleRejouer = nouvellePartie;
  window.anguilleVoir = () => { if(etat === 'jeu') return; };
  document.addEventListener('keydown', e => {
    if(!document.getElementById('jeu-anguille').classList.contains('actif')) return;
    const m = {ArrowUp:[0,-1], ArrowDown:[0,1], ArrowLeft:[-1,0], ArrowRight:[1,0]}[e.key];
    if(m){ e.preventDefault(); tourner(m[0], m[1]); }
  });
  let dep = null;
  canvas.addEventListener('pointerdown', e => { dep = {x:e.clientX, y:e.clientY}; });
  canvas.addEventListener('pointerup', e => {
    if(!dep) return; const dx = e.clientX - dep.x, dy = e.clientY - dep.y; dep = null;
    if(Math.max(Math.abs(dx), Math.abs(dy)) < 30) return;
    Math.abs(dx) > Math.abs(dy) ? tourner(dx > 0 ? 1 : -1, 0) : tourner(0, dy > 0 ? 1 : -1);
  });
  nouvellePartie(); requestAnimationFrame(dessiner);
})();
