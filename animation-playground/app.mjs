import {duration, keyframes as originalKeyframes, layers, masks as originalMasks, style as originalStyle} from './defaults.mjs';
import {makeRenderer} from './renderer.mjs';
import {validateKeyframes, validateMask, validatePng, validateStyle} from './validation.mjs';

const get = id => document.getElementById(id);
const status = get('status');
const editors = get('editors');
const stage = get('stage');
const stageContext = stage.getContext('2d', {alpha:false});
const maskPreview = get('mask-preview');
const layerPicker = get('layer');
const maskInput = get('mask-value');
const keyframeInput = get('keyframes');
const timeline = get('time');
const play = get('play');
const styleFields = Object.keys(originalStyle).map(get);
const sourceFiles = {
  illustration:new URL('./assets/illustration.png', import.meta.url),
  background:new URL('./assets/background.png', import.meta.url)
};
const originals = {};
const images = {};
const masks = {...originalMasks};
const cutouts = {};
let keyframes = originalKeyframes;
let style = originalStyle;
let renderer, animation = 0, version = 0, drawing = false, downloadUrl, exportJob;

const display = message => {status.textContent = message;};
const explain = error => display(error.message || 'Something went wrong.');
const showTime = time => {get('clock').value = time.toFixed(2) + ' s';};

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The browser could not read the image.'));
    image.src = source;
  });
}

async function localImage(blob) {
  const url = URL.createObjectURL(blob);
  try {return await loadImage(url);}
  finally {URL.revokeObjectURL(url);}
}

function maskCanvas(name) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 720;
  const context = canvas.getContext('2d');
  context.drawImage(images.illustration, 0, 0, 720, 720);
  context.globalCompositeOperation = 'destination-in';
  context.fill(new Path2D(masks[name]), 'evenodd');
  return canvas;
}

function refreshMaskPreview(layer) {
  const context = maskPreview.getContext('2d');
  context.clearRect(0, 0, 256, 256);
  context.drawImage(layer, 0, 0, 256, 256);
}

function makeCutout(name) {
  const layer = maskCanvas(name);
  cutouts[name] = layer.toDataURL('image/png');
  if (layerPicker.value === name) refreshMaskPreview(layer);
}

function clearDownload() {
  if (downloadUrl) URL.revokeObjectURL(downloadUrl);
  downloadUrl = null;
  get('download').removeAttribute('href');
  get('download-controls').hidden = true;
}

function refreshScene() {
  clearDownload();
  renderer = makeRenderer({...cutouts}, keyframes, style);
  queueFrame();
}

async function drawFrame(context, size, time, scene, background) {
  const svg = scene(time, size);
  const layer = await localImage(new Blob([svg], {type:'image/svg+xml'}));
  context.fillStyle = '#102531';
  context.fillRect(0, 0, size, size);
  context.drawImage(background, 0, 0, size, size);
  context.drawImage(layer, 0, 0, size, size);
}

async function queueFrame() {
  version++;
  if (!renderer || drawing) return;
  drawing = true;
  const request = version;
  const seconds = Number(timeline.value);
  showTime(seconds);
  try {
    await drawFrame(stageContext, stage.width, seconds, renderer, images.background);
  } catch (error) {
    stopPreview();
    explain(error);
  } finally {
    drawing = false;
  }
  if (request !== version) void queueFrame();
}

function stopPreview() {
  cancelAnimationFrame(animation);
  animation = 0;
  play.textContent = 'Play';
}

function previewFrom(time) {
  stopPreview();
  timeline.value = time;
  void queueFrame();
}

function togglePreview() {
  if (animation) {
    stopPreview();
    return;
  }
  const start = performance.now() - Number(timeline.value) * 1000;
  let lastFrame = -1;
  function tick(now) {
    const frame = Math.floor((now - start) * 15 / 1000) % (15 * duration);
    if (!drawing && frame !== lastFrame) {
      lastFrame = frame;
      timeline.value = frame / 15;
      void queueFrame();
    }
    animation = requestAnimationFrame(tick);
  }
  play.textContent = 'Pause';
  animation = requestAnimationFrame(tick);
}

function selectStep(focus = false) {
  const previousLinks = {'#layers':'#masks', '#render':'#timing'};
  const hash = previousLinks[location.hash] ?? location.hash;
  const steps = [...document.querySelectorAll('[data-editor]')];
  const selected = steps.find(step => '#' + step.id === hash);
  const active = selected ?? steps[0];
  if (selected && hash !== location.hash) {
    history.replaceState(null, '', hash);
  }
  for (const step of steps) step.hidden = step !== active;
  for (const item of document.querySelectorAll('.animation-steps a')) {
    if (item.hash === '#' + active.id) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');
  }
  if (selected && focus) active.querySelector('h2').focus();
}

function setLocked(locked) {
  editors.disabled = timeline.disabled = play.disabled = locked;
}

function handleEdit(id, action) {
  get(id).addEventListener('click', () => {
    try {action();}
    catch (error) {explain(error);}
  });
}

function bindArtwork(name) {
  const input = get(name + '-file');
  input.addEventListener('change', async () => {
    if (!input.files.length) return;
    stopPreview();
    setLocked(true);
    try {
      const next = await localImage(await validatePng(input.files[0]));
      images[name] = next;
      input.value = '';
      if (name === 'illustration') for (const layer of Object.keys(layers)) makeCutout(layer);
      refreshScene();
      display(name === 'illustration' ? 'Local illustration applied. Adjust the masks if needed.' : 'Local background applied.');
    } catch (error) {
      input.value = '';
      explain(error);
    } finally {setLocked(false);}
  });
}

function resetMaskEditor() {
  const name = layerPicker.value;
  maskInput.value = masks[name];
  refreshMaskPreview(maskCanvas(name));
}

function setStyleEditor() {
  for (const field of styleFields) field.value = style[field.id];
}

function setMotionEditor() {
  keyframeInput.value = '{\n' + Object.entries(keyframes).map(([name, rows]) =>
    '  "' + name + '": [\n' + rows.map(row => '    ' + JSON.stringify(row)).join(',\n') + '\n  ]'
  ).join(',\n') + '\n}';
}

function bindEditors() {
  for (const [name, label] of Object.entries(layers)) layerPicker.add(new Option(label, name));
  layerPicker.addEventListener('change', resetMaskEditor);
  handleEdit('apply-mask', () => {
    const name = layerPicker.value;
    masks[name] = validateMask(maskInput.value);
    makeCutout(name);
    refreshScene();
    display(layers[name] + ' mask applied.');
  });
  handleEdit('reset-mask', () => {
    const name = layerPicker.value;
    masks[name] = originalMasks[name];
    resetMaskEditor();
    makeCutout(name);
    refreshScene();
    display('Original mask restored.');
  });
  handleEdit('apply-motion', () => {
    keyframes = validateKeyframes(keyframeInput.value);
    refreshScene();
    previewFrom(.7);
    display('Flight keyframes applied.');
  });
  handleEdit('reset-motion', () => {
    keyframes = originalKeyframes;
    setMotionEditor();
    refreshScene();
    display('Original keyframes restored.');
  });
  handleEdit('apply-style', () => {
    style = validateStyle(Object.fromEntries(styleFields.map(field => [
      field.id, field.type === 'number' ? field.valueAsNumber : field.value
    ])));
    refreshScene();
    previewFrom(Math.min(6, Math.max(style.goldAt, style.tealAt, style.revealAt) + .25));
    display('Colours and timing applied.');
  });
  handleEdit('reset-style', () => {
    style = originalStyle;
    setStyleEditor();
    refreshScene();
    display('Original colours and timing restored.');
  });
  handleEdit('reset-art', () => {
    Object.assign(images, originals);
    for (const name of Object.keys(sourceFiles)) get(name + '-file').value = '';
    for (const name of Object.keys(layers)) makeCutout(name);
    refreshScene();
    display('Original artwork restored.');
  });
  for (const name of Object.keys(sourceFiles)) bindArtwork(name);
}

function workerRequest(worker, message, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    const ended = () => reject(signal.reason);
    signal.addEventListener('abort', ended, {once:true});
    const respond = callback => event => {
      signal.removeEventListener('abort', ended);
      callback(event);
    };
    worker.onmessage = respond(({data}) => {
      if (data.type === 'error') reject(new Error(data.message));
      else resolve(data);
    });
    worker.onerror = respond(() => reject(new Error('The GIF encoder could not start.')));
    worker.postMessage(message, message.pixels ? [message.pixels] : []);
  });
}

async function exportGif() {
  if (!renderer || exportJob) return;
  const size = Number(get('export-size').value), fps = Number(get('export-fps').value);
  const count = duration * fps;
  const scene = renderer, background = images.background;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d', {alpha:false, willReadFrequently:true});
  const progress = get('export-progress');
  const controller = new AbortController();
  exportJob = controller;
  const {signal} = controller;
  stopPreview();
  setLocked(true);
  clearDownload();
  progress.max = count;
  progress.value = 0;
  get('export-controls').hidden = false;
  display('Rendering your GIF in this tab…');
  let worker;

  async function pixels(time) {
    signal.throwIfAborted();
    await drawFrame(context, size, time, scene, background);
    return context.getImageData(0, 0, size, size).data.buffer;
  }

  try {
    worker = new Worker(new URL('./encoder.mjs', import.meta.url), {type:'module'});
    const sampleTime = Math.min(6, Math.max(style.goldAt, style.tealAt, style.revealAt) + .45);
    await workerRequest(worker, {type:'begin', size, fps, pixels:await pixels(sampleTime)}, signal);
    for (let frame = 0; frame < count; frame++) {
      await workerRequest(worker, {type:'frame', pixels:await pixels(frame / fps)}, signal);
      progress.value = frame + 1;
    }
    const {buffer} = await workerRequest(worker, {type:'finish'}, signal);
    downloadUrl = URL.createObjectURL(new Blob([buffer], {type:'image/gif'}));
    get('download').href = downloadUrl;
    get('download-controls').hidden = false;
    display('Your GIF is ready to download.');
    get('download').focus();
  } catch (error) {
    display(signal.aborted ? 'GIF export cancelled.' : error.message || 'GIF export failed.');
  } finally {
    worker?.terminate();
    exportJob = null;
    get('export-controls').hidden = true;
    setLocked(false);
  }
}

async function init() {
  const pairs = await Promise.all(Object.entries(sourceFiles).map(async ([name, path]) => [name, await loadImage(path)]));
  Object.assign(originals, Object.fromEntries(pairs));
  Object.assign(images, originals);
  bindEditors();
  resetMaskEditor();
  setMotionEditor();
  setStyleEditor();
  for (const name of Object.keys(layers)) makeCutout(name);
  refreshScene();
  setLocked(false);
  display('Ready to edit.');
}

selectStep();
window.addEventListener('hashchange', () => selectStep(true));
timeline.addEventListener('input', () => {
  stopPreview();
  void queueFrame();
});
play.addEventListener('click', togglePreview);
get('make-gif').addEventListener('click', () => void exportGif());
get('cancel-export').addEventListener('click', () => exportJob?.abort());
init().catch(explain);
