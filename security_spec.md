# Security Specification: HadirKu Pro Firestore Security Rules

## Phase 0: Security Architecture & Data Invariants

### 1. Core Data Invariants
1. **User Identity Invariant**: An employee can only create/update their own attendance record (`userId == request.auth.uid` or via authorized admin/HR manager).
2. **Attendance Chronology Invariant**: Clock-out cannot be performed before clock-in, and dates cannot be manipulated to past/future retroactively without manager approval.
3. **Office Geofence Invariant**: Geofence coordinate radius changes are restricted exclusively to administrators.
4. **Leave Approval Invariant**: Employees can only create leave requests in `pending` status. Only HR managers (`role == 'manager'` or `isAdmin()`) can transition status to `approved` or `rejected`.
5. **Helpdesk Message Invariant**: Senders can only append messages with `senderId == request.auth.uid`. Tickets cannot be edited by unauthorized third parties.
6. **Immutable Fields Invariant**: `id`, `userId`, `createdAt` fields are strictly immutable once written.

---

## 2. The "Dirty Dozen" Attack Payloads (Must Return PERMISSION_DENIED)

1. **Payload 1 (Privilege Escalation - Role Spoofing)**:
   Attempt by regular employee to write `role: "admin"` into `/users/{uid}`.
2. **Payload 2 (Shadow Field Injection)**:
   Attempt to inject arbitrary fields like `{ isVerified: true, fakeAdmin: true }` during clock-in.
3. **Payload 3 (ID Poisoning Attack)**:
   Attempt to create attendance with document ID exceeding 128 characters or containing illegal path characters `../secret`.
4. **Payload 4 (Unauthenticated Blanket Read)**:
   Attempt by unauthenticated caller (`request.auth == null`) to list all employee attendances or PII.
5. **Payload 5 (Cross-User Attendance Tampering)**:
   User A attempting to update or overwrite User B's attendance record.
6. **Payload 6 (Terminal State Bypass on Leaves)**:
   Employee attempting to alter leave request status directly from `pending` to `approved` without HR reviewer credentials.
7. **Payload 7 (Post-Decision Mutation)**:
   Attempting to modify a leave request that has already been `rejected` or `approved`.
8. **Payload 8 (Geofence Radius Poisoning)**:
   Employee attempting to update office geofence `radiusMeters: 500000` to spoof attendance anywhere.
9. **Payload 9 (Ticket Message Impersonation)**:
   User X sending a message with `senderId: "user-y"` inside a support ticket.
10. **Payload 10 (Mass Notification Spamming)**:
    Non-admin user attempting to push arbitrary notifications to other employees.
11. **Payload 11 (Unbounded String / Denial of Wallet Attack)**:
    Submitting an attendance notes field with 2MB of junk text to inflate database storage costs.
12. **Payload 12 (Email Spoofing without Verification)**:
    Attempting admin action with an unverified email token claiming to be `projectrifaazharr@gmail.com`.
