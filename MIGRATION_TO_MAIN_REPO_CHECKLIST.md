# Migration to Main ERP Repo — Pre-Migration Checklist

This document tracks temporary development bypasses and workarounds that must be **removed or reviewed** before migrating changes from this demo fork to the main Zamorin Café ERP repository.

## ⚠️ Bypasses to Remove (Mandatory)

### 1. Step-Up Authentication Bypass (Backend)

**File:** `backend/src/middleware/authenticate.js`  
**Function:** `requireStepUpAuthentication`  
**Lines:** ~245-256

```javascript
// ⚠️ TODO [REMOVE BEFORE MAIN REPO MIGRATION]: Development origin bypass —
// step-up not required on localhost or *.sslip.io.
const hostname = request.hostname || '';
const isDevOrigin =
  hostname === 'localhost' ||
  hostname === '127.0.0.1' ||
  hostname === '0.0.0.0' ||
  hostname.endsWith('.sslip.io') ||
  hostname.includes('.sslip.io');

if (isDevOrigin) {
  return next();
}
```

**What it does:** Skips MFA step-up verification for sensitive admin actions (user creation, role changes, vendor bank changes, etc.) on dev/staging origins.

**What to do:** Remove the entire `isDevOrigin` block and the early `return next();`. Step-up must be enforced on all production origins.

**Risk if not removed:** Attackers with a stolen session on production could create users, change roles, or modify vendor banking details without MFA re-verification.

---

### 2. Forced Password Change Dev Bypass (Frontend)

**File:** `frontend/src/js/main.js`  
**Function:** `handleCompleteLoginFlow`  
**Lines:** ~681-685

```javascript
// ⚠️ TODO [REMOVE BEFORE MAIN REPO MIGRATION]: Dev bypass — skip forced
// password change for pradeeshk331@gmail.com during active development.
// Remove this entire block before merging to main ERP repo. All users,
// including this account, must go through the forced password change flow
// when mustChangePassword is true.
const isDevBypass =
  isLocalDevelopmentOrigin() &&
  String(email || "").toLowerCase() === "pradeeshk331@gmail.com";
```

**What it does:** Skips the forced password-change screen for `pradeeshk331@gmail.com` on dev origins, allowing login with the default password without reset.

**What to do:** Remove the `isDevBypass` constant and the `!isDevBypass` condition check so all users with `mustChangePassword: true` are forced to change their password.

**Risk if not removed:** The designated dev account never rotates its initial/temporary password, weakening credential security.

---

## ✅ Changes Safe to Keep (No Removal Needed)

| Change | File | Reason |
|--------|------|--------|
| Vendor portal user creation during onboarding | `backend/src/controllers/userController.js` + `frontend/src/js/pages/operations/vendors.js` | Feature: creates linked VENDOR user accounts |
| VENDOR role support in Add User wizard | `frontend/src/js/pages/admin/administration.js` | Feature: VENDOR role dropdown + vendorId linking |
| Show/hide password toggle in Add User wizard | `frontend/src/js/pages/admin/administration.js` | UX improvement |
| `open` class + `modal-window` for Add User modal | `frontend/src/js/pages/admin/administration.js` | Bug fix: modal was invisible |
| Step-up authentication handler (production) | `frontend/src/js/main.js` + `frontend/src/js/pages/login2.js` | Feature: MFA step-up modal for production origins |
| Forced password change screen | `frontend/src/js/main.js` + `frontend/src/js/pages/login2.js` | Feature: required on first login with temp password |
| `.sslip.io` in `isLocalDevelopmentOrigin()` | `frontend/src/js/main.js` | Only used by the bypass above; harmless on its own |

---

## Migration Steps

1. **Remove bypass #1** from `backend/src/middleware/authenticate.js`
2. **Remove bypass #2** from `frontend/src/js/main.js`
3. **Run backend tests:** `cd backend && npm test`
4. **Run frontend router check:** `node frontend/verifyRouterImports.mjs`
5. **Verify user creation flow** works with step-up enforced (requires MFA-enabled test account)
6. **Verify forced password change** triggers for new users with temp passwords
7. **Commit and tag** the cleaned code before merging to main ERP repo

---

## Related Freezes (Do Not Modify)

Per `.agents/rules/*` and `AGENTS.md`:
- Vendor procurement / GRN / Master-approval lifecycle — permanently locked
- Login 2.0 visuals (`login2.js` / `login2.css`) — frozen
- Five-window navigation topology — frozen
- `tokens.css` — preserved
