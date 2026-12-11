import qrcode from 'qrcode-generator';
import { el } from './OnlinePanel';

// A QR drawn on a canvas, black on white with its quiet zone, sized by its class's style.
export function drawQr(text: string, className: string): HTMLCanvasElement {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();
  const cell = 8;
  const margin = 4; // the quiet zone, in cells
  const canvas = el('canvas', className);
  canvas.width = canvas.height = (count + margin * 2) * cell;
  const context = canvas.getContext('2d');
  if (!context) return canvas;
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#000000';
  for (let row = 0; row < count; row++) {
    for (let column = 0; column < count; column++) {
      if (qr.isDark(row, column)) context.fillRect((column + margin) * cell, (row + margin) * cell, cell, cell);
    }
  }
  return canvas;
}
