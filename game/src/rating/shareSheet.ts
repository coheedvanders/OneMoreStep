// Opening the share sheet with the card's picture, and without it where a file can't be
// shared (GAME_DESIGN §2 "Rating and sharing"). No imports, so it can be unit-tested
// (tests/shareSheet.test.ts).

export interface SharePayload {
  text: string;
  dialogTitle: string;
  files?: string[];
}

export type Send = (payload: SharePayload) => Promise<{ activityType?: string }>;

// Errors that come from a sheet that has already been up, which must not open again: closed
// ("Share canceled"), an app picked that then failed (iOS, "Error sharing item"), and one
// still open ("in progress").
const sheetWasShown = (error: unknown): boolean => /cancel|error sharing item|in progress/i.test(error instanceof Error ? error.message : String(error));

// The picture, or null when it fails or takes longer than `limitMs`.
function within(picture: () => Promise<string | null>, limitMs: number): Promise<string | null> {
  return new Promise((done) => {
    const timer = setTimeout(() => done(null), limitMs);
    const finish = (file: string | null) => {
      clearTimeout(timer);
      done(file);
    };
    picture().then(finish, () => finish(null));
  });
}

// Resolves with what the sheet answered; rejects when it was closed or couldn't open.
// `picture` gives the card's file, or null; a picture that fails or is slow never stops the words.
export async function sendShare(send: Send, text: string, dialogTitle: string, picture: () => Promise<string | null>, limitMs = 4000): Promise<{ activityType?: string }> {
  const file = await within(picture, limitMs);
  if (!file) return send({ text, dialogTitle });
  try {
    return await send({ text, dialogTitle, files: [file] });
  } catch (error) {
    if (sheetWasShown(error)) throw error;
    return send({ text, dialogTitle });
  }
}
