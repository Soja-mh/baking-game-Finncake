const kitchen = document.getElementById('kitchen');
const leftIngredients = document.querySelectorAll('#leftPanel #ingredients img');
const ingredientsBar = document.querySelectorAll('#ingredientsBar img');
const shelfToppings = document.querySelectorAll('#toppings img');
const bakeBtn = document.getElementById('bakeBtn');
const overlay = document.getElementById('overlay');
const stage = document.getElementById('stage');
const bowl = document.getElementById('bowl');
const mixer = document.getElementById('mixer');
const downloadBtn = document.getElementById('downloadBtn');
const recipeListEl = document.getElementById('recipeList');
const emojiPanel = document.querySelector('.emojiList');
const emojiButtons = document.querySelectorAll('.emoji-btn');
let plateMode = false; // false: mm try it state; true: plate placement ready

// 配方：文件名 -> 需要数量
const recipeSpec = {
  egg: 1,
  sugar: 2,
  flour: 1,
  butter: 1
};

const currentCounts = {};
Object.keys(recipeSpec).forEach(k => currentCounts[k] = 0);

let mixed = false;

function shortNameFromSrc(src) {
  const parts = src.split('/');
  const file = parts[parts.length - 1];
  return file.split('.')[0].toLowerCase();
}

// 渲染配方面板
function renderRecipe() {
  recipeListEl.innerHTML = '';
  Object.keys(recipeSpec).forEach(name => {
    const li = document.createElement('li');
    li.dataset.name = name;
    const need = recipeSpec[name];
    const got = currentCounts[name] || 0;
    li.innerHTML = `<strong>${name}:</strong> ${'🧁'.repeat(got)}${'<span style="opacity:.3">' + '🧁'.repeat(Math.max(0, need - got)) + '</span>'}`;
    recipeListEl.appendChild(li);
  });
}

renderRecipe();

// 把材料图片在厨房里散开（创建多个装饰用的副本）
// 左侧材料为有序列表，点击添加到碗中（带飞行动画）
function prepareLeftIngredients() {
  // only use left panel ingredients (vertical list)
  leftIngredients.forEach(img => {
    img.style.cursor = 'pointer';
    img.addEventListener('click', onPickupIngredient);
    img.dataset.name = img.dataset.name || shortNameFromSrc(img.src);
  });
}

// remove any scattered-ingredient nodes if present
function clearScattered() {
  document.querySelectorAll('.scattered-ingredient').forEach(n => n.remove());
}

function onPickupIngredient(e) {
  const img = e.currentTarget;
  const name = img.dataset.name;
  // create a flying clone to bowl
  const fly = img.cloneNode();
  fly.style.position = 'absolute';
  fly.style.width = img.getBoundingClientRect().width + 'px';
  const rect = img.getBoundingClientRect();
  const kr = kitchen.getBoundingClientRect();
  fly.style.left = rect.left - kr.left + 'px';
  fly.style.top = rect.top - kr.top + 'px';
  fly.style.transition = 'all 700ms ease-in-out';
  fly.style.zIndex = 999;
  kitchen.appendChild(fly);

  // compute bowl center
  const bowlRect = bowl.getBoundingClientRect();
  const targetX = bowlRect.left - kr.left + bowlRect.width / 2 - 16;
  const targetY = bowlRect.top - kr.top + bowlRect.height / 2 - 16;

  requestAnimationFrame(() => {
    fly.style.left = targetX + 'px';
    fly.style.top = targetY + 'px';
    fly.style.transform = 'scale(.4)';
    fly.style.opacity = '0.6';
  });

  setTimeout(() => {
    fly.remove();
    // 增加计数并更新配方显示
    currentCounts[name] = (currentCounts[name] || 0) + 1;
    renderRecipe();
    checkEnableBake();
  }, 700);
}

// 搅拌动作
mixer.addEventListener('click', () => {
  mixer.classList.add('mixing');
  setTimeout(() => {
    mixer.classList.remove('mixing');
    mixed = true;
    checkEnableBake();
    mixer.textContent = '✅';
  }, 1400);
});

function checkEnableBake() {
  const ok = Object.keys(recipeSpec).every(k => (currentCounts[k] || 0) >= recipeSpec[k]);
  bakeBtn.disabled = !(ok && mixed);
}

// 烘焙
bakeBtn.addEventListener('click', () => {
  overlay.style.display = 'flex';
  overlay.querySelector('.bar div').style.width = '0';
  // restart animation
  overlay.querySelector('.bar div').style.animation = 'none';
  // force reflow
  void overlay.offsetWidth;
  overlay.querySelector('.bar div').style.animation = 'load 4s linear forwards';
  setTimeout(() => {
    overlay.style.display = 'none';
    // show cake base
    const cake = document.createElement('img');
    cake.id = 'cake';
    cake.src = 'img/finncake_base.png';
    cake.style.position = 'absolute';
    cake.style.width = '260px';
    cake.style.left = 'calc(50% - 130px)';
    cake.style.bottom = '20px';
    bowl.style.display = 'none';
    stage.appendChild(cake);
    // reveal toppings shelf (they are already visible on right)
    enableShelfDrag();
  }, 4200);
});

// 启用右侧 shelf 的拖拽
function enableShelfDrag() {
  document.querySelectorAll('#toppings img').forEach(img => {
    img.draggable = true;
    img.ondragstart = e => {
      e.dataTransfer.setData('application/json', JSON.stringify({type: 'img', src: img.src}));
    };
    // 点击直接放到蛋糕中央
    img.addEventListener('click', () => {
      const cake = document.getElementById('cake');
      if (!cake) return;
      const rect = stage.getBoundingClientRect();
      const x = rect.width / 2;
      const y = rect.height / 2;
      const el = document.createElement('img');
      el.src = img.src;
      el.className = 'topping';
      el.style.left = (x - 42) + 'px';
      el.style.top = (y - 42) + 'px';
      makeElementDraggable(el);
      stage.appendChild(el);
    });
  });
}

// stage 接受放置
stage.addEventListener('dragover', e => e.preventDefault());
stage.addEventListener('drop', e => {
  e.preventDefault();
  const data = e.dataTransfer.getData('application/json');
  let info;
  try { info = JSON.parse(data); } catch (err) { info = null; }
  const rect = stage.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  if (info && info.type === 'img') {
    const el = document.createElement('img');
    el.src = info.src;
    el.className = 'topping';
    el.style.left = (x - 24) + 'px';
    el.style.top = (y - 24) + 'px';
    makeElementDraggable(el);
    stage.appendChild(el);
  }
});

// Emoji: clicking left-side emoji creates a draggable, scalable emoji placed on the cake (no filter)
emojiButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    const ch = btn.textContent.trim();
    if (!ch) return;
    // create emoji element, place near cake center (or stage center if no cake yet)
    const el = document.createElement('div');
    el.className = 'draggable-emoji';
    el.textContent = ch;
    const cake = document.getElementById('cake');
    const rect = (cake || stage).getBoundingClientRect();
    const sr = stage.getBoundingClientRect();
    const left = (rect.left - sr.left) + rect.width / 2 - 32;
    const top = (rect.top - sr.top) + rect.height / 2 - 32;
    el.style.left = left + 'px';
    el.style.top = top + 'px';
    makeElementDraggable(el);
    stage.appendChild(el);
  });
});

// 简单的拖拽 + 缩放支持
function makeElementDraggable(el) {
  el.style.position = 'absolute';
  el.style.touchAction = 'none';
  el.style.transformOrigin = '50% 50%';

  // pointer-based drag + multi-touch pinch-to-zoom
  const activePointers = new Map();
  let isDragging = false;
  let startPointerX = 0, startPointerY = 0;
  let startElemLeft = 0, startElemTop = 0;
  let initialPinchDistance = 0;
  let startScale = 1;
  if (!el._scale) el._scale = 1;

  function getDistance(p1, p2) {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    return Math.hypot(dx, dy);
  }

  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1) {
      // start single-finger drag
      const pr = stage.getBoundingClientRect();
      const rect = el.getBoundingClientRect();
      startPointerX = e.clientX;
      startPointerY = e.clientY;
      startElemLeft = rect.left - pr.left;
      startElemTop = rect.top - pr.top;
      isDragging = true;
    } else if (activePointers.size === 2) {
      // start pinch
      const pts = Array.from(activePointers.values());
      initialPinchDistance = getDistance(pts[0], pts[1]);
      startScale = el._scale || 1;
      isDragging = false;
    }
  });

  window.addEventListener('pointermove', e => {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1 && isDragging) {
      const p = activePointers.values().next().value;
      const dx = p.x - startPointerX;
      const dy = p.y - startPointerY;
      el.style.left = (startElemLeft + dx) + 'px';
      el.style.top = (startElemTop + dy) + 'px';
    }

    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = getDistance(pts[0], pts[1]);
      if (initialPinchDistance > 0) {
        let factor = dist / initialPinchDistance;
        let newScale = startScale * factor;
        newScale = Math.min(Math.max(newScale, 0.3), 4);
        el._scale = newScale;
        el.style.transform = `scale(${newScale})`;
      }
    }
  });

  window.addEventListener('pointerup', e => {
    if (activePointers.has(e.pointerId)) activePointers.delete(e.pointerId);
    if (activePointers.size === 0) {
      isDragging = false;
      initialPinchDistance = 0;
    }
  });

  // wheel to scale (desktop)
  el.addEventListener('wheel', ev => {
    ev.preventDefault();
    let s = el._scale || 1;
    s += ev.deltaY * -0.0015;
    s = Math.min(Math.max(s, 0.3), 4);
    el._scale = s;
    el.style.transform = `scale(${s})`;
  });
}

// 初始化：准备左侧材料和 toppings 拖拽
prepareLeftIngredients();
enableShelfDrag();
clearScattered();

// 下载：临时把舞台背景替换为盘子底图，使蛋糕看起来置于盘中，然后导出透明 PNG
downloadBtn.onclick = async () => {
  const plateUrl = "img/Here%20you%20are.jpg"; // encoded filename
  const cake = document.getElementById('cake');
  // step 1: create a composed transparent image of cake + toppings + emojis
  if (!plateMode) {
    // produce a cropped canvas of the cake area
    if (!cake) return;
    const stageRect = stage.getBoundingClientRect();
    const cakeRect = cake.getBoundingClientRect();
    // render the whole stage to get positions
    const full = await html2canvas(stage, { backgroundColor: null, useCORS: true, scale: 2 });
    // crop to cakeRect relative to stage
    const scale = full.width / stageRect.width;
    const sx = Math.round((cakeRect.left - stageRect.left) * scale);
    const sy = Math.round((cakeRect.top - stageRect.top) * scale);
    const sw = Math.round(cakeRect.width * scale);
    const sh = Math.round(cakeRect.height * scale);
    const cropped = document.createElement('canvas');
    cropped.width = sw;
    cropped.height = sh;
    const ctx = cropped.getContext('2d');
    ctx.drawImage(full, sx, sy, sw, sh, 0, 0, sw, sh);
    const dataUrl = cropped.toDataURL('image/png');

    // create final merged cake image element
    const final = document.createElement('img');
    final.id = 'finalCake';
    final.src = dataUrl;
    final.style.position = 'absolute';
    final.style.left = (stage.clientWidth / 2 - sw / 2 / 2) + 'px';
    final.style.top = (stage.clientHeight / 2 - sh / 2) + 'px';
    final.style.width = (sw / 2) + 'px';
    final.style.zIndex = 80;
    // hide original cake and toppings/emojis
    document.querySelectorAll('.topping, .draggable-emoji, #cake').forEach(n => n.style.visibility = 'hidden');
    stage.appendChild(final);
    makeElementDraggable(final);
    plateMode = true;
    downloadBtn.textContent = 'Download Final';
    // set plate background so user can place final image
    stage.style.backgroundImage = `url('${plateUrl}')`;
    stage.style.backgroundSize = 'contain';
    stage.style.backgroundRepeat = 'no-repeat';
    stage.style.backgroundPosition = 'center bottom';
    bowl.style.visibility = 'hidden';
    return;
  }

  // step 2: user has placed finalCake on plate; export stage (plate + finalCake)
  const prevBgImage = stage.style.backgroundImage;
  const prevBgColor = stage.style.backgroundColor;
  try {
    const canvas = await html2canvas(stage, { backgroundColor: null, useCORS: true, scale: 2 });
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = 'finncake.png';
    a.click();
  } finally {
    // restore UI: remove finalCake and show originals
    const final = document.getElementById('finalCake');
    if (final) final.remove();
    document.querySelectorAll('.topping, .draggable-emoji, #cake').forEach(n => n.style.visibility = 'visible');
    stage.style.backgroundImage = prevBgImage;
    stage.style.backgroundColor = prevBgColor;
    bowl.style.visibility = 'visible';
    plateMode = false;
    downloadBtn.textContent = 'mm, try it!';
  }
};

// Start screen behavior: play looped audio (attempt) and wait for user to start
const startScreen = document.getElementById('startScreen');
const startBtn = document.getElementById('startBtn');
let startAudio = document.getElementById('startAudio');
if (startAudio) startAudio.volume = 0.6;

// attempt autoplay with fallbacks for common filename variants
async function tryAutoplay() {
  // try HTTP-accessible paths (absolute filesystem path won't be fetchable from browser)
  const candidates = ['/Start.bgm.MP3', 'Start.bgm.MP3', 'img/Start.bgm.MP3', 'img/Start.bgm.mp3', 'img/start.bgm.mp3'];
  if (startAudio) {
    try { await startAudio.play(); return; } catch(e) {}
  }
  for (const c of candidates) {
    try {
      const a = new Audio(c);
      a.loop = true;
      a.volume = 0.6;
      await a.play();
      startAudio = a;
      return;
    } catch (err) {
      // continue trying next candidate
    }
  }
}

tryAutoplay();

startBtn && startBtn.addEventListener('click', () => {
  // on user gesture, try to play audio (some browsers block autoplay)
  if (startAudio) {
    try { startAudio.play().catch(() => {}); } catch(e){}
  }
  if (startScreen) startScreen.style.display = 'none';
});