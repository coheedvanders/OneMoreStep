import { Capacitor } from '@capacitor/core';
import { ADS } from '../config/adConfig';
import { AGE_KEY, bandFromYear, parseAgeBand, serializeAgeBand, setAgeBand, type AgeBand } from '../state/ageBand';

// The neutral age screen (GAME_DESIGN §13b), asked once, before any ad is requested. Neutral as
// Google Play's Families policy asks: an open year choice, nothing preselected, and no hint of
// which answer gives what. Plain HTML, as it comes before the game is made.
export async function askAgeOnce(): Promise<void> {
  // The dev server only: `?age` shows the screen in a browser to check it.
  const preview = import.meta.env.DEV && new URLSearchParams(window.location.search).has('age');
  if (!Capacitor.isNativePlatform() && !preview) return;
  let band: AgeBand | null = null;
  try {
    band = preview ? null : parseAgeBand(window.localStorage.getItem(AGE_KEY));
  } catch {
    // Blocked storage: ask.
  }
  if (!band) {
    band = bandFromYear(await askBirthYear(), new Date().getFullYear());
    try {
      window.localStorage.setItem(AGE_KEY, serializeAgeBand(band));
    } catch {
      // The answer holds for this session.
    }
  }
  setAgeBand(band);
}

function askBirthYear(): Promise<number> {
  const copy = ADS.ageScreen;
  const screen = document.createElement('div');
  screen.className = 'age-screen';
  const title = document.createElement('label');
  title.textContent = copy.title;
  title.htmlFor = 'age-year';
  const select = document.createElement('select');
  select.id = 'age-year';
  select.add(new Option(copy.year, '', true, true));
  select.options[0].disabled = true;
  const thisYear = new Date().getFullYear();
  for (let year = thisYear; year >= thisYear - copy.oldest; year--) select.add(new Option(String(year), String(year)));
  const go = document.createElement('button');
  go.type = 'button';
  go.textContent = copy.go;
  go.disabled = true;
  select.addEventListener('change', () => {
    go.disabled = !select.value;
  });
  screen.append(title, select, go);
  document.body.appendChild(screen);
  return new Promise((done) => {
    go.addEventListener('click', () => {
      screen.remove();
      done(Number(select.value));
    });
  });
}
