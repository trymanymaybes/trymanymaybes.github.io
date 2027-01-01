const demo = document.querySelector('.gif-demo');
const canvas = demo.querySelector('canvas');
const context = canvas.getContext('2d');
const slider = demo.querySelector('input');
const play = demo.querySelector('button');
const counter = demo.querySelector('output');
const fps = 20;
const duration = 7;
let frameRequest = 0;

function unit(value) {
  return Math.min(1, Math.max(0, value));
}

function ease(value) {
  const t = unit(value);
  return t * t * (3 - 2 * t);
}

function burst(time, start, x, y, color) {
  const age = (time - start) / 0.9;
  if (age < 0 || age >= 1) return;
  const radius = 3 + 35 * (1 - (1 - age) ** 2);
  context.globalAlpha = 1 - age;
  context.strokeStyle = color;
  context.lineWidth = 1.5;
  for (let spoke = 0; spoke < 14; spoke++) {
    const angle = spoke * Math.PI * 2 / 14;
    const inner = radius * 0.52;
    const drop = 12 * age ** 2;
    context.beginPath();
    context.moveTo(x + Math.cos(angle) * inner, y + Math.sin(angle) * inner + drop);
    context.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius + drop);
    context.stroke();
  }
  context.globalAlpha = 1;
}

function draw(frame) {
  const time = frame / fps;
  const progress = ease((time - 0.35) / 2.35) * (1 - ease((time - 5.85) / 1.15));
  context.fillStyle = '#102531';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = '#507873';
  context.setLineDash([4, 7]);
  context.beginPath();
  context.moveTo(60, 149);
  context.quadraticCurveTo(300, 2, 540, 149);
  context.stroke();
  context.setLineDash([]);

  burst(time, 1.75, 155, 59, '#f4bb62');
  burst(time, 1.99, 458, 66, '#84dfca');

  context.save();
  context.translate(60 + 480 * progress, 149 - 73.5 * 4 * progress * (1 - progress));
  context.rotate(Math.atan2(-294 * (1 - 2 * progress), 480));
  context.fillStyle = '#e8b260';
  context.fillRect(-25, -5, 43, 10);
  context.fillStyle = '#fce0aa';
  context.beginPath();
  context.moveTo(18, -5);
  context.lineTo(27, 0);
  context.lineTo(18, 5);
  context.fill();
  context.restore();

  slider.value = frame;
  counter.value = `${time.toFixed(2)} s · Frame ${frame + 1} of ${duration * fps}`;
}

function pause() {
  cancelAnimationFrame(frameRequest);
  frameRequest = 0;
  play.textContent = 'Play';
}

slider.addEventListener('input', () => {
  pause();
  draw(Number(slider.value));
});
play.addEventListener('click', () => {
  if (frameRequest) {
    pause();
    return;
  }
  const start = performance.now() - Number(slider.value) * 1000 / fps;
  function tick(now) {
    draw(Math.floor((now - start) * fps / 1000) % (duration * fps));
    frameRequest = requestAnimationFrame(tick);
  }
  play.textContent = 'Pause';
  frameRequest = requestAnimationFrame(tick);
});
draw(0);

const steps = [...document.querySelectorAll('[data-gif-step]')];
const stepLinks = [...document.querySelectorAll('.gif-step-nav a')];

function showStep(focus = false) {
  const selected = steps.find(step => '#' + step.id === location.hash);
  const active = selected ?? steps[0];
  for (const step of steps) step.hidden = step !== active;
  for (const link of stepLinks) {
    if (link.hash === '#' + active.id) link.setAttribute('aria-current', 'step');
    else link.removeAttribute('aria-current');
  }
  if (!active.contains(demo) && frameRequest) pause();
  if (selected && focus) selected.querySelector('h2').focus();
}

if (steps.length) {
  showStep();
  window.addEventListener('hashchange', () => showStep(true));
}
