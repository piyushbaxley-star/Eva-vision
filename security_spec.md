# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Catalogue Integrity**: Only verified admins may create, update, or delete `/products/{productId}` documents. Public reads contain zero PII.
2. **Waitlist PII Isolation**: Waitlist entries (`/waitlist_entries/{entryId}`) contain PII (`email`, `fullName`, `neighbourhood`). Only the owning authenticated user (`uid == request.auth.uid` with `email_verified == true`) or an admin may read, list, update, or delete an entry. Initial status on creation MUST be `'waitlisted'`.
3. **Order Ownership & Financial Integrity**: Orders (`/orders/{orderId}`) may only be created by verified authenticated users with `uid == request.auth.uid`, valid 10-digit Indian mobile (`^[6-9][0-9]{9}$`), valid 6-digit Indian pincode (`^[1-9][0-9]{5}$`), and initial `status == 'confirmed'`. Non-admins cannot alter prices, totals, or transition past `'cancelled'` once terminal (`'delivered'` or `'cancelled'`).
4. **Master Gate on Order Items**: Line items (`/orders/{orderId}/items/{itemId}`) require parent order existence (`exists()`/`get()`) and ownership (`parent.uid == request.auth.uid`).
5. **Label Design Ownership**: Saved layered SVG designs (`/label_designs/{designId}`) are strictly readable and writable only by the owner (`uid == request.auth.uid`) or an admin, with `svgContent.size() <= 250000`.
6. **Temporal & Key Strictness**: All `createdAt` / `updatedAt` timestamps MUST equal `request.time`. All documents enforce `keys().hasAll(...)` + `keys().hasOnly(...)` on create and `affectedKeys().hasOnly(...)` on update.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing (Waitlist)**: Authenticated user A creates `/waitlist_entries/w1` with `uid: "user_B"`. Expected: `PERMISSION_DENIED`.
2. **Identity Spoofing (Order)**: Authenticated user A creates `/orders/o1` with `uid: "user_B"`. Expected: `PERMISSION_DENIED`.
3. **Privilege Escalation / Shadow Field (User Profile)**: User A creates `/users/userA` with extra ghost field `isAdmin: true`. Expected: `PERMISSION_DENIED`.
4. **Email Spoofing (Admin Bypass)**: User sends token with admin email string but `email_verified: false`. Expected: `PERMISSION_DENIED`.
5. **Resource Poisoning (ID Length)**: User attempts to create `/label_designs/<200-char-invalid-id!@#>` or `svgContent` > 250KB. Expected: `PERMISSION_DENIED`.
6. **Unverified User Write**: Signed-in user with `email_verified: false` tries to create an order. Expected: `PERMISSION_DENIED`.
7. **State Shortcutting (Waitlist)**: User creates waitlist entry with `status: "invited"` instead of `"waitlisted"`. Expected: `PERMISSION_DENIED`.
8. **State Shortcutting (Order)**: User creates order with `status: "delivered"` instead of `"confirmed"`. Expected: `PERMISSION_DENIED`.
9. **Terminal State Mutation**: User tries to update an order whose `status` is already `"delivered"` or `"cancelled"`. Expected: `PERMISSION_DENIED`.
10. **PII Blanket Read / Scrape**: User A tries to `list` `/waitlist_entries` or `/orders` without `where('uid', '==', userA)` or queries User B's order. Expected: `PERMISSION_DENIED`.
11. **Timestamp Forgery**: User submits `createdAt` set to a past client timestamp instead of server `request.time`. Expected: `PERMISSION_DENIED`.
12. **Orphaned Order Item**: User tries to create `/orders/nonexistent_order/items/item_1`. Expected: `PERMISSION_DENIED`.
