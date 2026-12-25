# StockSense Security Specification

## 1. Data Invariants
1. **Authentication & Verification**: All workspace reads and mutations require an authenticated user (`request.auth != null`), and all writes require `request.auth.token.email_verified == true`.
2. **Master Gate (Workspace RBAC)**: Access to every subcollection under `/workspaces/{workspaceId}/*` requires an active document at `/workspaces/{workspaceId}/members/$(request.auth.uid)` with `active == true` (or workspace ownership matching `/workspaces/{workspaceId}.ownerId`).
3. **PII Isolation**: `/users/{userId}` is strictly readable/writable by `userId` (or bootstrapped global admin). Workspace `members` documents (which contain user email addresses) are readable by the member themselves or workspace `owner`/`admin` roles only.
4. **Role Escalation Prevention**: Users cannot modify their own `role` on `/users/{userId}` or `/workspaces/{workspaceId}/members/{memberUid}`. Only a workspace `owner`/`admin` can manage member roles.
5. **Immutable Audit Ledger**: `/workspaces/{workspaceId}/movements/{movementId}` is append-only (`update` and `delete` denied for non-admins). `performedByUid` must equal `request.auth.uid`.
6. **PO Terminal State Locking**: Purchase orders reaching `received` or `cancelled` cannot be modified by non-admins.
7. **Strict Validation & Shadow Field Blocking**: Every `create` uses `hasAll()` + `hasOnly()`; every `update` runs inside `isValid[Entity]()` and uses `affectedKeys().hasOnly()`. All strings have explicit `.size()` bounds and IDs match `^[a-zA-Z0-9_\-]+$`.
8. **Temporal Integrity**: `createdAt` and `updatedAt` are validated against `request.time`.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. **Spoofed Admin Email (unverified)**: `request.auth = { uid: 'u1', token: { email: 'rsairohit2008@gmail.com', email_verified: false } }` reading `/users/other`.
2. **Self-Role Escalation on Profile Create**: Creating `/users/u1` with `{ role: 'admin' }` when not workspace owner.
3. **Self-Role Escalation on Profile Update**: Updating `/users/u1` changing `role` from `staff` to `owner`.
4. **Cross-Workspace Read**: User in `ws-a` calling `list` on `/workspaces/ws-b/products`.
5. **Shadow Field Injection**: Creating a product with extra field `{ isVerified: true }`.
6. **Oversized ID Poisoning**: Creating a product with document ID length > 128 or containing spaces/slashes.
7. **Negative Stock Manipulation**: Updating `stockLevels` with `{ quantity: -99999 }`.
8. **Unbounded PO Items**: Creating a purchase order with `items.size() > 50`.
9. **Tampered Movement Ledger**: Calling `update` or `delete` on `/workspaces/ws-a/movements/m1` as a manager/staff user.
10. **Forged Movement Actor**: Creating a stock movement where `performedByUid != request.auth.uid`.
11. **Terminal PO Mutation**: Updating a `purchaseOrders` doc whose existing `status == 'received'` as purchasing staff.
12. **PII Blanket Read**: Non-admin user calling `get` or `list` on `/workspaces/ws-a/members`.
