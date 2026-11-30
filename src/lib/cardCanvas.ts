// Один холст служит превью и исходником PNG: экспорт совпадает с тем, что видит человек.
import { frame, type Card } from './cards';
import { palette } from './coat';
import { draw, SIZE } from './sprite';

const WIDTH = 900;
const PAD = 48;
const INK = '#3b2a1e';
const TEXT = '#2e2219';
const MUTED = '#76665a';
const ACCENT = '#a85a26';
const FONT = '"Segoe UI", system-ui, sans-serif';
const PIXEL = '"Cascadia Mono", Consolas, "Lucida Console", monospace';

/** Переносит даже одно очень длинное имя, без обрезки и уменьшения до нечитаемого размера. */
export function lines(ctx: Pick<CanvasRenderingContext2D, 'measureText'>, text: string, width: number): string[] {
  const out: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      if (line && ctx.measureText(`${line} ${word}`).width > width) { out.push(line); line = ''; }
      for (const ch of word) {
        if (ctx.measureText(line + ch).width > width && line) { out.push(line); line = ''; }
        line += ch;
      }
      line += ' ';
    }
    out.push(line.trim());
  }
  return out;
}

interface Text { text: string[]; x: number; y: number; size: number; step: number; color: string; bold: boolean }

export function render(canvas: HTMLCanvasElement, card: Card): void {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas unavailable');
  const ctx: CanvasRenderingContext2D = context;
  const texts: Text[] = [];
  function text(value: string, x: number, y: number, width: number, size: number, color = TEXT, bold = false): number {
    ctx.font = `${bold ? '700' : '400'} ${size}px ${bold ? PIXEL : FONT}`;
    const wrapped = lines(ctx, value, width);
    const step = Math.ceil(size * 1.4);
    texts.push({ text: wrapped, x, y, size, step, color, bold });
    return y + wrapped.length * step;
  }
  let y = text('DESKPARTNER', PAD, 42, WIDTH - PAD * 2, 20, ACCENT, true) + 24;
  const petY = y;
  y = text(card.title, 302, y, WIDTH - 302 - PAD, 40, TEXT, true) + 12;
  y = text(card.subtitle, 302, y, WIDTH - 302 - PAD, 23, MUTED) + 24;
  y = Math.max(y, petY + 224);
  if (card.title !== card.pet.name && card.pet.name) y = text(card.pet.name, PAD, y, WIDTH - PAD * 2, 26, ACCENT, true) + 20;
  if (card.body) y = text(card.body, PAD, y, WIDTH - PAD * 2, 28) + 32;
  const boxes: { x: number; y: number; height: number }[] = [];
  const gap = 24;
  const col = (WIDTH - PAD * 2 - gap) / 2;
  for (let i = 0; i < card.rows.length; i += 2) {
    let bottom = y;
    const rowBoxes: { x: number; y: number; height: number }[] = [];
    for (let j = 0; j < 2 && i + j < card.rows.length; j++) {
      const r = card.rows[i + j], x = PAD + j * (col + gap);
      const start = text(r.label, x + 18, y + 18, col - 36, 20, MUTED);
      const end = text(r.value, x + 18, start + 8, col - 36, 29, TEXT, true) + 20;
      bottom = Math.max(bottom, end);
      rowBoxes.push({ x, y, height: 0 });
    }
    boxes.push(...rowBoxes.map((b) => ({ ...b, height: bottom - y })));
    y = bottom + gap;
  }
  y += 14;
  y = text(card.note, PAD, y, WIDTH - PAD * 2, 20, MUTED) + 36;
  canvas.width = WIDTH;
  canvas.height = y + 22;
  ctx.fillStyle = '#faf8f5'; ctx.fillRect(0, 0, WIDTH, canvas.height);
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeRect(12, 12, WIDTH - 24, canvas.height - 24);
  ctx.fillStyle = '#fffdf9';
  for (const b of boxes) {
    ctx.fillRect(b.x, b.y, col, b.height);
    ctx.strokeStyle = '#e2d4c4'; ctx.lineWidth = 2; ctx.strokeRect(b.x, b.y, col, b.height);
  }
  const small = document.createElement('canvas'); small.width = SIZE; small.height = SIZE;
  const smallCtx = small.getContext('2d');
  if (!smallCtx) throw new Error('Canvas unavailable');
  draw(smallCtx, frame(card.pet), palette(card.pet.breed));
  ctx.imageSmoothingEnabled = false; ctx.drawImage(small, PAD, petY - 14, SIZE * 7, SIZE * 7);
  ctx.textBaseline = 'top';
  for (const item of texts) {
    ctx.font = `${item.bold ? '700' : '400'} ${item.size}px ${item.bold ? PIXEL : FONT}`;
    ctx.fillStyle = item.color;
    item.text.forEach((line, n) => ctx.fillText(line.trim(), item.x, item.y + n * item.step));
  }
}

export async function png(canvas: HTMLCanvasElement): Promise<number[]> {
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => b ? resolve(b) : reject(new Error('PNG unavailable')), 'image/png'));
  return Array.from(new Uint8Array(await blob.arrayBuffer()));
}
