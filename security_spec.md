# Security Specification - Indian School Portal

## 1. Data Invariants
- An assignment must have a valid `userId` matching the authenticated user's UID.
- Assignments cannot be deleted or modified by anyone other than the owner.
- Notice board items (mocked for now in UI, but if in DB) would be read-only for students.
- `createdAt` and `userId` are immutable once set.
- All strings must have reasonable size limits (e.g., title <= 200 chars).

## 2. The "Dirty Dozen" Payloads (Deny Test Cases)
1. **Identity Theft**: Create an assignment with `userId` of another user.
2. **Resource Poisoning**: Create an assignment with a 1MB string as the title.
3. **State Shortcutting**: Update an assignment's `userId` after creation.
4. **Unauthorized Deletion**: Delete an assignment belonging to another user.
5. **PII Leak**: Read all assignments without being authenticated.
6. **Query Scraping**: List all assignments without a `where('userId', '==', uid)` filter.
7. **Type Poisoning**: Set `completed` field to a string "true" instead of boolean.
8. **Shadow Field**: Add a `verified: true` field to an assignment update to gain privileges.
9. **Timestamp Spoofing**: Provide a client-side `updatedAt` that is in the future.
10. **ID Injection**: Use a document ID containing malicious characters like `../`.
11. **Orphan Write**: Create an assignment for a user UID that does not exist (if users collection was strict).
12. **Blanket Read**: Authenticated user trying to list all assignments in the system.

## 3. Test Runner (Draft)
```typescript
// firestore.rules.test.ts (Conceptual)
// Verifies that all Dirty Dozen payloads return PERMISSION_DENIED.
```
