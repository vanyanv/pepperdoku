// Makes a picture ready for the graphics chip, next to the page: decoded, made smaller (w, h) if asked, and cut into strips. outfit-world.js is the one who asks.
// A picture made smaller on the page's own thread costs it 7 ms on a computer and 30 on a slow phone.
onmessage = async e => {
  const { id, blob, w, h, strip } = e.data;
  try {
    const i = await createImageBitmap(blob, {
        premultiplyAlpha: 'premultiply',
        ...(w && { resizeWidth: w, resizeHeight: h, resizeQuality: 'medium' }),
      }),
      strips = [],
      W = i.width,
      H = i.height;
    for (let y = 0; y < H; y += strip)
      strips.push(await createImageBitmap(i, 0, y, W, Math.min(strip, H - y), { premultiplyAlpha: 'premultiply' }));
    i.close();
    postMessage({ id, W, H, strips }, strips);
  } catch {
    postMessage({ id });
  }
};
