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
// - The fast play charge (owner, 2026-10-24) adds fast play charges, only while fast
//   play is charging (`fastRoom`, 0 otherwise: ready, running or exhausted is FULL).
// - Nothing is taken or added when it can't be bought, so balances never go negative.

export type StoreItemKind = 'mana' | 'doubleJump' | 'fastPlay';

export interface StoreItem {
  id: StoreItemKind;
  price: number; // treats
  amount: number; // mana, double jumps, or fast play charges
}

export interface StoreBalances {
  treats: number;
  mana: number;
  manaMax: number;
  charges: number;
  chargesMax: number;
  chargesPerJump: number;
  fastCharges?: number;
  fastRoom?: number; // fast play charges that can be added now
}

export interface StoreOffer {
  item: StoreItem;
  restores: number; // what buying now would add (mana, or double jumps)
  affordable: boolean;
  full: boolean; // no room for any of it
  canBuy: boolean;
}

export function storeOffer(item: StoreItem, b: StoreBalances): StoreOffer {
  const per = Math.max(1, b.chargesPerJump);
  const room =
    item.id === 'mana' ? b.manaMax - b.mana : item.id === 'fastPlay' ? (b.fastRoom ?? 0) : Math.floor(b.chargesMax / per) - Math.floor(b.charges / per);
  const restores = Math.max(0, Math.min(item.amount, room));
  const affordable = b.treats >= item.price;
  const full = restores <= 0;
  return { item, restores, affordable, full, canBuy: affordable && !full };
}

// The balances after buying, or null if it can't be bought.
export function buyItem(item: StoreItem, b: StoreBalances): StoreBalances | null {
  const offer = storeOffer(item, b);
  if (!offer.canBuy) return null;
  const per = Math.max(1, b.chargesPerJump);
  return {
    ...b,
    treats: b.treats - item.price,
    mana: item.id === 'mana' ? b.mana + offer.restores : b.mana,
    charges: item.id === 'doubleJump' ? Math.min(b.chargesMax, b.charges + offer.restores * per) : b.charges,
    ...(item.id === 'fastPlay' ? { fastCharges: (b.fastCharges ?? 0) + offer.restores, fastRoom: (b.fastRoom ?? 0) - offer.restores } : {}),
  };
}
