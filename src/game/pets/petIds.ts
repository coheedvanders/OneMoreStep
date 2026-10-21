export const PET_IDS = ['boba', 'choco'] as const;

export type PetId = (typeof PET_IDS)[number];

export function isPetId(value: unknown): value is PetId {
  return typeof value === 'string' && (PET_IDS as readonly string[]).includes(value);
}

export const PET_NAMES: Record<PetId, string> = {
  boba: 'Boba',
  choco: 'Choco',
};
