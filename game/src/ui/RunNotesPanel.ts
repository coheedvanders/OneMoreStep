import type Phaser from 'phaser';

// Dev-only notes for the random run (owner, 2026-10-23): while playing, open a note
// (Notes button or N), write about the floors in view ("#10 #11 too close"; it starts
// with the floor the pet stands on), and save it; the run pauses while the panel is
// open. "Copy report" puts the whole run on the clipboard: its seed and settings,
// every floor generated so far with its position, and the notes, ready to hand back
// for tuning. The last run's report is kept for the session, so a retry doesn't lose it.

export interface RunNote {
  floor: number | null; // the floor the pet stood on when the note was opened
  highest: number; // the run's floor (highest reached) at that moment
  timeMs: number; // run time at that moment
  text: string;
}

export interface RunNotesHandlers {
  // Pause the run and say where the pet is.
  open(): { floor: number | null; highest: number; timeMs: number };
  close(): void; // resume the run
  report(notes: readonly RunNote[]): string; // the full report, as text
}

let lastReport: string | null = null; // the previous run's report, kept across retries

const BUTTON = 'padding:6px 12px;border:0;border-radius:8px;background:rgba(63,122,90,.9);color:#fff;font:inherit;font-weight:600;';

export function mountRunNotes(scene: Phaser.Scene, handlers: RunNotesHandlers): { toggle(): void } {
  const notes: RunNote[] = [];
  let openAt: ReturnType<RunNotesHandlers['open']> | null = null;

  const root = document.createElement('div');
  root.style.cssText = 'font:13px/1.4 system-ui,sans-serif;color:#fff;';
  const notesButton = document.createElement('button');
  notesButton.style.cssText = `position:fixed;top:calc(max(8px,env(safe-area-inset-top)) + 96px);right:8px;z-index:10;${BUTTON}`;
  const panel = document.createElement('div');
  panel.style.cssText =
    // At the bottom, over the controls, so the floors being written about stay in view.
    'position:fixed;left:50%;bottom:max(8px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:11;width:min(92vw,420px);max-height:48vh;overflow:auto;' +
    'padding:12px;border-radius:12px;background:rgba(20,30,25,.94);box-shadow:0 6px 24px rgba(0,0,0,.4);display:none;';
  const title = document.createElement('div');
  title.style.cssText = 'font-weight:700;margin-bottom:6px;';
  const where = document.createElement('div');
  where.style.cssText = 'color:#cfe8d8;margin-bottom:6px;';
  const text = document.createElement('textarea');
  text.rows = 3;
  text.placeholder = '#10 #11 too close';
  text.style.cssText = 'width:100%;box-sizing:border-box;padding:6px;border-radius:6px;border:0;font:inherit;color:#222;';
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:8px 0;';
  const list = document.createElement('ol');
  list.style.cssText = 'margin:6px 0 0;padding-left:20px;color:#e8f3ec;';
  const fallback = document.createElement('textarea');
  fallback.readOnly = true;
  fallback.rows = 8;
  fallback.style.cssText = 'width:100%;box-sizing:border-box;margin-top:8px;font:11px monospace;display:none;';
  const hint = document.createElement('div');
  hint.style.cssText = 'color:#9fb8a8;font-size:11px;margin-top:6px;';
  hint.textContent = 'Ctrl+Enter saves the note, Esc closes. Floor numbers are shown on the platforms.';

  const button = (label: string, onClick: () => void) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = BUTTON;
    b.addEventListener('click', onClick);
    row.append(b);
    return b;
  };

  const renderList = () => {
    list.replaceChildren(
      ...notes.map((n) => {
        const li = document.createElement('li');
        li.textContent = `on #${n.floor ?? '-'}: ${n.text}`;
        return li;
      }),
    );
    notesButton.textContent = `Notes (N)${notes.length ? ` · ${notes.length}` : ''}`;
  };

  // Copy text to the clipboard; if the browser refuses, show it to copy by hand.
  const copy = (label: HTMLButtonElement, report: string, idle: string) => {
    const done = (ok: boolean) => {
      label.textContent = ok ? 'Copied' : 'Copy by hand below';
      if (!ok) {
        fallback.value = report;
        fallback.style.display = 'block';
        fallback.select();
      }
      setTimeout(() => (label.textContent = idle), 1500);
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(report).then(() => done(true), () => done(false));
    else done(false);
  };

  const keyboard = scene.input.keyboard;
  const open = () => {
    if (openAt) return;
    openAt = handlers.open();
    // Typing must not move the pet: the game's keys stop listening while the panel is open.
    if (keyboard) {
      keyboard.enabled = false;
      keyboard.disableGlobalCapture();
      keyboard.resetKeys();
    }
    title.textContent = 'Random run notes';
    where.textContent = `Standing on #${openAt.floor ?? '-'} · floor ${openAt.highest}`;
    text.value = openAt.floor !== null ? `#${openAt.floor} ` : '';
    fallback.style.display = 'none';
    panel.style.display = 'block';
    text.focus();
    text.setSelectionRange(text.value.length, text.value.length);
  };
  const close = () => {
    if (!openAt) return;
    openAt = null;
    panel.style.display = 'none';
    text.blur();
    if (keyboard) {
      keyboard.enabled = true;
      keyboard.enableGlobalCapture();
      keyboard.resetKeys();
    }
    handlers.close();
  };
  const save = () => {
    const value = text.value.trim();
    if (!openAt || !value) return;
    notes.push({ floor: openAt.floor, highest: openAt.highest, timeMs: Math.round(openAt.timeMs), text: value });
    lastReport = handlers.report(notes);
    renderList();
    text.value = openAt.floor !== null ? `#${openAt.floor} ` : '';
    text.focus();
  };

  button('Save note', save);
  const copyButton = button('Copy report', () => {
    const report = handlers.report(notes);
    lastReport = report;
    copy(copyButton, report, 'Copy report');
  });
  const previousButton = button('Copy last run', () => lastReport && copy(previousButton, lastReport, 'Copy last run'));
  button('Close', close);
  previousButton.style.display = lastReport ? '' : 'none';

  text.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save();
    e.stopPropagation();
  });
  notesButton.addEventListener('click', () => (openAt ? close() : open()));
  // Keep taps on the overlay from reaching the game canvas underneath.
  for (const type of ['pointerdown', 'touchstart', 'mousedown']) {
    root.addEventListener(type, (e) => e.stopPropagation());
  }

  panel.append(title, where, text, row, list, fallback, hint);
  root.append(notesButton, panel);
  renderList();
  document.body.append(root);
  // A run that ends keeps its report for the next one ("Copy last run").
  scene.events.once('shutdown', () => {
    lastReport = handlers.report(notes);
    if (openAt && keyboard) keyboard.enabled = true;
    root.remove();
  });
  return { toggle: () => (openAt ? close() : open()) };
}
