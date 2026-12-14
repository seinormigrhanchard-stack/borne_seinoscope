/* Pages « suivis scientifiques » : carrousel de photos + bouton « Parole d'expert » (vidéo à déposer dans videos/paroles-d-experts/) */
(function(){
  /* ---------- carrousel ---------- */
  document.querySelectorAll('.sg').forEach(sg => {
    let photos = []; try{ photos = JSON.parse(sg.dataset.photos || '[]'); }catch(_){}
    if(!photos.length) return;
    const img = sg.querySelector('.sg-img'), fond = sg.querySelector('.sg-fond'), compteur = sg.querySelector('.sg-compteur');
    const vignettes = [...sg.querySelectorAll('.sg-vignette')], main = sg.querySelector('.sg-main');
    let i = 0;
    function aller(n){
      i = (n + photos.length) % photos.length;
      img.classList.remove('visible');
      const src = photos[i];
      const tmp = new Image(); tmp.onload = () => { img.src = src; fond.style.backgroundImage = 'url(' + src + ')'; img.alt = (sg.dataset.alt || 'Photo') + ' (' + (i + 1) + '/' + photos.length + ')'; img.classList.add('visible'); };
      tmp.src = src;
      compteur.textContent = (i + 1) + ' / ' + photos.length;
      vignettes.forEach((v, k) => v.classList.toggle('actif', k === i));
    }
    sg.querySelector('.sg-fleche.prev').addEventListener('click', () => aller(i - 1));
    sg.querySelector('.sg-fleche.next').addEventListener('click', () => aller(i + 1));
    vignettes.forEach(v => v.addEventListener('click', () => aller(+v.dataset.i)));
    let dep = null;                                   // glissement du doigt
    main.addEventListener('pointerdown', e => { if(e.target.closest('.sg-fleche')) return; dep = e.clientX; });
    main.addEventListener('pointerup', e => { if(dep === null) return; const dx = e.clientX - dep; dep = null; if(Math.abs(dx) > 50) aller(dx < 0 ? i + 1 : i - 1); });
    aller(0);
  });

  /* ---------- « Parole d'expert » : lecteur vidéo plein écran ---------- */
  let lecteur = null;
  function fermer(){
    if(!lecteur) return;
    const v = lecteur.querySelector('video'); if(v){ v.pause(); v.removeAttribute('src'); v.load(); }
    lecteur.remove(); lecteur = null; document.removeEventListener('keydown', touche);
  }
  function touche(e){ if(e.key === 'Escape') fermer(); }
  function ouvrir(src, titre){
    fermer();
    lecteur = document.createElement('div');
    lecteur.className = 'lecteur-externe';
    lecteur.setAttribute('role', 'dialog'); lecteur.setAttribute('aria-modal', 'true'); lecteur.setAttribute('aria-label', 'Parole d’expert');
    lecteur.innerHTML = '<div class="lecteur-barre"><span class="lecteur-titre">🎙️ Parole d’expert · <b></b></span><button type="button" class="lecteur-fermer tap">✕ Fermer</button></div>' +
      '<div class="lecteur-corps lecteur-video"><video controls autoplay playsinline></video><p class="expert-absent" hidden>Cette vidéo sera bientôt disponible.</p></div>';
    lecteur.querySelector('.lecteur-titre b').textContent = titre || '';
    const v = lecteur.querySelector('video'), absent = lecteur.querySelector('.expert-absent');
    v.addEventListener('error', () => { v.hidden = true; absent.hidden = false; });
    lecteur.querySelector('.lecteur-fermer').addEventListener('click', fermer);
    document.body.appendChild(lecteur);
    v.src = src;
    const p = v.play(); if(p && p.catch) p.catch(() => {});
    lecteur.querySelector('.lecteur-fermer').focus();
    document.addEventListener('keydown', touche);
  }
  document.querySelectorAll('.btn-expert').forEach(b => b.addEventListener('click', () => ouvrir(b.dataset.video, b.dataset.titre)));
})();
