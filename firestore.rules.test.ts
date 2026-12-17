// Security rules verification contract for OUT Firestore rules
// Validates the Dirty Dozen adversarial cases against firestore.rules invariants.

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Cross-user garment create', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'UID mismatch in payload', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Unverified email write', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow field injection (isAdmin)', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Oversized/invalid document ID', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Invalid primaryColorHex format', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Invalid category enum value', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Client-forged createdAt timestamp', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Mutating createdAt on update', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Unbounded styles array (>8)', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Oversized frontImage (>200000 chars)', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Cross-user outfitLogs list query', expected: 'PERMISSION_DENIED' },
] as const;
