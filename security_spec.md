# NEXTRA AI Security Specification

## Data Invariants
1. A booking must include a unique `NX-YYYY-XXXXXX` reference number, valid customer email, valid preferred date (`YYYY-MM-DD`), and `status == 'Pending'` on creation.
2. No two bookings may reserve the same `slotKey` (`YYYY-MM-DD__HHmm`); `slotLocks/{slotKey}` enforces single-document create atomicity inside a Firestore transaction.
3. Private PII (`bookings`, `users`, `contactEnquiries`, `emailLogs`, `messages`) is never publicly readable or listable. Only the owning verified UID or verified Admin (`email_verified == true`) may access it.
4. Non-PII status lookup uses the split `bookingLookup/{bookingRef}` collection (`get` only by exact ref, no public `list`).
5. Customer-submitted reviews always start with `approved: false` and `verified: false`; only Admin may approve or mark verified.
6. Only Admin can modify `availabilitySettings`, `estimateConfig`, `customTemplates`, `siteSettings`, `slotLocks` deletions, and booking approvals/progress.
7. All timestamps (`createdAt`, `updatedAt`) are strictly validated against `request.time`.

## Dirty Dozen Payloads (Blocked with PERMISSION_DENIED)
1. **Unverified admin email spoof**: `auth.email = "roohanidard@gmail.com"`, `email_verified = false` reading `/bookings`.
2. **Shadow field on booking creation**: Adding `isApproved: true` or `role: "admin"` to `/bookings`.
3. **Self-approved booking**: Creating a booking with `status: "Approved"` instead of `"Pending"`.
4. **Cross-user booking read**: User A calling `get` or `list` on User B's `/bookings/{id}`.
5. **Public bookingLookup scraping**: Anonymous caller running `list` on `/bookingLookup`.
6. **Double-booking overwrite**: Creating/updating an existing `/slotLocks/2026-12-28__1000` as a non-admin.
7. **Self-verified review**: Creating a review with `approved: true` or `verified: true`.
8. **Fake owner chat message**: Customer creating `/messages` with `senderRole: "admin"`.
9. **Unauthorized schedule edit**: Customer writing `/availabilitySettings/default`.
10. **ID poisoning**: Document ID exceeding 128 chars or containing invalid characters.
11. **Backdated timestamp**: Creating a booking with client `createdAt` not matching `request.time`.
12. **Public contactEnquiries read**: Non-admin listing `/contactEnquiries`.
