// The store's purchase rules (owner, 2026-10-23). Pure, no Phaser, so they can be
// unit-tested (tests/abilities.test.ts). The scene applies a purchase: it takes the
// treats through the treat store and adds the restore to the run's mana or charges.
//
// - The mana refill adds mana; the double-jump item adds whole double jumps (owner,
//   2026-10-23: "15 treats = 1 double jump"), not charges. A double jump is
//   `chargesPerJump` charges, so the charges towards the next one are kept on top.
// - An item restores up to its amount, never above capacity (the mana max, or the
//   tier's double-jump capacity). Charges past the capacity are dropped.
// - It can be bought when the player has the treats and there is room for at least
//   part of the restore (one double jump, or some mana). TEMPORARY: the full price is
//   paid even when the restore is cut short by the capacity; the button shows what
//   it will actually restore.
// - The ultimate charge (owner, 2026-10-24 as fast play's; 2026-10-25: +25 of the 75)
//   adds to the ultimate's meter, only while it is charging and up to full (`ultimateRoom`,
//   0 otherwise: ready, running or exhausted is FULL).
// - An item's `limit` is how many can be bought per climb (owner, 2026-11-04); `bought` counts
//   them for the climb, and the scene starts it empty. A purchase counts whatever it restored.
// - Nothing is taken or added when it can't be bought, so balances never go negative.

export type StoreItemKind = 'mana' | 'doubleJump' | 'ultimate';

export interface StoreItem {
  id: StoreItemKind;
  price: number; // treats
  amount: number; // mana, double jumps, or ultimate charge
  limit?: number; // how many per climb; none means no limit
}

export interface StoreBalances {
  treats: number;
  mana: number;
  manaMax: number;
  charges: number;
  chargesMax: number;
  chargesPerJump: number;
  ultimateCharge?: number;
  ultimateRoom?: number; // ultimate charge that can be added now
  bought?: Partial<Record<StoreItemKind, number>>; // how many of each this climb
}

export interface StoreOffer {
  item: StoreItem;
  restores: number; // what buying now would add (mana, double jumps, or ultimate charge)
  affordable: boolean;
  full: boolean; // no room for any of it
  left: number | null; // how many more this climb; null: no limit
  soldOut: boolean;
  canBuy: boolean;
}

export function storeOffer(item: StoreItem, b: StoreBalances): StoreOffer {
  const per = Math.max(1, b.chargesPerJump);
  const room =
    item.id === 'mana' ? b.manaMax - b.mana : item.id === 'ultimate' ? (b.ultimateRoom ?? 0) : Math.floor(b.chargesMax / per) - Math.floor(b.charges / per);
  const restores = Math.max(0, Math.min(item.amount, room));
  const affordable = b.treats >= item.price;
  const full = restores <= 0;
  const left = item.limit === undefined ? null : Math.max(0, item.limit - (b.bought?.[item.id] ?? 0));
  const soldOut = left === 0;
  return { item, restores, affordable, full, left, soldOut, canBuy: affordable && !full && !soldOut };
}

// The balances after buying, or null if it can't be bought.
export function buyItem(item: StoreItem, b: StoreBalances): StoreBalances | null {
  const offer = storeOffer(item, b);
  if (!offer.canBuy) return null;
  const per = Math.max(1, b.chargesPerJump);
  return {
    ...b,
    treats: b.treats - item.price,
    bought: { ...b.bought, [item.id]: (b.bought?.[item.id] ?? 0) + 1 },
    mana: item.id === 'mana' ? b.mana + offer.restores : b.mana,
    charges: item.id === 'doubleJump' ? Math.min(b.chargesMax, b.charges + offer.restores * per) : b.charges,
    ...(item.id === 'ultimate' ? { ultimateCharge: (b.ultimateCharge ?? 0) + offer.restores, ultimateRoom: (b.ultimateRoom ?? 0) - offer.restores } : {}),
  };
}
