/** Keeps chosen shapes in front of glows painted later: `capture` before the glows, `restore` after. */
export class FrontLayer {
  private snap = document.createElement('canvas');
  private mask = document.createElement('canvas');
  private box = { x: 0, y: 0, w: 0, h: 0 };

  /** `spots` are in the context's current coordinates, each with how far its shape reaches. */
  capture(main: CanvasRenderingContext2D, spots: { x: number; y: number; r: number }[]) {
    const tf = main.getTransform();
    const { width, height } = main.canvas;
    const at = spots.map((s) => {
      const { x, y } = tf.transformPoint(s);
      return { x, y, r: s.r * tf.a };
    });
    const x = Math.max(0, Math.floor(Math.min(...at.map((p) => p.x - p.r))));
    const y = Math.max(0, Math.floor(Math.min(...at.map((p) => p.y - p.r))));
    const w = Math.min(width, Math.ceil(Math.max(...at.map((p) => p.x + p.r)))) - x;
    const h = Math.min(height, Math.ceil(Math.max(...at.map((p) => p.y + p.r)))) - y;
    this.box = { x, y, w: Math.max(0, w), h: Math.max(0, h) };
    if (!this.box.w || !this.box.h) return;
    this.snap.width = this.mask.width = this.box.w;
    this.snap.height = this.mask.height = this.box.h;
    this.snap.getContext('2d')!.drawImage(main.canvas, x, y, w, h, 0, 0, w, h);
  }

  /** `shade` is a full-screen layer to lay over the shapes only. */
  restore(main: CanvasRenderingContext2D, draw: (c: CanvasRenderingContext2D) => void, shade?: CanvasImageSource) {
    const { x, y, w, h } = this.box;
    if (!w || !h) return;
    const tf = main.getTransform();
    const c = this.mask.getContext('2d')!;
    c.setTransform(tf.a, tf.b, tf.c, tf.d, tf.e - x, tf.f - y);
    draw(c);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.drawImage(this.snap, 0, 0);
    if (shade) {
      c.globalCompositeOperation = 'source-atop';
      c.drawImage(shade, -x, -y, main.canvas.width, main.canvas.height);
    }
    main.save();
    main.setTransform(1, 0, 0, 1, 0, 0);
    main.drawImage(this.mask, x, y);
    main.restore();
  }
}
