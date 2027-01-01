// Pictures and canvases, on the page and in workers.

/**
 * Loads a picture and unpacks it beside the page. Fails when it isn't there.
 * What is see-through is multiplied in already, as the graphics chip wants it.
 * asStored: leave the color numbers as they are in the file. For pictures that hold measurements, like the sheets of depth.
 * @returns {Promise<ImageBitmap | HTMLImageElement>} an image in old browsers, where nothing is multiplied in
 */
export async function loadPicture(url, { asStored = false } = {}) {
  const answer = await fetch(url);
  if (!answer.ok) throw Error(url + ' ' + answer.status);
  const blob = await answer.blob();
  if (self.createImageBitmap)
    try {
      return await createImageBitmap(blob, {
        premultiplyAlpha: 'premultiply',
        ...(asStored && { colorSpaceConversion: 'none' }),
      });
    } catch {} // Safari before 15 doesn't know the options
  const image = new Image();
  image.src = URL.createObjectURL(blob);
  await image.decode();
  URL.revokeObjectURL(image.src);
  return image;
}

/** A canvas that isn't on the page. In a worker there is no page, and it is made without one. */
export const makeCanvas = (width, height) =>
  typeof document === 'undefined'
    ? new OffscreenCanvas(width, height)
    : Object.assign(document.createElement('canvas'), { width, height });

/** The same with what draws on it: [canvas, context]. readOften: its dots are read again and again, so it stays off the graphics chip. */
export function makeDrawing(width, height, readOften = false) {
  const canvas = makeCanvas(width, height);
  return [canvas, canvas.getContext('2d', { willReadFrequently: readOften })];
}
