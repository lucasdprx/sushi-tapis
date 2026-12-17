// Écrans autour du jeu : titre, carte des restaurants, boutique, fin de niveau, sauvegarde, pièces, musique.
// Choix faits sur maquettes (maquettes/ecrans-jeu) : carte M2, pièces P1, fin F2, boutique B1, restaurants R2.
// maquettes/ux-refonte v1 : fiche du niveau B1, fin gagnée G1, seconde chance H1, pause I2, essai de déco J1, combo L1, tutoriel M2.
// Partage les variables globales de index.html (state, newLevel, ctx, W, H, drawSprite, IMG…).

// ---------- sauvegarde (navigateur) ----------
const SAVE_KEY = 'sushi-tapis-v1';
const SAVE = Object.assign({
  level: 1,            // plus haut niveau débloqué
  stars: {},           // meilleures étoiles par niveau
  coins: 0,
  inv: [0, 0, 0, 0],   // bonus achetés : annuler, mélanger, renvoyer, tapis +4
  owned: {},           // déco achetée
  deco: {},            // déco utilisée
  seen: false,         // écran titre déjà vu
  sound: true,
  music: true,         // musique (le son coupe tout)
  tuto: false,         // tutoriel du niveau 1 déjà fait
  got: {},             // objectifs d'étoile déjà réussis par niveau
  daily: {day: 0, last: ''},   // cadeau du jour : jours déjà pris dans la série, date du dernier pris
}, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'));
SAVE.inv = [0,1,2,3].map(i => SAVE.inv[i] || 0);
function saveGame(){ localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); }

// ---------- restaurants (R2 : tour du monde) ----------
const RESTOS = [
  {name: 'Sushi'},
  {name: 'Pizzeria'},
  {name: 'Pâtisserie'},
  {name: 'Tacos'},
  {name: 'Burger'},
  {name: 'Chinois'},
  {name: 'Indien'},
  {name: 'Kebab'},
  {name: 'Fruits de mer'},
  {name: 'Coréen'},
  {name: 'Glacier'},
  {name: 'Tapas'},
  {name: 'Thaï'},
  {name: 'Bar à fruits'},
  {name: 'Crêperie'},
  {name: 'Vietnamien'},
  {name: 'Brésilien'},
  {name: 'Marocain'},
  {name: 'Allemand'},
  {name: 'Confiserie'},
  {name: 'Café'},
  {name: 'Barbecue'},
  {name: 'Antillais'},
  {name: 'Ramen'},
  {name: 'Hawaïen'},
  {name: 'Russe'},
  {name: 'Péruvien'},
  {name: 'Brunch'},
  {name: 'Fête foraine'},
];
const PER_RESTO = 10;
let RESTO = 0;
const restoOf = n => Math.min(RESTOS.length-1, Math.floor((n-1) / PER_RESTO));
for (let k=1;k<RESTOS.length;k++){
  for (let t=0;t<TYPES.length;t++) loadImg(`r${k}f${t}`, `assets/r${k}/food${t}.png`);
  loadImg(`r${k}bg`, `assets/r${k}/bg.png`);
}
// aliment du restaurant en cours (les sushis tant que ses images ne sont pas là)
function foodKey(t){ const k = `r${RESTO}f${t}`; return RESTO && IMG[k] ? k : 'sushi'+t; }

// ---------- déco ----------
const DECO = [
  {id:'bg',     name:'Lanternes dorées', price:400, img:'bg_gold'},
  {id:'chef',   name:'Tenue du chef',    price:250, img:'chef_red'},
  {id:'belt',   name:'Tapis bois',       price:600, img:'belt_wood'},
  {id:'column', name:'Colonnes laquées', price:300, img:'column_red'},
];
DECO.forEach(d => loadImg(d.img, `assets/${d.img}.png`));
const BASE = {bg:'bg', chef:'chef', belt:'belt', column:'column'};
function decoKey(id){
  const d = DECO.find(d => d.id === id);
  if (d && SAVE.deco[id] && IMG[d.img]) return d.img;
  if (id === 'bg' && RESTO && IMG[`r${RESTO}bg`]) return `r${RESTO}bg`;
  return BASE[id];
}

// ---------- boutique : bonus ----------
const SHOP_BONUS = [
  {name:'Annuler ×3',     price:60,  inv:0, n:3, icon:'undo'},
  {name:'Mélanger ×3',    price:90,  inv:1, n:3, icon:'shuffle'},
  {name:'Renvoyer ×3',    price:120, inv:2, n:3, icon:'return'},
  {name:'Tapis +4 places', price:200, inv:3, n:1, icon:'belt'},
];

// ---------- état des écrans ----------
// T1 : l'écran titre à chaque ouverture
const MENU = {scene: 'title', t: 0, scroll: 0, open: 0, tab: 'bonus', end: null, shake: 0, drag: null, vel: 0};
MENU.open = restoOf(SAVE.level);

function startLevel(n){
  level = n; RESTO = restoOf(n);
  MENU.combo = null;
  MENU.tuto = n === 1 && !SAVE.tuto ? {step: 1, t: 0, start: performance.now()} : null;
  newLevel(n);
  if (SAVE.inv[3] > 0){ SAVE.inv[3]--; saveGame(); CAPACITY += 4; SPACING = PERIM / CAPACITY; state.bigBelt = true; }
  layersDirty = true;
  MENU.scene = 'game';
  music.start();
}

// ---------- pièces (P1 : une par client servi) ----------
const HUD_COIN = {x: 362, y: 22};
function pushCoin(q){
  state.fx.push({kind:'coin', x:q.x, y:q.y-20, sx:q.x, sy:q.y-20, vx:0, vy:0, k:0, life:1, max:1, r:0, col:'rgba(0,0,0,0)'});
}
// combo (maquettes ux-refonte v1 : L1) : 3 clients servis de suite, chacun moins de 3 s après le précédent
const COMBO_GAP = 3000;
function onServed(q){
  const S = state, now = performance.now();
  pushCoin(q);
  S.combo = S.lastServe && now - S.lastServe < COMBO_GAP ? (S.combo||1) + 1 : 1; S.lastServe = now;
  if (S.combo >= 3){ pushCoin({x: q.x + 16, y: q.y}); MENU.combo = {n: S.combo, t: 0}; burst(W/2, 250, 'star', 12); }
}
// les pièces volent vers le compteur, puis comptent
const _updateFx = updateFx;
updateFx = function(dt){
  state.fx.forEach(f => {
    if (f.kind !== 'coin') return;
    f.k += dt*1.6; f.life = 1; f.vx = 0; f.vy = 0;
    const e = f.k*f.k;
    f.x = f.sx + (HUD_COIN.x - f.sx)*e; f.y = f.sy + (HUD_COIN.y - f.sy)*e - Math.sin(Math.PI*f.k)*60;
    if (f.k >= 1){ f.life = 0; state.coins++; SAVE.coins++; MENU.coinPulse = 1; }
  });
  _updateFx(dt);
  MENU.coinPulse = Math.max(0, (MENU.coinPulse||0) - dt*4);
  if (MENU.combo){ MENU.combo.t += dt; if (MENU.combo.t > 1.4) MENU.combo = null; }
};
const _drawFx = drawFx;
drawFx = function(){
  _drawFx();
  state.fx.forEach(f => { if (f.kind === 'coin') drawCoin(f.x, f.y, 9); });
  const C = MENU.combo;
  if (C && MENU.scene === 'game'){
    const s = easeBack(Math.min(1, C.t/0.25));
    ctx.save(); ctx.globalAlpha = C.t > 1.1 ? Math.max(0, 1 - (C.t-1.1)/0.3) : 1;
    ctx.translate(W/2, 250); ctx.scale(s, s); ctx.textAlign = 'center'; drawTitleText(`Combo ×${C.n}`, 0, 0, 40);
    ctx.restore();
  }
};
function drawCoin(x, y, r){
  const g = ctx.createRadialGradient(x-r*0.3, y-r*0.3, 1, x, y, r);
  g.addColorStop(0, '#fff3a0'); g.addColorStop(0.6, '#f2b81c'); g.addColorStop(1, '#b07a10');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = Math.max(1.5, r*0.2); ctx.stroke();
}
function drawCoinsBox(x, y, n, pulse){
  const s = 1 + (pulse||0)*0.15;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = 'rgba(58,36,22,0.88)'; roundRect(-34, -14, 70, 28, 9); ctx.fill();
  drawCoin(-18, 0, 9);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'left';
  ctx.fillText(n, -5, 5); ctx.textAlign = 'center';
  ctx.restore();
}
function drawCoinsHud(S){ drawCoinsBox(358, 22, SAVE.coins, MENU.coinPulse); }

// ---------- étoiles (S4 : une étoile par objectif) ----------
const STAR_TIME = 300;   // secondes
function starsOf(S){
  const time = (performance.now() - S.t0) / 1000;
  return [true, !S.bonusUsed, time < STAR_TIME];
}

// ---------- fin de niveau ----------
function levelOver(){
  const S = state;
  if (S.ended) return;
  S.ended = performance.now();
  setTimeout(() => {
    const win = S.over === 'win', got = win ? starsOf(S) : [false,false,false];
    const n = got.filter(Boolean).length, bonus = n * 10;
    const prevLevel = SAVE.level;
    if (win){
      SAVE.got[level] = (SAVE.got[level] || [false,false,false]).map((g, k) => g || got[k]);
      SAVE.coins += bonus;
      SAVE.stars[level] = Math.max(SAVE.stars[level]||0, n);
      SAVE.level = Math.max(SAVE.level, level + 1);
    }
    saveGame();
    MENU.end = {win, got, n, coins: S.coins + bonus, level, t: 0, time: (S.ended - S.t0)/1000, bonusUsed: S.bonusUsed||0, prevLevel, chance: !win && S.bonus[2] > 0};
    MENU.scene = 'end';
  }, 1300);
}

// ---------- dessin commun ----------
function drawButton(x, y, w, h, label, size, press){
  const yy = y + (press ? 2 : 0);
  if (!drawSprite('button', x-3, yy-3, w+6, h+8)){ ctx.fillStyle = '#ffd36a'; roundRect(x, yy, w, h, 12); ctx.fill(); }
  ctx.fillStyle = '#5a2e12'; ctx.font = `800 ${size||20}px system-ui`;
  ctx.fillText(label, x + w/2, yy + h/2 + (size||20)*0.36);
}
// étoile de jeu : pointes arrondies, contour brun épais, dégradé doré, reflet ; éteinte = creux sombre
function starPath(x, y, r){
  ctx.beginPath();
  for (let k=0;k<10;k++){ const rr = k%2 ? r*0.5 : r, a = -Math.PI/2 + k*Math.PI/5; ctx.lineTo(x+Math.cos(a)*rr, y+Math.sin(a)*rr); }
  ctx.closePath();
}
function drawStar(x, y, r, on){
  ctx.save(); ctx.lineJoin = 'round';
  const ow = Math.max(2, r*0.28);
  // ombre portée
  starPath(x, y + r*0.14, r); ctx.fillStyle = 'rgba(40,20,8,0.55)'; ctx.lineWidth = ow; ctx.strokeStyle = 'rgba(40,20,8,0.55)'; ctx.fill(); ctx.stroke();
  starPath(x, y, r);
  ctx.lineWidth = ow; ctx.strokeStyle = on ? '#6a3410' : 'rgba(40,20,8,0.75)'; ctx.stroke();
  if (on){
    const g = ctx.createLinearGradient(0, y - r, 0, y + r);
    g.addColorStop(0, '#fff6b0'); g.addColorStop(0.45, '#ffd23c'); g.addColorStop(1, '#e88a10');
    ctx.fillStyle = g; ctx.fill();
    // reflet
    ctx.save(); starPath(x, y, r); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.ellipse(x - r*0.2, y - r*0.38, r*0.42, r*0.2, -0.5, 0, 7); ctx.fill();
    ctx.restore();
  } else { ctx.fillStyle = 'rgba(60,35,15,0.6)'; ctx.fill(); }
  ctx.restore();
}
function drawTitleText(text, x, y, size){
  ctx.font = `900 ${size}px system-ui`; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#5a2e12'; ctx.lineWidth = size*0.16; ctx.strokeText(text, x, y + size*0.1);
  ctx.strokeText(text, x, y); ctx.fillStyle = '#ffd36a'; ctx.fillText(text, x, y);
}
function drawBg(dim){
  const im = IMG[decoKey('bg')];
  if (im){ const s = Math.max(W/im.width, H/im.height); ctx.drawImage(im, (W-im.width*s)/2, 0, im.width*s, im.height*s); }
  else { ctx.fillStyle = '#c4834a'; ctx.fillRect(0,0,W,H); }
  if (dim){ ctx.fillStyle = `rgba(30,18,10,${dim})`; ctx.fillRect(0,0,W,H); }
}
function drawLock(x, y){
  ctx.fillStyle = '#ffd36a'; roundRect(x-7, y-3, 14, 11, 2); ctx.fill();
  ctx.strokeStyle = '#ffd36a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(x, y-3, 4.5, Math.PI, 0); ctx.stroke();
}
function drawIconButton(x, y, kind){
  drawSprite('button', x-20, y-20, 40, 42);
  ctx.save(); ctx.strokeStyle = '#5a2e12'; ctx.fillStyle = '#5a2e12'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (kind === 'cart'){ ctx.beginPath(); ctx.moveTo(x-11,y-8); ctx.lineTo(x-7,y-8); ctx.lineTo(x-4,y+5); ctx.lineTo(x+8,y+5); ctx.lineTo(x+10,y-4); ctx.lineTo(x-6,y-4); ctx.stroke(); ctx.beginPath(); ctx.arc(x-3,y+10,2,0,7); ctx.arc(x+7,y+10,2,0,7); ctx.fill(); }
  else if (kind === 'back'){ ctx.beginPath(); ctx.moveTo(x+4,y-9); ctx.lineTo(x-5,y); ctx.lineTo(x+4,y+9); ctx.stroke(); }
  else if (kind === 'gift'){ roundRect(x-10, y-3, 20, 13, 2); ctx.stroke(); roundRect(x-12, y-8, 24, 6, 2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x, y-8); ctx.lineTo(x, y+10); ctx.stroke(); ctx.beginPath(); ctx.ellipse(x-4, y-11, 4, 3, 0.4, 0, 7); ctx.ellipse(x+4, y-11, 4, 3, -0.4, 0, 7); ctx.stroke(); }
  else if (kind === 'close'){ ctx.beginPath(); ctx.moveTo(x-7,y-7); ctx.lineTo(x+7,y+7); ctx.moveTo(x+7,y-7); ctx.lineTo(x-7,y+7); ctx.stroke(); }
  else if (kind === 'music'){
    ctx.beginPath(); ctx.moveTo(x-4,y+7); ctx.lineTo(x-4,y-9); ctx.lineTo(x+8,y-11); ctx.lineTo(x+8,y+5); ctx.stroke();
    ctx.beginPath(); ctx.arc(x-7,y+7,3.5,0,7); ctx.fill(); ctx.beginPath(); ctx.arc(x+5,y+5,3.5,0,7); ctx.fill();
    if (!(SAVE.music && SAVE.sound)){ ctx.beginPath(); ctx.moveTo(x-11,y-11); ctx.lineTo(x+11,y+11); ctx.stroke(); }
  }
  else if (kind === 'pause'){ roundRect(x-7, y-9, 5, 18, 1.5); ctx.fill(); roundRect(x+2, y-9, 5, 18, 1.5); ctx.fill(); }
  else { // son
    ctx.beginPath(); ctx.moveTo(x-10,y-4); ctx.lineTo(x-5,y-4); ctx.lineTo(x+1,y-10); ctx.lineTo(x+1,y+10); ctx.lineTo(x-5,y+4); ctx.lineTo(x-10,y+4); ctx.closePath(); ctx.fill();
    if (SAVE.sound){ ctx.beginPath(); ctx.arc(x+2,y,6,-0.8,0.8); ctx.stroke(); ctx.beginPath(); ctx.arc(x+2,y,11,-0.8,0.8); ctx.stroke(); }
    else { ctx.beginPath(); ctx.moveTo(x+5,y-5); ctx.lineTo(x+12,y+5); ctx.moveTo(x+12,y-5); ctx.lineTo(x+5,y+5); ctx.stroke(); }
  }
  ctx.restore();
}

// ---------- écran titre ----------
function drawTitle(){
  drawBg(0.35);
  drawTitleText('SUSHI', W/2, 170, 64);
  drawTitleText('TAPIS', W/2, 238, 64);
  const b = Math.sin(MENU.t*2)*4;
  drawSprite('chef', W/2-110, 270+b, 220, 220);
  const s = 1 + Math.sin(MENU.t*4.5)*0.04;
  ctx.save(); ctx.translate(W/2, 590); ctx.scale(s, s); drawButton(-110, -40, 220, 80, 'JOUER', 30); ctx.restore();
}

// ---------- carte des restaurants (M2) ----------
const CARD_H = 150, GRID_ROW = 84, MAP_TOP = 64;
function mapLayout(){
  const items = []; let y = MAP_TOP - MENU.scroll;
  RESTOS.forEach((r, k) => {
    items.push({kind:'card', k, y, h:CARD_H}); y += CARD_H + 14;
    if (MENU.open === k && unlockedResto(k)){
      for (let i=0;i<PER_RESTO;i++){
        const n = k*PER_RESTO + i + 1, row = Math.floor(i/4), col = i%4;
        items.push({kind:'node', n, x: 62 + col*92, y: y + 36 + row*GRID_ROW});
      }
      y += Math.ceil(PER_RESTO/4)*GRID_ROW + 14;
    }
  });
  return {items, height: y + MENU.scroll - MAP_TOP + 20};
}
const unlockedResto = k => SAVE.level > k*PER_RESTO;
function restoStars(k){ let n = 0; for (let i=1;i<=PER_RESTO;i++) n += SAVE.stars[k*PER_RESTO+i] || 0; return n; }
function drawMap(){
  ctx.fillStyle = '#7a4a28'; ctx.fillRect(0,0,W,H);
  const L = mapLayout();
  ctx.save(); ctx.beginPath(); ctx.rect(0, 50, W, H-50); ctx.clip();
  L.items.forEach(it => {
    if (it.kind === 'card'){
      const open = unlockedResto(it.k), x = 16, w = W-32;
      ctx.save(); roundRect(x, it.y, w, it.h, 16); ctx.clip();
      const im = IMG[it.k ? `r${it.k}bg` : 'bg'] || IMG.bg;
      if (im){ const s = w/im.width; ctx.filter = open ? 'none' : 'grayscale(1) brightness(0.5)'; ctx.drawImage(im, 0, im.height*0.18, im.width, it.h/s, x, it.y, w, it.h); ctx.filter = 'none'; }
      if (!IMG[`r${it.k}bg`] && it.k){ ctx.fillStyle = ['','rgba(200,60,40,0.35)','rgba(230,120,180,0.35)','rgba(80,160,60,0.35)','rgba(200,40,50,0.35)','rgba(180,30,30,0.35)','rgba(230,140,30,0.35)','rgba(40,90,180,0.35)','rgba(40,120,170,0.35)','rgba(170,120,70,0.35)','rgba(240,150,190,0.35)','rgba(220,120,40,0.35)','rgba(150,90,40,0.35)','rgba(230,200,60,0.35)','rgba(60,110,190,0.35)','rgba(200,170,40,0.35)','rgba(30,110,140,0.35)','rgba(110,70,40,0.35)','rgba(240,120,190,0.35)','rgba(160,90,50,0.35)','rgba(140,60,30,0.35)','rgba(40,170,160,0.35)','rgba(190,50,50,0.35)','rgba(240,110,150,0.35)','rgba(210,150,70,0.35)','rgba(220,110,40,0.35)','rgba(120,170,120,0.35)','rgba(220,60,80,0.35)'][it.k]; ctx.fillRect(x, it.y, w, it.h); }
      const g = ctx.createLinearGradient(0, it.y+it.h-60, 0, it.y+it.h); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(0,0,0,0.6)');
      ctx.fillStyle = g; ctx.fillRect(x, it.y, w, it.h);
      ctx.restore();
      ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 4; roundRect(x, it.y, w, it.h, 16); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '900 24px system-ui'; ctx.textAlign = 'left';
      ctx.fillText(RESTOS[it.k].name, x+14, it.y+it.h-14);
      ctx.textAlign = 'right'; ctx.font = '800 16px system-ui';
      if (open){ ctx.fillText(`${restoStars(it.k)} / ${PER_RESTO*3}`, x+w-14, it.y+it.h-15); drawStar(x+w-14-ctx.measureText(`${restoStars(it.k)} / ${PER_RESTO*3}`).width-13, it.y+it.h-21, 9, true); }
      else { ctx.fillText(`Niveau ${it.k*PER_RESTO+1}`, x+w-14, it.y+it.h-15); drawLock(x+w-14-ctx.measureText(`Niveau ${it.k*PER_RESTO+1}`).width-14, it.y+it.h-20); }
      ctx.textAlign = 'center';
    } else {
      const lock = it.n > SAVE.level, cur = it.n === SAVE.level;
      const r = cur ? 33 + Math.sin(MENU.t*4)*2 : 29;
      ctx.fillStyle = '#3a2416'; ctx.beginPath(); ctx.arc(it.x, it.y+4, r, 0, 7); ctx.fill();
      if (lock) ctx.fillStyle = '#8a7a6a';
      else { const g = ctx.createRadialGradient(it.x-r*0.3, it.y-r*0.35, 2, it.x, it.y, r); g.addColorStop(0,'#fff7c8'); g.addColorStop(0.6,'#ffd36a'); g.addColorStop(1,'#c88a20'); ctx.fillStyle = g; }
      ctx.beginPath(); ctx.arc(it.x, it.y, r, 0, 7); ctx.fill();
      ctx.strokeStyle = '#5a2e12'; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = lock ? '#4a3a2a' : '#5a2e12'; ctx.font = '900 22px system-ui'; ctx.fillText(it.n, it.x, it.y+8);
      if (!lock && !cur){ const st = SAVE.stars[it.n]||0; for (let k=0;k<3;k++) drawStar(it.x-21+k*21, it.y-r-9, 10, k < st); }
    }
  });
  ctx.restore();
  // barre du haut
  ctx.fillStyle = '#7a4a28'; ctx.fillRect(0, 0, W, 50);
  ctx.fillStyle = '#fff'; ctx.font = '900 22px system-ui'; ctx.textAlign = 'left'; ctx.fillText('Restaurants', 16, 33); ctx.textAlign = 'center';
  drawIconButton(GIFT_BTN.x, GIFT_BTN.y, 'gift');
  if (!dailyNow().taken){ ctx.fillStyle = '#e23a2a'; ctx.beginPath(); ctx.arc(GIFT_BTN.x+14, GIFT_BTN.y-14, 7 + Math.sin(MENU.t*6), 0, 7); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
  drawIconButton(232, 26, 'sound'); drawIconButton(280, 26, 'cart');
  drawCoinsBox(358, 25, SAVE.coins - giftCoinsLeft(), MENU.gift && MENU.gift.pulse);
  if (MENU.gift) drawGift();
  if (MENU.card) drawLevelCard();
}

// ---------- fiche du niveau (maquettes ux-refonte v1 : B1) : les 3 objectifs d'étoile, puis JOUER ----------
function openLevelCard(n){ MENU.card = {n, t0: MENU.t}; sfx('tap'); }
function starsGot(n){ return SAVE.got[n] || ((SAVE.stars[n]||0) >= 3 ? [true,true,true] : [false,false,false]); }
function drawLevelCard(){
  const C = MENU.card, p = Math.min(1, (MENU.t - C.t0)/0.25);
  ctx.fillStyle = `rgba(30,18,10,${0.62*Math.min(1, p*2)})`; ctx.fillRect(0, 0, W, H);
  const s = easeBack(p);
  ctx.save(); ctx.translate(W/2, 360); ctx.scale(s, s); ctx.translate(-W/2, -360);
  drawPanel(30, 160, 340, 400);
  drawTitleText(`Niveau ${C.n}`, W/2, 220, 42);
  drawIconButton(351, 176, 'close');
  const got = starsGot(C.n);
  ['Finir le niveau', 'Sans bonus', `Moins de ${STAR_TIME/60} min`].forEach((l, k) => {
    drawStar(84, 290 + k*54, 17, got[k]);
    ctx.fillStyle = '#fff'; ctx.font = '800 20px system-ui'; ctx.textAlign = 'left'; ctx.fillText(l, 116, 297 + k*54); ctx.textAlign = 'center';
  });
  const b = 1 + Math.sin(MENU.t*4.5)*0.03;
  ctx.translate(200, 500); ctx.scale(b, b);
  drawButton(-130, -38, 260, 76, '', 30);
  ctx.fillStyle = '#5a2e12'; ctx.font = '800 30px system-ui'; ctx.fillText('JOUER', 16, 11); drawPlay(-56, 0, 24);
  ctx.restore();
}
function cardTap(x, y){
  const n = MENU.card.n;
  if (Math.hypot(x-351, y-176) < 24 || x < 30 || x > 370 || y < 160 || y > 560){ MENU.card = null; sfx('tap'); return; }
  if (x > 70 && x < 330 && y > 462 && y < 538){ MENU.card = null; sfx('tap'); startLevel(n); }
}

// ---------- premier niveau pas à pas (maquettes ux-refonte v1 : M2) ----------
// 1 : envoyer le plat d'un client (seule sa colonne répond), 2 : le tapis l'apporte, 3 : la jauge ; puis on joue
function tutoUpdate(dt){
  const T = MENU.tuto, S = state;
  if (!T || MENU.scene !== 'game' || S.over) return;
  T.t += dt;
  if (T.step === 1 && T.col == null){
    for (let i=0;i<S.seats.length;i++){
      const c = S.seats[i]; if (!c || c.got >= c.n || c.age < 0.5) continue;
      const j = S.cols.findIndex(col => col[0] === c.t);
      if (j >= 0){ T.seat = i; T.col = j; break; }
    }
    if (T.col == null && T.t > 4){ T.step = 3; T.t = 0; }   // pas de coup évident : on passe à la jauge
  }
  if (T.step === 2){ const c = S.seats[T.seat]; if (!c || c.got > T.got0 || T.t > 6){ T.step = 3; T.t = 0; } }
}
function endTuto(){
  state.t0 += performance.now() - MENU.tuto.start;   // le tutoriel ne compte pas pour l'étoile « vite »
  MENU.tuto = null; SAVE.tuto = true; saveGame();
}
function bubbleOf(i){ const q = seatPos(i), side = q.x > W/2 ? 1 : -1; return {x: q.x + side*58, y: q.y - 8}; }
function drawHand(x, y){
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.roundRect(-6, 0, 12, 34, 6); ctx.roundRect(-15, 22, 32, 30, 11); ctx.roundRect(-24, 26, 16, 13, 6);
  ctx.strokeStyle = '#5a2e12'; ctx.lineWidth = 6; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.strokeStyle = 'rgba(90,46,18,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(1, 30); ctx.lineTo(1, 38); ctx.moveTo(9, 30); ctx.lineTo(9, 38); ctx.stroke();
  ctx.restore();
}
function drawTuto(){
  const T = MENU.tuto, S = state;
  if (T.step === 1 && T.col == null) return;
  const holes = []; let lines, ring = null, arrow = null, hand = null;
  if (T.step === 1){
    const r = colRect(T.col), B = bubbleOf(T.seat);
    holes.push([r.x+2, COL.y-2, r.w-4, 42, 12], [B.x-30, B.y-20, 60, 40, 12]);
    ring = [B.x-30, B.y-20, 60, 40]; arrow = [r.x + r.w/2, COL.y - 4, B.x, B.y + 22]; hand = [r.x + r.w/2, COL.y + 24];
    lines = ['Ce client attend ce plat.', 'Touche la colonne qui l\'a en haut.'];
  } else if (T.step === 2){
    const B = bubbleOf(T.seat);
    holes.push([0, 56, W, 340, 40]); ring = [B.x-30, B.y-20, 60, 40];
    lines = ['Le tapis l\'apporte au client.'];
  } else {
    holes.push([34, 412, 332, 34, 10]); ring = [34, 412, 332, 34];
    lines = ['Tapis plein : c\'est perdu.', 'Envoie seulement ce qui est demandé.'];
  }
  ctx.save();
  ctx.fillStyle = 'rgba(10,5,2,0.68)'; ctx.beginPath(); ctx.rect(0, 0, W, H);
  holes.forEach(([x, y, w, h, r]) => ctx.roundRect(x, y, w, h, r)); ctx.fill('evenodd');
  if (ring){
    ctx.globalAlpha = 0.6 + Math.sin(T.t*6)*0.4; ctx.strokeStyle = '#ffd36a'; ctx.lineWidth = 4; ctx.shadowColor = '#ffd36a'; ctx.shadowBlur = 12;
    roundRect(ring[0], ring[1], ring[2], ring[3], 12); ctx.stroke(); ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  }
  if (arrow){
    const [ax, ay, bx, by] = arrow, cx = (ax + bx)/2 + (bx < ax ? -40 : 40), cy = Math.min(ay, by) - 10;
    ctx.strokeStyle = '#ffd36a'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(cx, cy, bx, by); ctx.stroke(); ctx.setLineDash([]);
    const a = Math.atan2(by - cy, bx - cx);
    ctx.fillStyle = '#ffd36a'; ctx.beginPath(); ctx.moveTo(bx + Math.cos(a)*8, by + Math.sin(a)*8);
    ctx.lineTo(bx + Math.cos(a+2.5)*16, by + Math.sin(a+2.5)*16); ctx.lineTo(bx + Math.cos(a-2.5)*16, by + Math.sin(a-2.5)*16); ctx.fill();
  }
  if (hand) drawHand(hand[0], hand[1] - Math.abs(Math.sin(T.t*4))*12);
  const ph = T.step === 3 ? 116 : 90;
  drawPanel(40, 560, 320, ph);
  ctx.fillStyle = '#fff'; ctx.font = '800 18px system-ui'; ctx.textAlign = 'center';
  lines.forEach((l, k) => ctx.fillText(l, W/2, 596 + k*26 + (lines.length === 1 ? 10 : 0)));
  if (T.step === 3){ ctx.fillStyle = '#ffd36a'; ctx.fillText('Touche pour jouer', W/2, 656); }
  ctx.fillStyle = '#f4e3c4'; ctx.font = '700 15px system-ui'; ctx.textAlign = 'right'; ctx.fillText(`${T.step} / 3`, 352, 560 + ph + 20); ctx.textAlign = 'center';
  ctx.restore();
}
// pendant le tutoriel, seul le geste demandé passe au jeu (après la pause, qui reste possible)
cv.addEventListener('pointerdown', e => {
  const T = MENU.tuto;
  if (!T || MENU.scene !== 'game' || MENU.paused || state.over) return;
  const b = cv.getBoundingClientRect(), x = (e.clientX-b.left)/b.width*W, y = (e.clientY-b.top)/b.height*H;
  if (Math.hypot(x - PAUSE_BTN.x, y - PAUSE_BTN.y) < 24) return;
  if (T.step === 1 && T.col != null){
    const r = colRect(T.col);
    if (x >= r.x && x < r.x + r.w && y >= COL.y - 20 && y < COL.y + COL.h){ T.step = 2; T.t = 0; T.got0 = state.seats[T.seat].got; return; }
  }
  if (T.step === 3 && T.t > 0.6) endTuto();
  e.stopImmediatePropagation();
}, true);

// ---------- cadeau du jour (maquettes recompense-jour v1 : J2 bouton dans la barre, C1 calendrier 7 jours, R1 un jour sauté = retour au jour 1) ----------
const GIFT_BTN = {x: 184, y: 26};
const DAILY = [
  {coins: 20}, {inv: 0, icon: 'undo'}, {coins: 40}, {inv: 1, icon: 'shuffle'}, {coins: 60}, {inv: 2, icon: 'return'}, {coins: 100, belt: 1},
];
const dayKey = d => `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;
// idx : la case du jour ; taken : déjà prise aujourd'hui
function dailyNow(){
  const now = new Date(), today = dayKey(now), yest = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate()-1));
  const D = SAVE.daily;
  if (D.last === today) return {idx: D.day - 1, taken: true};
  if (D.last === yest) return {idx: D.day % 7, taken: false};
  return {idx: 0, taken: false};
}
function giftCoinsLeft(){
  const G = MENU.gift; if (!G || G.takeAt == null || !G.gain) return 0;
  return G.gain - Math.min(G.gain, Math.floor(Math.max(0, (MENU.t - G.takeAt - 0.15) / 1.1) * G.gain));
}
function openGift(){ MENU.gift = {t0: MENU.t, takeAt: null, closeAt: null, gain: 0, pulse: 0}; sfx('tap'); }
function takeGift(){
  const G = MENU.gift, d = dailyNow(); if (d.taken) return;
  const r = DAILY[d.idx];
  if (r.coins) SAVE.coins += r.coins;
  if (r.inv != null) SAVE.inv[r.inv] += 1;
  if (r.belt) SAVE.inv[3] += r.belt;
  SAVE.daily = {day: d.idx + 1, last: dayKey(new Date())};
  saveGame(); sfx('bonus');
  G.takeAt = MENU.t; G.gain = r.coins || 0; G.closeAt = MENU.t + (G.gain ? 1.5 : 0.9);
}
const giftPop = p => p < 0.7 ? (p/0.7)*1.12 : 1.12 - (p-0.7)/0.3*0.12;
function drawGiftCell(i, st){
  const r = i < 4 ? {x: 50 + i*77, y: 216, w: 70, h: 104} : i < 6 ? {x: 50 + (i-4)*77, y: 332, w: 70, h: 104} : {x: 204, y: 332, w: 147, h: 104};
  const d = DAILY[i], cx = r.x + r.w/2, cy = r.y + r.h/2;
  ctx.save();
  if (st === 'today'){ const k = 1 + Math.sin(MENU.t*5.5)*0.04; ctx.translate(cx, cy); ctx.scale(k, k); ctx.translate(-cx, -cy); }
  ctx.fillStyle = st === 'today' ? '#fff7c8' : '#e8cfa4'; roundRect(r.x, r.y, r.w, r.h, 10); ctx.fill();
  ctx.strokeStyle = st === 'today' ? '#e88a10' : '#5a3a22'; ctx.lineWidth = st === 'today' ? 4 : 2.5; ctx.stroke();
  ctx.fillStyle = '#7a4a28'; ctx.font = '800 13px system-ui'; ctx.fillText(`Jour ${i+1}`, cx, r.y + 18);
  if (d.belt){ drawCoin(cx-34, r.y+52, 15); drawCoin(cx-20, r.y+48, 15); ctx.fillStyle = '#5a2e12'; ctx.font = '900 17px system-ui'; ctx.fillText('+', cx+2, r.y+56); drawSprite(foodKey(0), cx+12, r.y+30, 38, 38); }
  else if (d.coins) drawCoin(cx, r.y + 52, 15);
  else { drawSprite('button', cx-19, r.y+33, 38, 40); ctx.save(); ctx.translate(cx, r.y+52); ctx.scale(0.85, 0.85); drawBonusIcon(d.icon, 0, 0); ctx.restore(); }
  ctx.fillStyle = '#3a2416'; ctx.font = '900 16px system-ui'; ctx.fillText(d.belt ? '100 + Tapis +4' : d.coins ? d.coins : '×1', cx, r.y + 92);
  if (st === 'taken'){
    ctx.fillStyle = 'rgba(58,36,22,0.55)'; roundRect(r.x, r.y, r.w, r.h, 10); ctx.fill();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#2f6a1c'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(cx-14, r.y+52); ctx.lineTo(cx-4, r.y+62); ctx.lineTo(cx+16, r.y+40); ctx.stroke();
    ctx.strokeStyle = '#5cbf3a'; ctx.lineWidth = 4; ctx.stroke();
  }
  ctx.restore();
}
function drawGift(){
  const G = MENU.gift, d = dailyNow();
  if (G.closeAt != null && MENU.t > G.closeAt + 0.35){ MENU.gift = null; return; }
  const p = G.closeAt != null && MENU.t > G.closeAt ? 1 - (MENU.t - G.closeAt)/0.35 : Math.min(1, (MENU.t - G.t0)/0.35);
  ctx.fillStyle = `rgba(30,18,10,${0.7*Math.min(1, p*2)})`; ctx.fillRect(0, 0, W, H);
  const s = giftPop(Math.max(0, p));
  ctx.save(); ctx.translate(W/2, 360); ctx.scale(s, s); ctx.translate(-W/2, -360);
  ctx.fillStyle = '#a8703f'; roundRect(24, 150, W-48, 440, 20); ctx.fill(); ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#f4e3c4'; roundRect(38, 196, W-76, 380, 14); ctx.fill();
  drawTitleText('Cadeau du jour', W/2, 184, 34);
  for (let i=0;i<7;i++) drawGiftCell(i, i < d.idx || (i === d.idx && d.taken) ? 'taken' : i === d.idx ? 'today' : 'next');
  drawButton(90, 474, 220, 70, d.taken && G.takeAt == null ? 'Fermer' : 'Prendre', 24);
  ctx.restore();
  // pièces qui volent vers le compteur
  if (G.takeAt != null && G.gain){
    const f = (MENU.t - G.takeAt - 0.15) / 1.1;
    G.pulse = f > 0 && f < 1.1 ? Math.abs(Math.sin(f*20))*0.5 : 0;
    for (let k=0;k<8;k++){
      const q = (f - k*0.07)/0.5; if (q <= 0 || q >= 1) continue;
      const sx = W/2 + (k-3.5)*18, sy = 470, e = q*q;
      drawCoin(sx + (362 - sx)*e, sy + (25 - sy)*e - Math.sin(Math.PI*q)*70, 10);
    }
  }
}
function giftTap(x, y){
  const G = MENU.gift;
  if (G.takeAt != null || G.closeAt != null) return;
  const onBtn = x > 90 && x < 310 && y > 474 && y < 544, outside = x < 24 || x > W-24 || y < 150 || y > 590;
  if (dailyNow().taken){ if (onBtn || outside){ G.closeAt = MENU.t; sfx('tap'); } return; }
  if (onBtn) takeGift();
}

// ---------- boutique (B1) ----------
function shopItems(){
  return MENU.tab === 'bonus'
    ? SHOP_BONUS.map(b => ({...b, have: SAVE.inv[b.inv]}))
    : DECO.map(d => ({...d, owned: !!SAVE.owned[d.id], on: !!SAVE.deco[d.id]}));
}
function shopRect(i){ return {x: 28 + (i%2)*176, y: 130 + Math.floor(i/2)*186, w: 168, h: 156}; }
function drawShop(){
  ctx.fillStyle = '#7a4a28'; ctx.fillRect(0,0,W,H);
  drawIconButton(36, 30, 'back');
  ctx.fillStyle = '#fff'; ctx.font = '900 24px system-ui'; ctx.textAlign = 'left'; ctx.fillText('Boutique', 66, 39); ctx.textAlign = 'center';
  drawCoinsBox(358, 30, SAVE.coins, MENU.shake);
  [['bonus','Bonus'],['deco','Déco']].forEach(([id, label], i) => {
    const x = 16 + i*186, on = MENU.tab === id;
    ctx.fillStyle = on ? '#a8703f' : '#5a3a22'; roundRect(x, 72, 182, 40, 12); ctx.fill();
    if (on) ctx.fillRect(x, 96, 182, 16);
    ctx.fillStyle = on ? '#fff' : '#d8c0a0'; ctx.font = '800 17px system-ui'; ctx.fillText(label, x+91, 98);
  });
  ctx.fillStyle = '#a8703f'; roundRect(16, 108, W-32, H-124, 14); ctx.fill();
  shopItems().forEach((it, i) => {
    const r = shopRect(i);
    ctx.fillStyle = '#f4e3c4'; roundRect(r.x, r.y, r.w, r.h, 12); ctx.fill();
    ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 3; ctx.stroke();
    const cx = r.x + r.w/2;
    if (MENU.tab === 'bonus'){
      if (it.icon === 'belt') drawSprite(foodKey(0), cx-30, r.y+22, 60, 60);
      else { drawSprite('button', cx-28, r.y+24, 56, 58); drawBonusIcon(it.icon, cx, r.y+52); }
    } else {
      const key = it.img, im = IMG[key] ? key : BASE[it.id];
      const imo = IMG[im];
      if (imo){ const s = Math.min(90/imo.width, 70/imo.height); drawSprite(im, cx-imo.width*s/2, r.y+18+(70-imo.height*s)/2, imo.width*s, imo.height*s); }
    }
    ctx.fillStyle = '#3a2416'; ctx.font = '800 15px system-ui'; ctx.fillText(it.name, cx, r.y+112);
    if (MENU.tab === 'bonus' && it.have){ ctx.fillStyle = '#7a4a28'; ctx.font = '700 13px system-ui'; ctx.fillText(`En réserve : ${it.have}`, cx, r.y+130); }
    // étiquette du prix / état
    const ty = r.y + r.h - 12;
    if (MENU.tab === 'deco' && it.owned){
      ctx.fillStyle = it.on ? '#5a3a22' : '#a8703f'; roundRect(cx-44, ty, 88, 26, 9); ctx.fill();
      ctx.fillStyle = '#ffd36a'; ctx.font = '800 14px system-ui'; ctx.fillText(it.on ? 'Utilisé' : 'Utiliser', cx, ty+18);
    } else {
      const can = SAVE.coins >= it.price;
      ctx.fillStyle = can ? '#5cbf3a' : '#8a8a7a'; roundRect(cx-40, ty, 80, 26, 9); ctx.fill();
      ctx.strokeStyle = can ? '#2f6a1c' : '#5a5a4a'; ctx.lineWidth = 3; ctx.stroke();
      drawCoin(cx-20, ty+13, 8);
      ctx.fillStyle = '#fff'; ctx.font = '900 15px system-ui'; ctx.textAlign = 'left'; ctx.fillText(it.price, cx-8, ty+19); ctx.textAlign = 'center';
    }
  });
  if (MENU.preview) drawPreview();
}
// essayer une déco avant de l'acheter (maquettes ux-refonte v1 : J1) : la salle du Sushi habillée en plein écran
function drawPreview(){
  const P = MENU.preview, it = shopItems()[P.i];
  if (!it || it.owned){ MENU.preview = null; return; }
  ctx.save(); ctx.globalAlpha = Math.min(1, (MENU.t - P.t0)/0.2);
  const keep = RESTO; RESTO = 0;
  const bg = IMG[it.id === 'bg' ? 'bg_gold' : decoKey('bg')];
  if (bg){ const s = Math.max(W/bg.width, H/bg.height); ctx.drawImage(bg, (W-bg.width*s)/2, 0, bg.width*s, bg.height*s); }
  if (it.id === 'bg') drawSprite(decoKey('chef'), 110, 210, 180, 180);
  else if (it.id === 'chef') drawSprite('chef_red', 90, 170, 220, 220);
  else if (it.id === 'belt'){ const im = IMG.belt_wood; if (im){ const h = 360*im.height/im.width; drawSprite('belt_wood', 20, 290 - h/2, 360, h); } }
  else { const was = SAVE.deco.column; SAVE.deco.column = true; for (let i=0;i<COL.n;i++){ const r = colRect(i); drawColumnTray(r.x+3, 250, r.w-6, 260); } SAVE.deco.column = was; }
  RESTO = keep;
  drawIconButton(36, 30, 'back');
  drawPanel(20, 556, 360, 154);
  ctx.fillStyle = '#fff'; ctx.font = '900 22px system-ui'; ctx.textAlign = 'left'; ctx.fillText(it.name, 38, 592); ctx.textAlign = 'center';
  drawCoinsBox(326, 585, SAVE.coins, MENU.shake);
  const can = SAVE.coins >= it.price;
  if (!can) ctx.filter = 'grayscale(1) brightness(0.8)';
  drawButton(40, 612, 320, 64, '', 22); ctx.filter = 'none';
  ctx.fillStyle = '#5a2e12'; ctx.font = '800 22px system-ui'; ctx.fillText('Acheter', W/2 - 30, 652);
  drawCoin(W/2 + 40, 644, 10); ctx.textAlign = 'left'; ctx.fillText(it.price, W/2 + 56, 652); ctx.textAlign = 'center';
  if (!can){ ctx.fillStyle = '#ffd36a'; ctx.font = '800 15px system-ui'; ctx.fillText(`Il manque ${it.price - SAVE.coins} pièces`, W/2, 697); }
  ctx.restore();
}
function previewTap(x, y){
  const it = shopItems()[MENU.preview.i];
  if (Math.hypot(x-36, y-30) < 24){ MENU.preview = null; sfx('tap'); return; }
  if (x < 40 || x > 360 || y < 612 || y > 676) return;
  if (SAVE.coins < it.price){ MENU.shake = 1; sfx('bad'); return; }
  SAVE.coins -= it.price; SAVE.owned[it.id] = true; SAVE.deco[it.id] = true; layersDirty = true;
  saveGame(); sfx('bonus'); MENU.preview = null;
}
function shopTap(x, y){
  if (MENU.preview) return previewTap(x, y);
  if (Math.hypot(x-36, y-30) < 24){ MENU.scene = 'map'; return; }
  if (y > 72 && y < 112){ MENU.tab = x < W/2 ? 'bonus' : 'deco'; return; }
  shopItems().forEach((it, i) => {
    const r = shopRect(i);
    if (x < r.x || x > r.x+r.w || y < r.y || y > r.y+r.h+14) return;
    if (MENU.tab === 'deco' && it.owned){ SAVE.deco[it.id] = !SAVE.deco[it.id]; saveGame(); layersDirty = true; sfx('tap'); return; }
    if (MENU.tab === 'deco'){ MENU.preview = {i, t0: MENU.t}; sfx('tap'); return; }
    if (SAVE.coins < it.price){ MENU.shake = 1; sfx('bad'); return; }
    SAVE.coins -= it.price;
    if (MENU.tab === 'bonus') SAVE.inv[it.inv] += it.n;
    else { SAVE.owned[it.id] = true; SAVE.deco[it.id] = true; layersDirty = true; }
    saveGame(); sfx('bonus');
  });
}

// ---------- fin de niveau (F2) ----------
function drawEnd(dt){
  const E = MENU.end; E.t += dt;
  drawBg(0.5);
  if (!E.win && E.chance) return drawChance(E);
  drawTitleText(E.win ? 'BRAVO !' : 'TAPIS BOUCHÉ', W/2, 120, E.win ? 52 : 38);
  if (E.win){
    for (let k=0;k<3;k++){
      const at = 0.4 + k*0.35, p = Math.max(0, Math.min(1, (E.t-at)/0.3));
      const sc = p < 1 ? p*1.3 : 1, big = k === 1 ? 46 : 38;
      drawStar(W/2 + (k-1)*96, k === 1 ? 210 : 226, big, false);
      if (E.got[k] && p > 0){ ctx.save(); ctx.translate(W/2 + (k-1)*96, k === 1 ? 210 : 226); ctx.scale(sc, sc); drawStar(0, 0, big, true); ctx.restore(); }
      if (p >= 1 && E.got[k] && !E['s'+k]){ E['s'+k] = true; sfx('take'); }
    }
    // objectifs des étoiles
    const lines = ['Niveau gagné', 'Aucun bonus', `Moins de ${STAR_TIME/60} min`];
    ctx.font = '700 15px system-ui';
    lines.forEach((l, k) => { ctx.fillStyle = E.got[k] ? '#fff' : 'rgba(255,255,255,0.5)'; ctx.fillText((E.got[k] ? '✓ ' : '✗ ') + l, W/2, 292 + k*22); });
    drawRestoProgress(E);
  } else {
    [0,2,3].forEach((c, i) => drawSprite('client'+c, 22 + i*122, 372 - (i===1?14:0), 112, 112));
  }
  drawCoin(W/2 - 46, 538, 15);
  ctx.fillStyle = '#fff'; ctx.font = '900 34px system-ui'; ctx.textAlign = 'left'; ctx.fillText('+' + Math.min(E.coins, Math.floor(E.t*60)), W/2 - 24, 550); ctx.textAlign = 'center';
  if (E.win){
    const last = E.level + 1 > RESTOS.length*PER_RESTO;
    drawButton(26, 600, 76, 70, '↻', 32);
    const b = 1 + Math.sin(MENU.t*4.5)*0.03;
    ctx.save(); ctx.translate(244, 635); ctx.scale(b, b);
    drawButton(-130, -35, 260, 70, '', 24);
    ctx.fillStyle = '#5a2e12'; ctx.font = '800 24px system-ui';
    if (last) ctx.fillText('Carte', 0, 9);
    else { ctx.fillText(`Niveau ${E.level + 1}`, -12, 9); drawPlay(66, 0, 18); }
    ctx.restore();
  } else {
    drawButton(30, 600, 160, 66, '↻ Rejouer', 20);
    drawButton(210, 600, 160, 66, 'Carte', 20);
  }
}
function drawPlay(x, y, s){
  ctx.fillStyle = '#5a2e12'; ctx.beginPath(); ctx.moveTo(x - s*0.45, y - s*0.55); ctx.lineTo(x + s*0.55, y); ctx.lineTo(x - s*0.45, y + s*0.55); ctx.closePath(); ctx.fill();
}
function drawPanel(x, y, w, h){
  ctx.fillStyle = 'rgba(58,36,22,0.94)'; roundRect(x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = '#2a170c'; ctx.lineWidth = 3; ctx.stroke();
}
// rond de niveau comme sur la carte : fait (doré), en cours (doré qui respire), fermé (gris)
function drawLevelNode(x, y, r, n, kind, sc){
  if (kind === 'cur') r += Math.sin(MENU.t*4)*1.5;
  ctx.save(); ctx.translate(x, y); ctx.scale(sc||1, sc||1);
  ctx.fillStyle = '#3a2416'; ctx.beginPath(); ctx.arc(0, 3, r, 0, 7); ctx.fill();
  if (kind === 'lock') ctx.fillStyle = '#8a7a6a';
  else { const g = ctx.createRadialGradient(-r*0.3, -r*0.35, 1, 0, 0, r); g.addColorStop(0,'#fff7c8'); g.addColorStop(0.6,'#ffd36a'); g.addColorStop(1,'#c88a20'); ctx.fillStyle = g; }
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#5a2e12'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = kind === 'lock' ? '#4a3a2a' : '#5a2e12'; ctx.font = `900 ${Math.round(r*0.8)}px system-ui`; ctx.fillText(n, 0, r*0.28);
  ctx.restore();
}
// fin gagnée (maquettes ux-refonte v1 : G1) : les 10 niveaux du restaurant, le gagné se dore, le suivant s'ouvre
function drawRestoProgress(E){
  const k = restoOf(E.level), first = k*PER_RESTO + 1;
  drawPanel(24, 348, 352, 150);
  ctx.fillStyle = '#fff'; ctx.font = '900 20px system-ui'; ctx.textAlign = 'left'; ctx.fillText(RESTOS[k].name, 40, 381);
  ctx.textAlign = 'right'; ctx.font = '800 16px system-ui';
  const tot = `${restoStars(k)} / ${PER_RESTO*3}`; ctx.fillText(tot, 360, 380);
  drawStar(360 - ctx.measureText(tot).width - 13, 374, 9, true); ctx.textAlign = 'center';
  const win1 = E.level === E.prevLevel, open1 = E.level + 1 > E.prevLevel && restoOf(E.level + 1) === k;
  for (let i=0;i<PER_RESTO;i++){
    const n = first + i, x = 56 + (i%5)*72, y = 418 + Math.floor(i/5)*46;
    let kind = n < E.prevLevel ? 'done' : n === E.prevLevel ? 'cur' : 'lock', sc = 1;
    if (n === E.level && win1){ const p = (E.t - 1.8)/0.3; if (p >= 0){ kind = 'done'; sc = easeBack(Math.min(1, p)); } }
    if (n === E.level + 1 && open1){ const p = (E.t - 2.6)/0.3; if (p >= 0){ kind = 'cur'; sc = easeBack(Math.min(1, p)); if (!E.opened){ E.opened = true; sfx('take'); } } }
    drawLevelNode(x, y, kind === 'cur' ? 21 : 19, n, kind, sc);
  }
}
// tapis bouché (maquettes ux-refonte v1 : H1) : un Renvoyer vide le tapis et la partie reprend
function drawChance(E){
  drawTitleText('TAPIS BOUCHÉ', W/2, 134, 38);
  drawPanel(40, 190, 320, 190);
  ctx.fillStyle = '#ffd36a'; ctx.font = '900 22px system-ui'; ctx.fillText('Encore une chance ?', W/2, 230);
  drawSprite('button', 170, 258, 60, 64); drawBonusIcon('return', 200, 289);
  ctx.fillStyle = '#d8323c'; ctx.beginPath(); ctx.arc(226, 264, 10, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui'; ctx.fillText(state.bonus[2], 226, 268);
  ctx.font = '800 18px system-ui'; ctx.fillText('Renvoyer', W/2, 354);
  const b = 1 + Math.sin(MENU.t*4.5)*0.03;
  ctx.save(); ctx.translate(200, 438); ctx.scale(b, b); drawButton(-130, -38, 260, 76, 'Continuer', 26); ctx.restore();
  ctx.fillStyle = '#f4e3c4'; ctx.font = '700 18px system-ui'; ctx.fillText('Abandonner', W/2, 534);
  const tw = ctx.measureText('Abandonner').width; ctx.fillRect(W/2 - tw/2, 538, tw, 2);
}
function continueLevel(){
  const S = state;
  S.t0 += performance.now() - S.ended;   // le temps passé sur cet écran ne compte pas pour l'étoile « vite »
  S.over = null; S.ended = 0; MENU.end = null; MENU.scene = 'game';
  useBonus(2);
}
function endTap(x, y){
  const E = MENU.end;
  if (!E.win && E.chance){
    if (x > 70 && x < 330 && y > 400 && y < 476){ sfx('tap'); continueLevel(); }
    else if (x > 100 && x < 300 && y > 508 && y < 552){ E.chance = false; E.t = 0; sfx('tap'); }
    return;
  }
  if (y < 600 || y > 670) return;
  if (E.win){
    if (x < 104) startLevel(E.level);
    else if (x > 112){ if (E.level + 1 <= RESTOS.length*PER_RESTO) startLevel(E.level + 1); else MENU.scene = 'map'; }
    return;
  }
  if (x < W/2) startLevel(E.level);
  else MENU.scene = 'map';
}

// ---------- pause en partie : reprendre ou revenir à la carte ----------
const PAUSE_BTN = {x: 26, y: 24};
MENU.paused = false;
const _update = update;
update = function(dt){ if (!MENU.paused){ _update(dt); tutoUpdate(dt); } };
const _draw = draw;
draw = function(){
  _draw();
  if (MENU.scene !== 'game' || state.over) return;
  ctx.textAlign = 'center';
  if (MENU.tuto && !MENU.paused) drawTuto();
  if (!MENU.paused){ drawIconButton(PAUSE_BTN.x, PAUSE_BTN.y, 'pause'); return; }
  // pause (maquettes ux-refonte v1 : I2) : où en sont les étoiles, recommencer, son et musique
  const S = state;
  ctx.fillStyle = 'rgba(30,18,10,0.7)'; ctx.fillRect(0, 0, W, H);
  drawTitleText('PAUSE', W/2, 122, 48);
  drawPanel(40, 150, 320, 160);
  const left = Math.max(0, STAR_TIME - (MENU.pausedAt - S.t0)/1000);
  [['Finir le niveau', false, `${S.served} / ${S.total}`], ['Sans bonus', !S.bonusUsed, ''],
   [`Moins de ${STAR_TIME/60} min`, left > 0, left > 0 ? `reste ${Math.floor(left/60)}:${String(Math.floor(left%60)).padStart(2,'0')}` : '']].forEach(([l, on, r], k) => {
    const y = 182 + k*46;
    drawStar(70, y, 14, on);
    ctx.fillStyle = '#fff'; ctx.font = '800 17px system-ui'; ctx.textAlign = 'left'; ctx.fillText(l, 96, y + 6);
    ctx.fillStyle = '#ffd36a'; ctx.font = '800 15px system-ui'; ctx.textAlign = 'right'; ctx.fillText(r, 346, y + 5);
    ctx.textAlign = 'center';
  });
  drawButton(70, 336, 260, 74, 'Reprendre', 26);
  drawButton(70, 422, 260, 64, '↻ Recommencer', 21);
  drawButton(70, 498, 260, 64, 'Carte', 21);
  [['sound', 162], ['music', 238]].forEach(([k, x]) => { ctx.save(); ctx.translate(x, 621); ctx.scale(1.5, 1.5); drawIconButton(0, 0, k); ctx.restore(); });
};
function pauseTap(x, y){
  if (!MENU.paused){
    if (Math.hypot(x - PAUSE_BTN.x, y - PAUSE_BTN.y) > 24) return false;
    MENU.paused = true; MENU.pausedAt = performance.now(); sfx('tap'); return true;
  }
  const inBtn = (y0, h) => x > 70 && x < 330 && y > y0 && y < y0 + h;
  if (inBtn(336, 74)){                                    // reprendre : le temps de pause ne compte pas pour l'étoile « vite »
    state.t0 += performance.now() - MENU.pausedAt; MENU.paused = false; sfx('tap');
  } else if (inBtn(422, 64)){                             // recommencer
    MENU.paused = false; sfx('tap'); startLevel(level);
  } else if (inBtn(498, 64)){                             // carte : la partie est abandonnée, les pièces gagnées sont gardées
    MENU.paused = false; saveGame(); MENU.open = restoOf(level); MENU.scene = 'map'; sfx('tap');
  } else if (Math.hypot(x - 162, y - 621) < 32){ SAVE.sound = !SAVE.sound; saveGame(); music.apply(); sfx('tap'); }
  else if (Math.hypot(x - 238, y - 621) < 32){ SAVE.music = !SAVE.music; saveGame(); music.apply(); sfx('tap'); }
  return true;
}
// avant le clic du jeu (index.html) : pendant une partie, le bouton pause et l'écran de pause passent en premier
cv.addEventListener('pointerdown', e => {
  if (MENU.scene !== 'game' || state.over) return;
  const b = cv.getBoundingClientRect();
  const x = (e.clientX-b.left)/b.width*W, y = (e.clientY-b.top)/b.height*H;
  if (pauseTap(x, y)) e.stopImmediatePropagation();
}, true);
addEventListener('keydown', e => { if (e.key === 'Escape' && MENU.scene === 'game' && !state.over && !MENU.paused){ MENU.paused = true; MENU.pausedAt = performance.now(); } });

// ---------- routage ----------
function drawMenu(dt){
  MENU.t += dt; MENU.shake = Math.max(0, MENU.shake - dt*3);
  ctx.textAlign = 'center';
  if (MENU.scene === 'title') drawTitle();
  else if (MENU.scene === 'map'){ glideMap(dt); drawMap(); }
  else if (MENU.scene === 'shop') drawShop();
  else if (MENU.scene === 'end') drawEnd(dt);
}
function menuTap(x, y){
  music.start();
  if (MENU.scene === 'title'){ if (y > 540 && y < 640 && Math.abs(x-W/2) < 120){ SAVE.seen = true; saveGame(); MENU.scene = 'map'; sfx('tap'); } return; }
  if (MENU.scene === 'shop') return shopTap(x, y);
  if (MENU.scene === 'end') return endTap(x, y);
  if (MENU.scene === 'map'){
    if (MENU.card) return cardTap(x, y);
    if (MENU.gift) return giftTap(x, y);
    if (y < 50){
      if (Math.hypot(x-GIFT_BTN.x, y-GIFT_BTN.y) < 22){ openGift(); return; }
      if (Math.hypot(x-232, y-26) < 22){ SAVE.sound = !SAVE.sound; saveGame(); music.apply(); return; }
      if (Math.hypot(x-280, y-26) < 22){ MENU.scene = 'shop'; return; }
      return;
    }
    for (const it of mapLayout().items){
      if (it.kind === 'card' && y > it.y && y < it.y + it.h){
        if (unlockedResto(it.k)){ MENU.open = MENU.open === it.k ? -1 : it.k; sfx('tap'); } else sfx('bad');
        return;
      }
      if (it.kind === 'node' && Math.hypot(x-it.x, y-it.y) < 32){
        if (it.n <= SAVE.level) openLevelCard(it.n); else sfx('bad');
        return;
      }
    }
  }
}
// défilement de la carte au doigt : un tap n'est compté que si le doigt n'a presque pas bougé
// un doigt posé pendant la glissade l'arrête sans lancer de niveau
cv.addEventListener('pointerdown', e => {
  if (MENU.scene !== 'map') return;
  const gliding = Math.abs(MENU.vel || 0) > 60; MENU.vel = 0;
  MENU.drag = {y: e.clientY, s: MENU.scroll, moved: gliding, pts: [{t: performance.now(), s: MENU.scroll}]};
}, true);
cv.addEventListener('pointermove', e => {
  const D = MENU.drag; if (!D || MENU.scene !== 'map' || MENU.gift || MENU.card) return;
  const k = W / cv.getBoundingClientRect().width, dy = (e.clientY - D.y) * k;
  if (Math.abs(dy) > 6) D.moved = true;
  if (D.moved){
    MENU.scroll = Math.max(0, Math.min(mapMaxScroll(), D.s - dy));
    const now = performance.now(); D.pts.push({t: now, s: MENU.scroll});
    while (D.pts.length > 2 && now - D.pts[0].t > 100) D.pts.shift();
  }
});
// au relâché, la carte garde la vitesse du doigt et ralentit seule (dans drawMenu)
addEventListener('pointerup', () => {
  const D = MENU.drag; MENU.drag = null;
  if (!D || !D.moved || MENU.scene !== 'map') return;
  const now = performance.now(), a = D.pts[0], b = D.pts[D.pts.length-1];
  if (now - b.t > 80 || b.t - a.t < 10) return;   // doigt arrêté avant de lâcher : pas d'élan
  MENU.vel = Math.max(-5000, Math.min(5000, (b.s - a.s) / (b.t - a.t) * 1000));
});
function mapMaxScroll(){ return Math.max(0, mapLayout().height - (H - MAP_TOP)); }
function glideMap(dt){
  if (MENU.drag || !MENU.vel) return;
  const max = mapMaxScroll(), s = MENU.scroll + MENU.vel * dt;
  MENU.scroll = Math.max(0, Math.min(max, s));
  MENU.vel *= Math.exp(-dt * 2.6);
  if (s <= 0 || s >= max || Math.abs(MENU.vel) < 12 || MENU.gift || MENU.card || MENU.scene !== 'map') MENU.vel = 0;
}
// le tap de la carte part au relâché pour ne pas lancer un niveau en faisant défiler
const _menuTap = menuTap;
menuTap = function(x, y){
  if (MENU.scene === 'map' && y >= 50 && !MENU.gift && !MENU.card){ MENU.pendingTap = {x, y}; return; }
  _menuTap(x, y);
};
cv.addEventListener('pointerup', e => {
  const P = MENU.pendingTap; MENU.pendingTap = null;
  if (P && MENU.scene === 'map' && !(MENU.drag && MENU.drag.moved)) _menuTap(P.x, P.y);
}, true);
addEventListener('wheel', e => { if (MENU.scene === 'map' && !MENU.gift && !MENU.card){ const max = mapMaxScroll(); MENU.vel = 0; MENU.scroll = Math.max(0, Math.min(max, MENU.scroll + e.deltaY*0.5)); } });

// ---------- musique d'ambiance (jouée par le jeu) ----------
const music = (() => {
  let ac = null, gain = null, timer = null, step = 0, next = 0;
  const BPM = 96, SPB = 60 / BPM / 2;              // croches
  const SCALE = [0, 2, 5, 7, 9];                     // gamme pentatonique
  const MEL = [0,2,4,2, 3,2,1,0, 1,2,4,5, 4,2,3,1, 0,2,4,7, 6,4,3,2, 1,3,2,1, 0,-1,0,-1];
  const BASS = [0,0,3,3, 4,4,2,2];
  const hz = (deg, oct) => { const n = Math.floor(deg/5), d = ((deg%5)+5)%5; return 261.63 * Math.pow(2, (SCALE[d] + 12*(n+oct)) / 12); };
  function note(f, t, d, type, v){
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t+0.02); g.gain.exponentialRampToValueAtTime(0.001, t+d);
    o.connect(g).connect(gain); o.start(t); o.stop(t+d+0.05);
  }
  function tick(){
    while (next < ac.currentTime + 0.25){
      const m = MEL[step % MEL.length];
      if (m >= 0) note(hz(m, 0), next, SPB*1.8, 'triangle', 0.5);
      if (step % 4 === 0) note(hz(BASS[(step/4) % BASS.length], -1), next, SPB*3.6, 'sine', 0.6);
      if (step % 2 === 1) note(2400, next, 0.03, 'square', 0.05);
      next += SPB; step++;
    }
  }
  return {
    start(){
      if (ac) return;
      try { ac = AC = AC || new AudioContext(); } catch(e){ return; }
      gain = ac.createGain(); gain.connect(ac.destination);
      next = ac.currentTime + 0.1; this.apply();
      timer = setInterval(tick, 100);
    },
    apply(){ if (gain) gain.gain.value = SAVE.sound && SAVE.music ? 0.05 : 0; },
  };
})();
// les bruitages suivent aussi le bouton son
const _sfx = sfx;
sfx = function(kind){ if (SAVE.sound) _sfx(kind); };

// ---------- départ ----------
RESTO = restoOf(SAVE.level);
newLevel(Math.min(SAVE.level, RESTOS.length*PER_RESTO));
