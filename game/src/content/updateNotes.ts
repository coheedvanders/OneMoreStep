// Reads game/content/update-notes.md for the menu's Update Notes (owner, 2026-11-04). Only what
// that file uses: a `## ` title starts a note, `- ` is a bullet, any other line is plain text, and
// everything before the first title isn't shown. The result only ever goes on screen as text.

export interface UpdateLine {
  bullet: boolean;
  text: string;
}

export interface UpdateNote {
  title: string;
  lines: UpdateLine[];
}

export function parseUpdateNotes(markdown: string): UpdateNote[] {
  const notes: UpdateNote[] = [];
  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.startsWith('## ')) notes.push({ title: line.slice(3).trim(), lines: [] });
    else if (line && notes.length > 0) {
      const bullet = line.startsWith('- ');
      notes[notes.length - 1].lines.push({ bullet, text: bullet ? line.slice(2).trim() : line });
    }
  }
  return notes;
}
