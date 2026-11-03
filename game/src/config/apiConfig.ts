// The online features' values (owner, 2026-11-02; GAME_DESIGN.md §13). The API's addresses
// aren't here: they are Vite environment variables, read in online/online.ts. The limits
// are the API's own; the rest (delays, sizes, the username's look) is TEMPORARY tuning.
export const ONLINE = {
  deviceType: 'Web',
  username: { prefix: 'Climber_', suffixLength: 6, attempts: 3 },
  runs: {
    atlasMs: { min: 10_000, max: 86_400_000 },
    endlessMs: { min: 1_000, max: 86_400_000 },
    floor: { min: 1, max: 999_999, perSecond: 20 },
    keepMs: 7 * 86_400_000,
    maxQueued: 200,
    // Runs saved before runs carried a world could only have come from here (owner, 2026-11-02).
    legacyWorld: 'the-sprout-trail',
  },
  // Failed requests wait baseMs, doubling up to maxMs, plus up to `jitter` of that wait;
  // sends are at least sendGapMs apart.
  retry: { baseMs: 30_000, maxMs: 900_000, jitter: 0.25, sendGapMs: 1_000 },
  picture: { types: ['image/jpeg', 'image/png', 'image/webp'], maxBytes: 25 * 1024 * 1024, pollTimes: 8, pollDelayMs: 4_000 },
  pageSize: { leaderboard: 50, history: 20 },
  // The buttons on world selection (ui/OnlineButtons.ts): logical px. pictureBakePx is the
  // size the player's picture is cut to a circle at.
  buttons: { size: 72, margin: 16, pictureBakePx: 144, name: { fontSize: 28, gap: 12, strokePx: 5 } },
  // The panels' words (ui/ProfilePanel.ts, ui/LeaderboardPanel.ts). All TEMPORARY.
  // The API's limit for a celebration message.
  messageMaxChars: 60,
  copy: {
    close: 'CLOSE',
    tryAgain: 'TRY AGAIN',
    loading: 'Loading…',
    profile: {
      title: 'PROFILE',
      tabProfile: 'PROFILE',
      tabRuns: 'MY RUNS',
      changePicture: 'CHANGE PICTURE',
      name: 'Name',
      save: 'SAVE',
      country: 'Country',
      noCountry: 'Not set',
      saved: 'Saved!',
      nameRule: 'Use 3 to 16 letters, digits or underscores.',
      nameTaken: 'That name is taken. Try another.',
      nameNotAllowed: "That name isn't allowed. Try another.",
      message: 'Celebration message',
      messagePlaceholder: 'Shown on the leaderboards',
      messageCleared: 'Message removed.',
      messageErrors: {
        MESSAGE_TOO_LONG: 'That message is over the limit.',
        MESSAGE_INVALID_CHARACTERS: 'Use one line, without special characters.',
        MESSAGE_CONTAINS_LINK: "Links aren't allowed in a message.",
        MESSAGE_NOT_ALLOWED: "That message isn't allowed. Try different words.",
      } as Record<string, string>,
      messageInvalid: "That message can't be used. Try different words.",
      waiting: (n: number) => `${n} run${n === 1 ? '' : 's'} waiting to send`,
      unusable: "This profile can't be used on this device. You can still play and see the leaderboards.",
      noStorage: "This device can't save a profile, so your climbs stay on this device.",
      notReady: "Your profile isn't ready yet. It will be once you're online.",
      picture: {
        uploading: 'Sending your picture…',
        tryAnother: "That picture didn't work. Try another picture.",
        badFile: 'Pick a JPEG, PNG or WebP picture.',
        tooBig: 'That picture is too big. The limit is 25 MB.',
        failed: "Couldn't send the picture. Try again.",
        unusable: "This profile can't be used on this device.",
      },
    },
    runs: {
      empty: 'No climbs sent yet. Finish a climb!',
      more: 'LOAD MORE',
      waiting: 'Waiting to send',
      completed: 'Counted',
      rejected: 'Not counted',
      floor: (n: number) => `Floor ${n}`,
    },
    boards: {
      title: 'LEADERBOARDS',
      endless: 'ENDLESS',
      atlas: 'ATLAS',
      empty: 'No climbs here yet. Be the first!',
      unknown: 'Unknown climber',
      you: 'YOU',
      messageFrom: (name: string) => `Message from ${name}`,
      noCountry: '—',
    },
    failure: {
      offline: "Can't reach the server. Check your connection and try again.",
      busy: 'Too many tries. Wait a moment and try again.',
    },
  },
} as const;
