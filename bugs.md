# FoodOrder - Open Bugs & Issues Report

Updated: 2026-03-27

This file lists issues found during a full code-review pass after the earlier fixes.

---

## High Severity

### 31. Socket Auth Does Not Re-check Current User State

**File:** `server/src/lib/socket.ts` (lines ~50-66)
**Description:** The Socket.IO auth middleware only verifies the JWT and trusts the embedded user ID. It does not load the current user from the database or re-check `banned` / `isVerified`. A banned user or an unverified user with a still-valid token can still establish a live socket connection and receive real-time notifications even though HTTP middleware blocks them.
**Fix:** Load the user from Prisma during socket auth and reject connections for missing, banned, or unverified users.

---

### 32. Orders Accept Menu Items That Do Not Belong to the Session Menu

**File:** `server/src/routes/orders.ts` (lines ~21-66)
**Description:** Order creation/update checks that the session exists, but it never verifies that each submitted `menuItemId` belongs to the session’s attached `menuGroup`. A client can submit items from another restaurant/group and attach them to the current session order.
**Fix:** Validate each `menuItemId` against `session.menuGroupId` before creating order items. Reject items that are not part of the current session menu.

---

### 33. Re-approving a Menu Item Request Creates Duplicate Menu Items

**File:** `server/src/routes/menu-groups.ts` (lines ~217-239)
**Description:** The request moderation endpoint updates the request status first, then creates a new `MenuItem` whenever the incoming status is `"APPROVED"`. There is no guard against approving an already approved request again, so repeated admin actions can create duplicate menu items from the same request.
**Fix:** Only create the menu item when transitioning from `PENDING` to `APPROVED`, ideally inside a transaction.

---

## Medium Severity

### 34. Deleting Menu Items or Entire Menu Groups Leaves Uploaded Images on Disk

**File:** `server/src/routes/menu-groups.ts` (lines ~95-97, ~178-180)
**Description:** Updating a menu item image cleans up the old file, but deleting a menu item or deleting a whole menu group does not remove the associated uploaded item images from disk. This leaves orphaned files behind over time.
**Fix:** Read and delete item image files before deleting the item/group, or add a cleanup routine for cascading menu item deletes.

---

### 35. Menu Upload Page Leaks Blob URLs for Image Preview

**File:** `client/src/app/menus/page.tsx` (lines ~47-51, ~68-71, ~206-209, ~247-280)
**Description:** The page creates preview URLs with `URL.createObjectURL(file)` but never revokes them when the preview is replaced, cleared, the modal is closed, or the component unmounts. Repeated uploads can leak memory in the browser tab.
**Fix:** Revoke the current preview URL before replacing it, and add cleanup on modal close/unmount.

---

## Summary

| Severity | Count |
| -------- | ----- |
| High     | 3     |
| Medium   | 2     |
| **Total**| **5** |

### Recommended Fix Priority

1. Fix `#31` and `#32` first because they affect access control and order integrity.
2. Fix `#33` next to prevent duplicate data creation from repeated admin actions.
3. Clean up file and browser memory leaks in `#34` and `#35`.
