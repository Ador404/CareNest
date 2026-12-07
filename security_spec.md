# CareNest Firestore Security Specification

## 1. Data Invariants
1. A user portal profile at `/users/{userId}/portals/{portalRole}` (`portalRole` in `['nurse', 'family']`) can only be read, created, or updated by its authenticated owner (`request.auth.uid == userId` with verified email), and `uid`, `role`, `email`, and `createdAt` remain immutable after creation.
2. A nurse directory listing at `/nurseDirectory/{nurseId}` contains zero private PII (no email, phone, or home address) and can only be created or updated by the nurse owner (`nurseId == request.auth.uid`).
3. Nurse operational state (`/nurseStates/{nurseId}`) containing BDT earnings, shift schedule, active shift tasks, and preferences can only be read and modified by that nurse (`request.auth.uid == nurseId`).
4. A booking request (`/bookings/{bookingId}`) cannot exist without a verified `familyUid == request.auth.uid`, `patientAge >= 50`, and initial `status == 'pending'`. Only a registered nurse can transition `status` from `'pending'` to `'accepted'` or `'declined'`, and once settled it cannot transition back. Only the owning family can delete a `'pending'` booking.
5. A clinical care report (`/careReports/{reportId}`) can only be created by a registered nurse (`nurseUid == request.auth.uid`) and is readable only by the authoring nurse, registered nurses, or the assigned family.
6. Message thread entries (`/messages/{threadId}/entries/{entryId}`) enforce the parent Master Gate (`get(/databases/$(database)/documents/messages/$(threadId))`) so only thread participants or registered nurses can read or post messages.
7. Reviews (`/reviews/{reviewId}`) require `familyUid == request.auth.uid` on creation without a pre-populated `reply`, and only a registered nurse can update the `reply` field.

## 2. Dirty Dozen Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated read on `/users/u1/portals/nurse`**: `auth = null`.
2. **Cross-user PII read on `/users/victimUid/portals/family`**: `auth = attackerUid` (`attackerUid != victimUid`).
3. **Unverified email write on `/bookings/b1`**: `auth = { uid: 'u1', token: { email_verified: false } }`.
4. **Identity spoofing on `/bookings/b1` create**: `{ familyUid: 'victimUid', status: 'pending', ... }` sent by `attackerUid`.
5. **Underage patient injection on `/bookings/b2` create**: `{ familyUid: 'u1', patientAge: 25, status: 'pending', ... }`.
6. **Status shortcut on `/bookings/b3` create**: `{ familyUid: 'u1', status: 'accepted', ... }` (trying to pre-accept own booking).
7. **Shadow ghost field on `/users/u1/portals/family` create**: `{ uid: 'u1', ..., isAdmin: true }`.
8. **Immutable field mutation on `/users/u1/portals/nurse` update**: changing `role` from `'nurse'` to `'admin'` or changing `createdAt`.
9. **Terminal state bypass on `/bookings/b1` update**: nurse attempting to change an `'accepted'` booking back to `'pending'`.
10. **Non-nurse approving a booking `/bookings/b1`**: family user attempting `status: 'accepted'`.
11. **Oversized resource-poisoning ID**: creating `/bookings/${'a'.repeat(300)}` (blocked by `isValidId()`).
12. **Client-provided fake timestamp**: creating `/reviews/r1` with `createdAt: new Date(0)` instead of `request.time`.
