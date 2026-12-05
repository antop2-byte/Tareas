// Agarramos el lienzo del HTML y su contexto 2D para poder pintar encima
const canvas = document.getElementById("ocean-canvas");
const ctx = canvas.getContext("2d");

// Botones y marcadores de texto que vamos a ir actualizando en vivo
const toggleCurrentBtn = document.getElementById("toggle-current-btn");
const spawnBurstBtn = document.getElementById("spawn-burst-btn");
const resetOceanBtn = document.getElementById("reset-ocean-btn");

const hudCount = document.getElementById("hud-count");
const hudMode = document.getElementById("hud-mode");
const hudPointer = document.getElementById("hud-pointer");

// Guardamos el ancho y alto del cuadro para controlar las orillas
const W = canvas.width;
const H = canvas.height;

// Estado de la corriente, arreglos de criaturas/ondas y reloj interno
let strongCurrent = false;
let entities = [];
let ripples = [];
let tick = 0;

// Aquí guardamos dónde anda tu cursor o tu dedo dentro del agua
const pointer = {
  x: W * 0.5,
  y: H * 0.5,
  active: false
};

// Fábrica inicial: arma las burbujas, los pececitos y las medusas del principio
function createInitialEntities() {
  const items = [];

  // 1. Burbujas brillantes que van subiendo y bailando de lado a lado
  for (let i = 0; i < 18; i++) {
    items.push({
      kind: "bubble",
      x: 70 + ((i * 59) % (W - 140)),
      y: 80 + ((i * 43) % (H - 120)),
      vx: ((i % 2 === 0 ? 1 : -1) * (0.4 + (i % 4) * 0.15)),
      vy: -(0.75 + (i % 5) * 0.22),
      r: 8 + (i % 5) * 4,
      angle: 0,
      vAngle: 0.02,
      alpha: 0.5 + (i % 4) * 0.12,
      phase: i * 0.65,
      tint: i % 3 === 0 ? "#ffd13b" : "#ffffff"
    });
  }

  // 2. Peces tropicales bien coloridos (coral, dorado, naranja y aguamarina)
  const fishColors = ["#ff5a5f", "#ffd13b", "#ff8e53", "#4ef2d8"];
  for (let i = 0; i < 7; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    items.push({
      kind: "fish",
      x: 150 + i * 115,
      y: 110 + (i % 3) * 120,
      vx: dir * (1.25 + (i % 3) * 0.35),
      vy: (i % 2 === 0 ? 0.55 : -0.55),
      scale: 0.85 + (i % 3) * 0.18,
      angle: 0,
      vAngle: 0,
      alpha: 0.96,
      phase: i * 1.1,
      color: fishColors[i % fishColors.length]
    });
  }

  // 3. Medusas luminosas que flotan y giran coquetamente
  for (let i = 0; i < 4; i++) {
    items.push({
      kind: "jelly",
      x: 220 + i * 180,
      y: 160 + (i % 2) * 150,
      vx: (i % 2 === 0 ? 0.65 : -0.65),
      vy: -0.5,
      r: 22 + (i % 2) * 6,
      angle: (i - 1.5) * 0.12,
      vAngle: 0.015,
      alpha: 0.82,
      phase: i * 1.4,
      color: i % 2 === 0 ? "#ff7aa2" : "#ffd13b"
    });
  }

  return items;
}

// Cada vez que das clic o sueltas cardumen, nacen 5 burbujas, 1 pez y una onda dorada
function addBurstAt(x, y) {
  for (let i = 0; i < 5; i++) {
    const spreadAngle = (Math.PI * 2 * i) / 5 + 0.2;
    entities.push({
      kind: "bubble",
      x,
      y,
      vx: Math.cos(spreadAngle) * 1.6,
      vy: Math.sin(spreadAngle) * 1.4 - 0.8,
      r: 7 + (i % 3) * 3,
      angle: spreadAngle,
      vAngle: 0.04,
      alpha: 0.9,
      phase: tick * 0.1 + i,
      tint: i % 2 === 0 ? "#ffd13b" : "#ffffff"
    });
  }

  const dir = Math.random() > 0.5 ? 1 : -1;
  entities.push({
    kind: "fish",
    x,
    y,
    vx: dir * 1.85,
    vy: (Math.random() - 0.5) * 1.4,
    scale: 0.95,
    angle: 0,
    vAngle: 0,
    alpha: 0.98,
    phase: tick * 0.1,
    color: Math.random() > 0.5 ? "#ff5a5f" : "#ffd13b"
  });

  // Si ya hay demasiados elementos, quitamos los más viejitos para que no se trabe
  if (entities.length > 44) {
    entities.splice(0, entities.length - 44);
  }

  ripples.push({
    x,
    y,
    radius: 8,
    alpha: 0.9
  });
}

// Aquí se calculan posiciones, rotaciones, transparencias y rebotes en los bordes
function updateEntities() {
  tick += 1;
  const speedMult = strongCurrent ? 1.85 : 1.0;

  for (const item of entities) {
    // Si tu puntero está adentro, empuja suavecito lo que tenga cerca
    if (pointer.active) {
      const dx = item.x - pointer.x;
      const dy = item.y - pointer.y;
      const dist = Math.hypot(dx, dy);
      const influenceRadius = 145;

      if (dist > 1 && dist < influenceRadius) {
        const force = ((influenceRadius - dist) / influenceRadius) * 0.28;
        item.vx += (dx / dist) * force;
        item.vy += (dy / dist) * force;
      }
    }

    // Movimiento y límites de las burbujas
    if (item.kind === "bubble") {
      item.x += (item.vx + Math.sin(tick * 0.04 + item.phase) * 0.45) * speedMult;
      item.y += item.vy * speedMult;
      item.angle += item.vAngle * speedMult;
      item.alpha = 0.45 + ((Math.sin(tick * 0.05 + item.phase) + 1) * 0.25);

      // Si llega hasta arriba, vuelve a salir por abajo como burbuja nueva
      if (item.y < -item.r * 2) {
        item.y = H + item.r;
        item.x = 30 + Math.random() * (W - 60);
      }
      if (item.x < item.r) {
        item.x = item.r;
        item.vx = Math.abs(item.vx);
      } else if (item.x > W - item.r) {
        item.x = W - item.r;
        item.vx = -Math.abs(item.vx);
      }
    } else if (item.kind === "fish") {
      // Movimiento de los peces en X e Y con meneo de nado
      item.x += item.vx * speedMult;
      item.y += (item.vy + Math.sin(tick * 0.05 + item.phase) * 0.45) * speedMult;

      // Topamos la velocidad para que naden sabroso pero sin volverse locos
      item.vx = Math.max(-3.6, Math.min(3.6, item.vx));
      item.vy = Math.max(-2.6, Math.min(2.6, item.vy));

      // Inclinación dinámica según si van subiendo o bajando
      const tilt = Math.atan2(item.vy, Math.abs(item.vx) || 1) * 0.65;
      item.angle = tilt + Math.sin(tick * 0.12 + item.phase) * 0.06;

      // Condicionales para que reboten en las 4 orillas del lienzo
      if (item.x < 45) {
        item.x = 45;
        item.vx = Math.abs(item.vx);
      } else if (item.x > W - 45) {
        item.x = W - 45;
        item.vx = -Math.abs(item.vx);
      }

      if (item.y < 42) {
        item.y = 42;
        item.vy = Math.abs(item.vy);
      } else if (item.y > H - 42) {
        item.y = H - 42;
        item.vy = -Math.abs(item.vy);
      }
    } else if (item.kind === "jelly") {
      // Pulso suave de medusa con cambio de ángulo y transparencia
      const pulse = Math.sin(tick * 0.045 + item.phase);
      item.x += (item.vx + Math.cos(tick * 0.025 + item.phase) * 0.35) * speedMult;
      item.y += (item.vy + pulse * 0.4) * speedMult;
      item.angle = pulse * 0.24;
      item.alpha = 0.65 + ((pulse + 1) * 0.17);

      if (item.x < item.r + 12) {
        item.x = item.r + 12;
        item.vx = Math.abs(item.vx);
      } else if (item.x > W - item.r - 12) {
        item.x = W - item.r - 12;
        item.vx = -Math.abs(item.vx);
      }

      if (item.y < item.r + 12) {
        item.y = item.r + 12;
        item.vy = Math.abs(item.vy);
      } else if (item.y > H - item.r - 12) {
        item.y = H - item.r - 12;
        item.vy = -Math.abs(item.vy);
      }
    }
  }

  // Las ondas del clic crecen y se van desvaneciendo hasta desaparecer
  for (let i = ripples.length - 1; i >= 0; i--) {
    ripples[i].radius += 2.6;
    ripples[i].alpha -= 0.022;
    if (ripples[i].alpha <= 0) {
      ripples.splice(i, 1);
    }
  }

  hudCount.textContent = `ELEMENTOS: ${entities.length}`;
}

// Pinta el fondo turquesa caribeño y los rayitos de sol cayendo al agua
function drawBackground() {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#38d6e7");
  grad.addColorStop(0.55, "#1599b5");
  grad.addColorStop(1, "#0b5c7a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  ctx.lineWidth = 1;
  for (let y = 65; y < H; y += 65) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Rayos de sol que brillan más dorado cuando prendes la corriente fuerte
  ctx.fillStyle = strongCurrent ? "rgba(255, 209, 59, 0.16)" : "rgba(255, 255, 255, 0.11)";
  ctx.beginPath();
  ctx.moveTo(150, 0);
  ctx.lineTo(350, 0);
  ctx.lineTo(540, H);
  ctx.lineTo(240, H);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(580, 0);
  ctx.lineTo(730, 0);
  ctx.lineTo(860, H);
  ctx.lineTo(660, H);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Dibuja cada burbujita con su contorno y su destello blanco
function drawBubble(item) {
  ctx.save();
  ctx.globalAlpha = Math.max(0.2, Math.min(1, item.alpha));
  ctx.translate(item.x, item.y);
  ctx.rotate(item.angle);

  ctx.beginPath();
  ctx.arc(0, 0, item.r, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = item.tint;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(-item.r * 0.32, -item.r * 0.32, item.r * 0.24, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  ctx.restore();
}

// Dibuja cada pececito mirando hacia donde nada, con sombra desplazada, cola y ojito
function drawFish(item) {
  ctx.save();
  ctx.globalAlpha = item.alpha;
  ctx.translate(item.x, item.y);
  ctx.rotate(item.angle);

  const facing = item.vx >= 0 ? 1 : -1;
  ctx.scale(facing * item.scale, item.scale);

  // Sombra desplazada bien gráfica
  ctx.fillStyle = "#08384b";
  ctx.beginPath();
  ctx.ellipse(3, 3, 24, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cuerpo tropical
  ctx.fillStyle = item.color;
  ctx.strokeStyle = "#0b2533";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Aleta de la cola
  ctx.beginPath();
  ctx.moveTo(-22, 0);
  ctx.lineTo(-36, -11);
  ctx.lineTo(-31, 0);
  ctx.lineTo(-36, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ojito expresivo
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(12, -2, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0b2533";
  ctx.beginPath();
  ctx.arc(13, -2, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// Dibuja las medusas con sus tentáculos bailando y su campana de color
function drawJelly(item) {
  ctx.save();
  ctx.globalAlpha = Math.max(0.25, Math.min(1, item.alpha));
  ctx.translate(item.x, item.y);
  ctx.rotate(item.angle);

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  for (let t = -1; t <= 1; t++) {
    const wave = Math.sin(tick * 0.08 + item.phase + t) * 7;
    ctx.beginPath();
    ctx.moveTo(t * 10, 4);
    ctx.quadraticCurveTo(t * 10 + wave, 18, t * 10 - wave * 0.6, 32);
    ctx.stroke();
  }

  ctx.fillStyle = item.color;
  ctx.strokeStyle = "#0b2533";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 4, item.r, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

// Dibuja los aritos dorados cuando haces clic en el agua
function drawRipples() {
  for (const r of ripples) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, r.alpha);
    ctx.strokeStyle = "#ffd13b";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// Junta todas las capas en orden: primero agua, luego ondas y encima las criaturas
function renderScene() {
  drawBackground();
  drawRipples();

  for (const item of entities) {
    if (item.kind === "bubble") drawBubble(item);
    else if (item.kind === "fish") drawFish(item);
    else if (item.kind === "jelly") drawJelly(item);
  }
}

// El bucle infinito con requestAnimationFrame para que todo fluya sin parar
function loop() {
  updateEntities();
  renderScene();
  requestAnimationFrame(loop);
}

// Convierte la posición real de tu mouse/dedo a las medidas exactas del canvas
function getCanvasCoordinates(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((evt.clientX - rect.left) / rect.width) * W,
    y: ((evt.clientY - rect.top) / rect.height) * H
  };
}

// Eventos del puntero y de los botones para que todo responda al toque
canvas.addEventListener("pointermove", (evt) => {
  const pos = getCanvasCoordinates(evt);
  pointer.x = pos.x;
  pointer.y = pos.y;
  pointer.active = true;
  hudPointer.textContent = `CORRIENTE: X=${Math.round(pos.x)} Y=${Math.round(pos.y)}`;
});

canvas.addEventListener("pointerleave", () => {
  pointer.active = false;
  hudPointer.textContent = "CORRIENTE: EN ESPERA";
});

canvas.addEventListener("pointerdown", (evt) => {
  const pos = getCanvasCoordinates(evt);
  pointer.x = pos.x;
  pointer.y = pos.y;
  pointer.active = true;
  addBurstAt(pos.x, pos.y);
});

toggleCurrentBtn.addEventListener("click", () => {
  strongCurrent = !strongCurrent;
  toggleCurrentBtn.textContent = strongCurrent ? "CORRIENTE: FUERTE" : "CORRIENTE: NORMAL";
  hudMode.textContent = strongCurrent ? "MODO: FIESTA DE ARRECIFE" : "MODO: BAJO EL MAR";
});

spawnBurstBtn.addEventListener("click", () => {
  addBurstAt(W * 0.5 + (Math.random() - 0.5) * 240, H * 0.5 + (Math.random() - 0.5) * 140);
});

resetOceanBtn.addEventListener("click", () => {
  strongCurrent = false;
  ripples = [];
  entities = createInitialEntities();
  toggleCurrentBtn.textContent = "CORRIENTE: NORMAL";
  hudMode.textContent = "MODO: BAJO EL MAR";
});

// Arrancamos el mar y echamos a andar la animación
entities = createInitialEntities();
loop();