import { CUSTOM_CLIMBS } from '../config/customClimbConfig';
import { hexToHsl, hslToHex, randomLook, wordsOutline, type CardLook, type Hsl } from '../state/cardColors';
import { el } from './OnlinePanel';

// How a climb's card looks in the lists (owner, 2026-12-11): the card colour (the band under the
// name), the words, the border and a tint over the world's picture. Each from a few swatches or
// the player's own colour, mixed on three sliders (Android's web view has no colour dialog).
// SURPRISE ME picks a set that goes together. '' is the usual look. A preview shows the card.

export type { CardLook };

const STYLE = `
.card-look { display: flex; flex-direction: column; gap: 8px; }
.card-look .preview { position: relative; height: 96px; border-radius: 16px; border: 5px solid; overflow: hidden; background-size: cover; background-position: center; }
.card-look .preview i { position: absolute; inset: 0; }
.card-look .preview b { position: absolute; left: 0; right: 0; bottom: 0; padding: 6px 10px; font-style: normal; text-align: left; }
.card-look .swatches { display: flex; gap: 6px; }
.card-look .swatches button { flex: 1; min-width: 0; min-height: 34px; height: 34px; padding: 0; border-radius: 10px; border: 3px solid #fff; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.25); font-size: 14px; }
.card-look .swatches button.on { border-color: #e9a82b; box-shadow: 0 0 0 3px #e9a82b; }
.card-look .mixer { display: flex; flex-direction: column; gap: 10px; padding: 10px 12px; background: #f3e6cd; border-radius: 12px; }
.card-look .mixer[hidden] { display: none; }
.card-look .mixer label { display: flex; flex-direction: column; gap: 4px; font-size: 13px; font-weight: 700; }
.online-panel .card-look .mixer input { -webkit-appearance: none; appearance: none; width: 100%; min-height: 0; height: 22px; padding: 0; border: 2px solid #fff; border-radius: 11px; }
.card-look .mixer input::-webkit-slider-thumb { -webkit-appearance: none; width: 28px; height: 28px; border-radius: 50%; background: #fff; border: 4px solid #3f7a5a; }
`;

type Key = keyof CardLook;

export function cardLookPicker(picture: string, name: string, start: CardLook, onChange: (look: CardLook) => void): HTMLElement {
  if (!document.getElementById('card-look-style')) {
    const style = el('style', '', STYLE);
    style.id = 'card-look-style';
    document.head.append(style);
  }
  const copy = CUSTOM_CLIMBS.copy;
  const { cards, texts, borders, overlays, tint, plain, frame, words, mixFrom } = CUSTOM_CLIMBS.cardLook;
  const look = { ...start };
  const box = el('div', 'card-look');
  const preview = el('div', 'preview');
  preview.style.backgroundImage = `url("${picture}")`;
  const wash = el('i');
  const band = el('b', '', name);
  preview.append(wash, band);
  const change = () => {
    show();
    onChange({ ...look });
  };

  const surprise = el('button', 'plain', copy.lookRandom);
  surprise.type = 'button';
  box.append(preview, surprise);

  const rows = (
    [
      ['cardColor', cards, copy.lookCard, plain, '#fff6e6'],
      ['textColor', texts, copy.lookText, words, '#4a3a26'],
      ['borderColor', borders, copy.lookBorder, frame, '#4a3a26'],
      ['overlayColor', overlays, copy.lookOverlay, 'transparent', '#4a3a26'],
    ] as const
  ).map(([key, colors, title, none, noneInk]: readonly [Key, readonly string[], string, string, string]) => {
    const row = el('div', 'swatches');
    const button = (label: string, words: string, press: () => void) => {
      const b = el('button', '', words);
      b.type = 'button';
      b.setAttribute('aria-label', `${title} ${label}`);
      b.addEventListener('click', press);
      row.append(b);
      return b;
    };
    const presets = colors.map((color) => {
      const b = button(color || copy.lookNone, color ? '' : copy.lookNone, () => {
        look[key] = color;
        mixer.hidden = true;
        change();
      });
      b.style.background = color || none;
      if (!color) b.style.color = noneInk;
      return b;
    });

    // The player's own colour.
    const mixer = el('div', 'mixer');
    mixer.hidden = true;
    let mix: Hsl = { ...mixFrom };
    const sliders = (
      [
        ['h', 359, copy.mixHue],
        ['s', 100, copy.mixStrength],
        ['l', 100, copy.mixLight],
      ] as const
    ).map(([part, max, label]) => {
      const line = el('label', '', label);
      const input = el('input', '');
      input.type = 'range';
      input.min = '0';
      input.max = String(max);
      input.addEventListener('input', () => {
        mix = { ...mix, [part]: Number(input.value) };
        look[key] = hslToHex(mix);
        paint();
        change();
      });
      line.append(input);
      mixer.append(line);
      return { part, input };
    });
    // Each slider's track shows what moving it would give.
    const paint = () => {
      for (const { part, input } of sliders) {
        const stops = part === 'h' ? [0, 60, 120, 180, 240, 300, 359] : [0, 50, 100];
        input.style.background = `linear-gradient(to right, ${stops.map((value) => hslToHex({ ...mix, [part]: value })).join(', ')})`;
      }
    };
    const own = button(copy.lookCustom, copy.lookCustomMark, () => {
      mixer.hidden = !mixer.hidden;
      if (mixer.hidden) return;
      if (look[key]) mix = hexToHsl(look[key]);
      for (const { part, input } of sliders) input.value = String(mix[part]);
      paint();
    });

    box.append(el('div', 'small', title), row, mixer);
    return () => {
      presets.forEach((b, i) => b.classList.toggle('on', colors[i] === look[key]));
      // A colour that is not one of the swatches is the player's own.
      const mine = !colors.includes(look[key]);
      own.classList.toggle('on', mine);
      own.style.background = mine ? look[key] : '#fff';
    };
  });

  const show = () => {
    preview.style.borderColor = look.borderColor || look.cardColor || frame;
    band.style.background = `${look.cardColor || plain}cc`;
    band.style.color = look.textColor || words;
    band.style.textShadow = `0 0 3px ${wordsOutline(look.textColor || words)}`;
    wash.style.background = look.overlayColor || 'transparent';
    wash.style.opacity = String(tint);
    for (const mark of rows) mark();
  };
  surprise.addEventListener('click', () => {
    Object.assign(look, randomLook());
    for (const mixer of box.querySelectorAll<HTMLElement>('.mixer')) mixer.hidden = true;
    change();
  });
  show();
  return box;
}
