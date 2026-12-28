/** The near-black every sprite is outlined in. */
export const INK = '#1b1640';

/**
 * A tiny bitmap. The same drawing code paints to a canvas in the browser and
 * to SVG at build time, so cartridge labels and in-game sprites share one
 * source.
 */
export class Pix {
  readonly w: number;
  readonly h: number;
  private readonly cells: (string | null)[];

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.cells = new Array<string | null>(w * h).fill(null);
  }

  get(x: number, y: number): string | null {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.cells[y * this.w + x] ?? null;
  }

  set(x: number, y: number, color: string | null): this {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h)
      this.cells[y * this.w + x] = color;
    return this;
  }

  rect(x: number, y: number, w: number, h: number, color: string | null): this {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) this.set(i, j, color);
    return this;
  }

  /** Filled circle, tested at pixel centres so odd and even radii both look round. */
  disc(cx: number, cy: number, r: number, color: string | null): this {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++)
        if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r)
          this.set(x, y, color);
    return this;
  }

  line(x0: number, y0: number, x1: number, y1: number, color: string): this {
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let error = dx + dy;
    let x = x0;
    let y = y0;
    for (;;) {
      this.set(x, y, color);
      if (x === x1 && y === y1) break;
      const doubled = 2 * error;
      if (doubled >= dy) {
        error += dy;
        x += sx;
      }
      if (doubled <= dx) {
        error += dx;
        y += sy;
      }
    }
    return this;
  }

  /** Stamp rows of characters; "." is transparent, anything else looks up `palette`. */
  art(
    x: number,
    y: number,
    rows: readonly string[],
    palette: Record<string, string>,
  ): this {
    rows.forEach((row, j) => {
      if (row.length !== rows[0]!.length)
        throw new Error(`Pixel art row ${j} is ${row.length} wide: "${row}"`);
      [...row].forEach((char, i) => {
        if (char === '.') return;
        const color = palette[char];
        if (!color) throw new Error(`Pixel art uses unknown colour "${char}"`);
        this.set(x + i, y + j, color);
      });
    });
    return this;
  }

  /** Paint every transparent pixel that touches an opaque one. */
  outline(color: string): this {
    const edge: [number, number][] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++)
        if (
          !this.get(x, y) &&
          (this.get(x - 1, y) ||
            this.get(x + 1, y) ||
            this.get(x, y - 1) ||
            this.get(x, y + 1))
        )
          edge.push([x, y]);
    for (const [x, y] of edge) this.set(x, y, color);
    return this;
  }

  flipX(): Pix {
    const out = new Pix(this.w, this.h);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++)
        out.set(this.w - 1 - x, y, this.get(x, y));
    return out;
  }

  crop(x: number, y: number, w: number, h: number): Pix {
    const out = new Pix(w, h);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) out.set(i, j, this.get(x + i, y + j));
    return out;
  }

  /** Horizontal runs of one colour become one <rect>, which keeps the markup small. */
  toSvg(className = ''): string {
    let rects = '';
    for (let y = 0; y < this.h; y++) {
      let x = 0;
      while (x < this.w) {
        const color = this.get(x, y);
        let end = x + 1;
        while (end < this.w && this.get(end, y) === color) end++;
        if (color)
          rects += `<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${color}"/>`;
        x = end;
      }
    }
    return `<svg class="${className}" viewBox="0 0 ${this.w} ${this.h}" shape-rendering="crispEdges" aria-hidden="true" focusable="false">${rects}</svg>`;
  }

  paint(ctx: CanvasRenderingContext2D, dx = 0, dy = 0): void {
    for (let y = 0; y < this.h; y++) {
      let x = 0;
      while (x < this.w) {
        const color = this.get(x, y);
        let end = x + 1;
        while (end < this.w && this.get(end, y) === color) end++;
        if (color) {
          ctx.fillStyle = color;
          ctx.fillRect(dx + x, dy + y, end - x, 1);
        }
        x = end;
      }
    }
  }

  /** Pre-render once; drawImage of a canvas is far cheaper than repainting cells each frame. */
  toCanvas(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = this.w;
    canvas.height = this.h;
    this.paint(canvas.getContext('2d')!);
    return canvas;
  }
}
