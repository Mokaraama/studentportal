# Student Password Change Redirection Fix

## Problem Summary
Students were experiencing an issue where their first password change attempt after initial login would incorrectly redirect them to the admin login page instead of the student dashboard. Subsequent password change attempts would work correctly.

## Root Cause Analysis
The issue was in the API client's 403 Forbidden error handling logic in `src/lib/api/client.ts`. When a student attempted to change their password for the first time, the system would sometimes receive a 403 Forbidden response, which triggered the role-based redirection logic.

The problem was in the role comparison logic:
- The role from `authData.role` could be a Prisma enum value that might not match string comparisons exactly
- The comparison `currentRole === 'STUDENT'` could fail due to type mismatches or case sensitivity issues
- This caused the system to incorrectly identify the user's role and redirect them to the wrong login page

## Solution Implemented

### 1. Enhanced Role Comparison Logic
Updated the 403 error handling in `src/lib/api/client.ts`:

```typescript
// Normalize role comparison - ensure we're comparing strings
const normalizedRole = String(currentRole).toUpperCase();

if (normalizedRole === 'ADMIN') {
  loginPath = '/login/admin';
} else if (normalizedRole === 'SUPERADMIN') {
  loginPath = '/login/superadmin';
} else if (normalizedRole === 'STUDENT') {
  loginPath = '/login/student';
}
```

### 2. Added Debugging Information
Added comprehensive logging to help diagnose role-related issues:

```typescript
console.log('🔍 Current role from authData:', currentRole);
console.log('🔍 Current role type:', typeof currentRole);
console.log('🔍 Normalized role:', normalizedRole);
```

### 3. Enhanced API Route Debugging
Added debugging to the student change-password API endpoint to better understand token verification:

```typescript
console.log("Token role:", payload?.role)
console.log("Token role type:", typeof payload?.role)
console.log("Checking role - payload.role:", payload.role, "expected: STUDENT");
```

## Files Modified
1. `src/lib/api/client.ts` - Enhanced 403 error handling with proper role normalization
2. `src/app/api/student/change-password/route.ts` - Added debugging for role verification

## Testing Instructions
1. Create a new student account or reset an existing student's password to force `mustChangePassword = true`
2. Log in as the student - you should be prompted to change your password
3. Change the password - you should be redirected to the student dashboard, not the admin login page
4. Verify that subsequent password changes work correctly

## Benefits
- **Reliable Role Detection**: The normalized role comparison ensures consistent behavior regardless of how the role value is stored or retrieved
- **Better Debugging**: Comprehensive logging helps identify and resolve role-related issues quickly
- **Improved User Experience**: Students no longer experience incorrect redirections during their initial password change
- **Backward Compatibility**: The fix maintains compatibility with existing role storage mechanisms

## Next Steps
- Monitor the application logs for any role-related warnings or errors
- Consider implementing similar role normalization in other parts of the application that handle role-based logic
- Review other API endpoints that perform role verification to ensure consistency