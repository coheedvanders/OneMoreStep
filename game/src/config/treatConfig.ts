// Treats between players and the daily reward for sharing (owner, 2026-12-11; GAME_DESIGN §2
// "Treats"). The server holds the real amounts and limits; shareReward must match its
// ShareTreats. Words and look TEMPORARY. No imports.

export const TREATS = {
  // The Dex site's page that a QR or a shared link opens; the treat code follows.
  linkBase: 'https://onemorestep-adventurereader.pages.dev/treat/',
  // The page's "Open in game" link, and the Android manifest's intent filter.
  appScheme: 'onemorestep',
  codeLength: 6,
  shareReward: 50,
  // The quick amounts on the send view, besides typing one.
  quickAmounts: [10, 50, 100, 250],
  // The share sheet's message for a request. {url} and {code} are filled in.
  askShare: { text: 'Send me a treat in ONE MORE STEP! {url} (my treat code: {code})', dialogTitle: 'Ask for a treat' },
  badge: { radius: 18, fontSize: 22, color: 0xe0352b, max: 9 },
  copy: {
    title: 'TREATS',
    balance: '{n} treats',
    tabReceive: 'RECEIVE',
    tabSend: 'SEND',
    tabUse: 'USE',
    // What treats are for (owner, 2026-12-11): a picture and a few words each.
    useShop: 'Buy boosts at the shop',
    useBuild: 'Build a climb',
    usePlay: 'Play challenges',
    offline: 'Treat sharing needs the online game.',
    loading: 'One moment…',
    retry: 'TRY AGAIN',
    scan: 'A friend scans this to send you treats.',
    yourCode: 'Your treat code',
    shareLink: 'SHARE THE LINK',
    shared: '+{n} treats for sharing!',
    waiting: 'Treats for you',
    from: '{name} sent you {n}',
    someone: 'A climber',
    claim: 'CLAIM {n}',
    claimed: '+{n} treats!',
    codeLabel: "Your friend's treat code",
    find: 'FIND',
    sendTo: 'Send treats to {name}',
    amount: 'How many?',
    canSend: 'You can send up to {n} today.',
    sendNow: 'SEND',
    sent: 'Sent {n} treats to {name}!',
    noneLeft: "You've sent all you can today.",
    noTreats: 'You have no treats to send yet.',
    badAmount: 'Pick from 1 to {n}.',
    notFound: 'No climber has that code.',
    self: "That's your own code.",
    limit: "That's more than you can still send today.",
    notEnough: "You don't have that many treats.",
  },
};
