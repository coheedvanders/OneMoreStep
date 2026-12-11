// The few line icons the app uses, drawn as SVG in code: nothing loads from elsewhere.
const PATHS = {
  reports: ['M5 21 V4', 'M5 4 h11 l-2 4 2 4 H5'],
  issues: ['M4 5 h16 v11 H9 l-5 4 z'],
  climbs: ['M3 20 l6 -11 4 6 3 -5 5 10 z'],
  player: ['M12 12 a4 4 0 1 0 0 -8 a4 4 0 0 0 0 8 z', 'M4 21 a8 7 0 0 1 16 0'],
  settings: ['M4 7 h9 M17 7 h3', 'M4 17 h3 M11 17 h9', 'M15 5 v4', 'M9 15 v4'],
  refresh: ['M20 11 a8 8 0 1 0 -2 6', 'M20 5 v6 h-6'],
};

export type IconName = keyof typeof PATHS;

export function icon(name: IconName): SVGSVGElement {
  const space = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(space, 'svg');
  for (const [key, value] of [['viewBox', '0 0 24 24'], ['class', 'icon'], ['aria-hidden', 'true']] as const) svg.setAttribute(key, value);
  for (const d of PATHS[name]) {
    const path = document.createElementNS(space, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}
