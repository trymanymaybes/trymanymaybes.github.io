import {GIFEncoder, applyPalette, quantize} from './vendor/gifenc.mjs';

let gif, palette, size, fps, frames = 0;

self.addEventListener('message', ({data}) => {
  try {
    const {type, pixels} = data;
    if (type === 'begin') {
      ({size, fps} = data);
      if (![360, 540].includes(size) || ![10, 15].includes(fps)) throw new Error('Unsupported GIF size or frame rate.');
      frames = 0;
      gif = GIFEncoder();
      palette = quantize(new Uint8Array(pixels), 256);
      self.postMessage({type:'ready'});
    } else if (type === 'frame' && gif && frames < fps * 7) {
      const index = applyPalette(new Uint8Array(pixels), palette);
      const delay = 10 * (Math.round((frames + 1) * 100 / fps) - Math.round(frames * 100 / fps));
      const options = frames === 0 ? {delay, palette, repeat:0} : {delay};
      gif.writeFrame(index, size, size, options);
      self.postMessage({type:'frame', frames:++frames});
    } else if (type === 'finish' && gif && frames === fps * 7) {
      gif.finish();
      const result = gif.bytes();
      self.postMessage({type:'complete', buffer:result.buffer}, [result.buffer]);
      gif = null;
    } else {
      throw new Error('Unexpected GIF encoding request.');
    }
  } catch (error) {
    gif = null;
    self.postMessage({type:'error', message:error.message});
  }
});
