# Security Specification - Ludo Game persistent database rules

## 1. Data Invariants
- **Rooms**:
  - Anyone can read, create, and update standard rooms if they present a valid alphanumeric ID of 32 characters or less.
  - Updates must follow structural game flow.
- **Users**:
  - A user path `/users/{userId}` is strictly protected. Only the owner with matching UID (`request.auth.uid == userId`) Can write, create, or modify their user profile.
  - User profile fields must follow types: `username` must be a string up to 25 characters, `email` must be a valid string, and `createdAt` must be the current server time on creation.
  - No user can masquerade as another user.
- **Friends**:
  - A friend path `/users/{userId}/friends/{friendId}` can only be read or written by the owner of the user profile (`request.auth.uid == userId`).
  - To prevent self-spoofing, the inner field `uid` must match the `friendId` of the document.
  - String sizes must be strictly bounded (username size <= 25).

---

## 2. The "Dirty Dozen" Malicious Payloads

The following 12 payloads are designed to violate our data invariants and must be strictly rejected (`PERMISSION_DENIED`) by Firestore security rules.

### Payload 1: ID Hijacking User Profile Create
- **Path**: `/users/attacker_uid`
- **User**: `victim_uid`
- **Description**: Attacker tries to create/overwrite a victim's user profile document using their own credentials.
- **Payload**:
  ```json
  {
    "username": "MaliciousAttacker",
    "email": "attacker@gmail.com",
    "createdAt": "request.time"
  }
  ```

### Payload 2: Spoofed Client-Side Created Timestamp
- **Path**: `/users/my_uid`
- **User**: `my_uid`
- **Description**: Attacker sets an arbitrary creation timestamp instead of the server's authoritative `request.time`.
- **Payload**:
  ```json
  {
    "username": "NiceName",
    "email": "user@gmail.com",
    "createdAt": "2020-01-01T00:00:00Z"
  }
  ```

### Payload 3: Excessively Large Username Injection (DoS/Abuse)
- **Path**: `/users/my_uid`
- **User**: `my_uid`
- **Description**: Attacker injects a massive 1MB string as a username to abuse database storage or cause client crashes.
- **Payload**:
  ```json
  {
    "username": "A_VERY_VERY_LONG_STRING_THAT_EXCEEDS_MAX_CHARACTER_LIMITS_OF_25_CHARACTERS_FOR_USERNAME_...",
    "email": "user@gmail.com",
    "createdAt": "request.time"
  }
  ```

### Payload 4: Invalid Field Type in User profile
- **Path**: `/users/my_uid`
- **User**: `my_uid`
- **Description**: Attacker sends a boolean for `username` instead of a string.
- **Payload**:
  ```json
  {
    "username": true,
    "email": "user@gmail.com",
    "createdAt": "request.time"
  }
  ```

### Payload 5: Write Ghost Properties on User Profile Create
- **Path**: `/users/my_uid`
- **User**: `my_uid`
- **Description**: Attempts shadow write of custom admin status or premium privileges.
- **Payload**:
  ```json
  {
    "username": "NicePlayer",
    "email": "user@gmail.com",
    "createdAt": "request.time",
    "isAdmin": true,
    "roles": ["admin"]
  }
  ```

### Payload 6: Modify Immutable Field (createdAt)
- **Path**: `/users/my_uid`
- **User**: `my_uid`
- **Description**: Tries to modify their original registration time.
- **Payload**:
  ```json
  {
    "username": "UpdatedName",
    "email": "user@gmail.com",
    "createdAt": "2022-12-31T23:59:59Z"
  }
  ```

### Payload 7: Accessing another user's Friends List
- **Path**: `/users/victim_uid/friends/friend_uid`
- **User**: `attacker_uid`
- **Description**: Tries to read or view friends of another player.
- **Payload**: (GET / READ Attempt)

### Payload 8: Poisoning victim's Friends List
- **Path**: `/users/victim_uid/friends/new_friend`
- **User**: `attacker_uid`
- **Description**: Attacker attempts to insert a friend entry directly under a victim's private space.
- **Payload**:
  ```json
  {
    "uid": "new_friend",
    "username": "FriendName",
    "addedAt": "request.time"
  }
  ```

### Payload 9: Friend UID poisoning mismatch
- **Path**: `/users/my_uid/friends/target_friend_uid`
- **User**: `my_uid`
- **Description**: Attacker tries to insert a different UID inside the friend document than its path ID.
- **Payload**:
  ```json
  {
    "uid": "malicious_spoofed_uid",
    "username": "SomeFriend",
    "addedAt": "request.time"
  }
  ```

### Payload 10: Missing required keys on Friends entry
- **Path**: `/users/my_uid/friends/friend_uid`
- **User**: `my_uid`
- **Description**: Creates a corrupt friend entry without an addedAt timestamp.
- **Payload**:
  ```json
  {
    "uid": "friend_uid",
    "username": "FriendName"
  }
  ```

### Payload 11: Room ID Character Poisoning (Injection attempt)
- **Path**: `/rooms/malicious_sql_or_html_injection_code_<>`
- **User**: `my_uid`
- **Description**: Attacker uses special symbol injections in the room code path.
- **Payload**: (Create Room attempt with invalid roomId)

### Payload 12: Blanket Read of User Profiles (Scraping)
- **Path**: `/users`
- **User**: `attacker_uid`
- **Description**: Attempts a blanket, unfiltered list query to scrape emails and usernames.
- **Payload**: (LIST Attempt)

---

## 3. Test Runner Outline (firestore.rules.test.ts)
```typescript
import { assertFails, assertSucceeds, initializeTestApp } from '@firebase/rules-unit-testing';

// Verification test suite demonstrating validation of data invariants
describe("Ludo Fortress Rules Tests", () => {
  it("rejects unauthorized user writes", async () => {
    const app = initializeTestApp({ projectId: "test-ludo", auth: { uid: "attacker" } });
    const db = app.firestore();
    const ref = db.collection("users").doc("victim");
    await assertFails(ref.set({ username: "Hacked", email: "hacked@yahoo.com", createdAt: new Date() }));
  });
});
```
