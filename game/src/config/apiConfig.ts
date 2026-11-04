// The online features' values (owner, 2026-11-02; GAME_DESIGN.md §13). The API's addresses
// aren't here: they are Vite environment variables, read in online/online.ts. The limits
// are the API's own; the rest (delays, sizes, the username's look) is TEMPORARY tuning.
export const ONLINE = {
  deviceType: { web: 'Web', native: 'Android' },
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
  pageSize: { leaderboard: 50, history: 20 },
  // The API shows each board's top 500 only (owner, 2026-11-04).
  boardTop: 500,
  // How long the player's own change is laid over their board row. The API caches pages for about
  // 30 seconds; after this the board's own values show, such as a name hidden since (2026-11-04).
  myChangeOverBoardMs: 60_000,
  // The size a player's picture is drawn at, once per picture (ui/profilePictures.ts).
  pictureBakePx: 400,
  // The buttons on world selection (ui/OnlineButtons.ts): logical px. pictureBakePx is the
  // size the player's picture is cut to a circle at.
  buttons: { size: 72, margin: 16, pictureBakePx: 144, name: { fontSize: 28, gap: 12, strokePx: 5 } },
  // The panels' words (ui/ProfilePanel.ts, ui/LeaderboardPanel.ts). All TEMPORARY.
  // Where the terms are read (owner, 2026-11-04).
  termsUrl: 'https://migslab.com/onemorestep/terms',
  privacyUrl: 'https://migslab.com/onemorestep/privacy',
  // The API's limit for a celebration message.
  messageMaxChars: 60,
  // The API's limit for an issue or suggestion.
  issueMaxChars: 2000,
  copy: {
    close: 'CLOSE',
    tryAgain: 'TRY AGAIN',
    loading: 'Loading…',
    profile: {
      title: 'PROFILE',
      tabProfile: 'PROFILE',
      tabRuns: 'MY RUNS',
      changePicture: 'CHANGE PICTURE',
      picturesTitle: 'Choose your picture',
      selectPicture: 'SELECT',
      cancelPicture: 'CANCEL',
      pictureOption: 'Choose this picture',
      name: 'Name',
      save: 'SAVE',
      country: 'Country',
      noCountry: 'Not set',
      saved: 'Saved!',
      nameRule: 'Use 3 to 16 letters, digits or underscores.',
      nameTaken: 'That name is taken. Try another.',
      nameNotAllowed: "That name isn't allowed. Try another.",
      tooLarge: 'That was too long to send.',
      message: 'Celebration message',
      messagePlaceholder: 'Shown on the leaderboards',
      messageCleared: 'Message removed.',
      nameHidden: "Your name was reported, so others see this one until it's reviewed. Choose a different name and it shows straight away.",
      messageHidden: "Your message was reported, so it's hidden until it's reviewed. Write a different one and it shows straight away.",
      deleteData: 'DELETE MY DATA',
      deleteConfirm: {
        title: 'Delete your online data?',
        body: "This removes your name, message, picture, runs and leaderboard rows from our servers. It can't be undone.",
        keeps: 'Your game progress on this device stays. You will start again online as a new player.',
        confirm: 'DELETE',
        keep: 'KEEP MY DATA',
      },
      deleting: 'Your data is being removed. You will start again online as a new player soon.',
      terms: {
        title: 'Before you type',
        body: 'Your name and message can be seen by everyone playing. Agree to the terms to use your own.',
        safety: "Stay safe: never share your real name, address, school, phone number or passwords. Be kind. Other players can report what you write.",
        read: 'Read the terms',
        accept: 'I AGREE',
        notNow: 'NOT NOW',
        changed: 'The terms just changed. Read them again.',
        declined: 'You need to agree to the terms for that.',
      },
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
    },
    runs: {
      keptFor: 'Runs older than about 30 days drop off this list. Your leaderboard rows stay.',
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
      // The "your rank" bar when the player's row isn't loaded. Temporary wording.
      youNotLoaded: 'YOU: not in these rows. LOAD MORE to look further.',
      youNotInTop: (top: number) => `YOU: not in the top ${top}.`,
      youNotOnBoard: 'YOU: not on this board yet.',
      messageFrom: (name: string) => `Message from ${name}`,
      noCountry: '—',
      more: (name: string) => `Options for ${name}`,
      reportName: 'REPORT NAME',
      reportMessage: 'REPORT MESSAGE',
      block: 'BLOCK',
      unblock: 'UNBLOCK',
      blocked: 'Blocked player',
      blockNote: "Block hides this player's name, message and picture on this device.",
      unblockNote: "You've blocked this player on this device.",
      thanks: 'Thanks for telling us.',
      reportGone: "That player isn't here any more.",
      reportNothing: "There's nothing to report there any more.",
      back: 'BACK',
    },
    // The menu's Issues / Suggestions (owner, 2026-11-04). The note follows the privacy policy.
    issues: {
      intro: 'Tell us about a problem with the game, or an idea for it. Only we read this.',
      note: "Please don't include your real name, address, phone number, school or anything else about you or your family.",
      help: "We can't reply here. If you are hurt, scared or not safe, please tell a parent, teacher or another adult you trust, or call your local emergency number.",
      placeholder: 'Type your message here',
      send: 'SEND',
      sending: 'Sending…',
      thanks: 'Thank you! We got your message.',
      rateLimited: (minutes: number | null) => (minutes === null ? "That's a lot of messages! Please try again later." : `That's a lot of messages! Please try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.`),
      invalid: "That message can't be sent. Check its length and try again.",
      device: "This device can't send messages for this player.",
      notFound: "We couldn't find your player. Please try again in a moment.",
    },
    failure: {
      offline: "Can't reach the server. Check your connection and try again.",
      busy: 'Too many tries. Wait a moment and try again.',
      conflict: "That didn't save because something changed. Try again.",
      server: 'Something went wrong on our side. Try again soon.',
    },
  },
} as const;
