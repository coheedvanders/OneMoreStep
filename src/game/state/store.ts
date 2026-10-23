// The store's purchase rules (owner, 2026-10-23). Pure, no Phaser, so they can be
// unit-tested (tests/abilities.test.ts). The scene applies a purchase: it takes the
// treats through the treat store and adds the restore to the run's mana or charges.
//
// - An item restores up to its amount, never above capacity (the mana max, or the
//   tier's double-jump capacity in charges).
// - It can be bought when the player has the treats and there is room for at least
//   part of the restore. TEMPORARY: the full price is paid even when the restore is
//   cut short by the capacity; the button shows what it will actually restore.
// - Nothing is taken or added when it can't be bought, so balances never go negative.

export type StoreItemKind = 'mana' | 'doubleJump';

export interface StoreItem {
  id: StoreItemKind;
  price: number; // treats
  amount: number; // mana, or double-jump charges
}

export interface StoreBalances {
  treats: number;
  mana: number;
  manaMax: number;
  charges: number;
  chargesMax: number;
}

export interface StoreOffer {
  item: StoreItem;
  restores: number; // what buying now would add
  affordable: boolean;
  full: boolean; // no room for any of it
  canBuy: boolean;
}

export function storeOffer(item: StoreItem, b: StoreBalances): StoreOffer {
  const room = item.id === 'mana' ? b.manaMax - b.mana : b.chargesMax - b.charges;
  const restores = Math.max(0, Math.min(item.amount, room));
  const affordable = b.treats >= item.price;
  const full = restores <= 0;
  return { item, restores, affordable, full, canBuy: affordable && !full };
}

// The balances after buying, or null if it can't be bought.
export function buyItem(item: StoreItem, b: StoreBalances): StoreBalances | null {
  const offer = storeOffer(item, b);
  if (!offer.canBuy) return null;
  return {
    ...b,
    treats: b.treats - item.price,
    mana: item.id === 'mana' ? b.mana + offer.restores : b.mana,
    charges: item.id === 'doubleJump' ? b.charges + offer.restores : b.charges,
  };
}
