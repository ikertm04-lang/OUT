# OUT Firestore Security Specification

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` and its subcollections (`garments`, `outfitLogs`, `styleProfiles`) is strictly owned by `userId` (`request.auth.uid == userId` and `request.auth.token.email_verified == true`).
2. **Master Gate Relational Sync**: Garments, outfit logs, and style profiles cannot exist without a valid parent `/users/{userId}` document (`exists(/databases/$(database)/documents/users/$(userId))`).
3. **Immutable Ownership & Creation Timestamps**: `uid` and `createdAt` can never be altered on update; `createdAt` on create and `updatedAt` on update must equal `request.time`.
4. **No Shadow Fields**: Every `create` uses `hasAll([...]) && hasOnly([...])` and every `update` uses action-based `affectedKeys().hasOnly([...])` wrapped in `isValid[Entity](incoming())`.
5. **Bounded Arrays & Strings**: Every string has `.size()` bounds; every array (`styles`, `itemIds`, `dominantPalette`, `bestCombinations`, `wardrobeGaps`) has explicit max `.size()` bounds and first-element type validation.
6. **Zero Blanket Reads**: `allow list` explicitly evaluates `resource.data.uid == request.auth.uid`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on Garment Create**: Authenticated user `userA` tries to create `/users/userB/garments/g1` with `uid: "userB"`. -> `PERMISSION_DENIED`.
2. **UID Mismatch Inside Own Path**: `userA` tries to create `/users/userA/garments/g1` with `uid: "userB"`. -> `PERMISSION_DENIED`.
3. **Unverified Email Bypass**: User with `email_verified: false` tries to read/write `/users/userA`. -> `PERMISSION_DENIED`.
4. **Shadow Field Injection**: `userA` adds `isAdmin: true` to a `Garment` payload. -> `PERMISSION_DENIED`.
5. **Oversized ID Poisoning**: `userA` creates garment at ID of length 250 characters or invalid characters `bad/id$`. -> `PERMISSION_DENIED`.
6. **Invalid Hex Color Injection**: `userA` sets `primaryColorHex: "not-a-color"`. -> `PERMISSION_DENIED`.
7. **Category Enum Bypass**: `userA` sets `category: "spaceship"`. -> `PERMISSION_DENIED`.
8. **Client Timestamp Forgery**: `userA` sets `createdAt` to a client string or past timestamp instead of `request.time`. -> `PERMISSION_DENIED`.
9. **Immutable `createdAt` Tampering on Update**: `userA` modifies `createdAt` during a garment edit. -> `PERMISSION_DENIED`.
10. **Unbounded Array Exhaustion**: `userA` sends 25 tags in `styles` array (`size > 8`). -> `PERMISSION_DENIED`.
11. **Oversized Image Blob Attack**: `userA` sends a 900KB `frontImage` string (`size > 200000`). -> `PERMISSION_DENIED`.
12. **Cross-User Outfit History Scraping**: `userA` runs a `list` query on `/users/userB/outfitLogs`. -> `PERMISSION_DENIED`.
