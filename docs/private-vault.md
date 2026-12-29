# Private messaging vault

## Provision (before use)
The game has no identity accounts. The two game nicknames are **not** authentication.
This vault stays fail-closed until distinct SHA-256 hashes of two independently generated
256-bit access codes are configured. Do not add the raw access codes or encryption key to
hosting variables, source code, chat, deployment logs or analytics.

1. On a trusted local machine, run `node scripts/vault-provision.js` (not on the server).
2. Configure only the two printed hash values as host environment variables
   `VAULT_LOUIE_TOKEN_SHA256` and `VAULT_ARIEL_TOKEN_SHA256`. Deploy/use HTTPS.
3. On each phone, tap the heart at the top of the home screen three times within a second.
   Enter your own access code, the same shared random encryption key (exchange in person),
   and your own long unique password. Enter the codes manually on each phone. Keep an
   offline recovery copy somewhere secure. Lost codes cannot be recovered from the host.
4. Send a test message and confirm it decrypts on the other phone. Never begin with
   sensitive content before verifying setup and commissioning a security review.

Token rotation: replace the relevant SHA-256 hash on the host and remove/re-enrol
that device with the new corresponding access token. Do not change the shared
encryption key while retaining old messages; migration/rekey is not implemented.

## Security and limits
- HTTPS plus client-side AES-256-GCM authenticated encryption with independent random
  nonces per message and sender/ID associated data. The shared key is 256 random bits,
  not derived from a short password. The host holds only access-code hashes and
  ciphertext, IV, message ID and sender label. Sender/timing/length/traffic metadata
  can still be visible to the host.
- Each device stores only an AES-GCM wrapped copy of its setup, using a local
  password-derived key (PBKDF2-SHA256, unique random salt, 600,000 rounds). Use at least
  six random words. It is possible to attack a copied wrapped bundle offline.
- No plaintext history, analytics, push notifications, third-party scripts, or
  cached message API responses. Lock on backgrounding, navigation or idle; JavaScript
  cannot promise physical memory erasure. Screen recording is not preventable in a PWA.
- Authorization is a bearer capability per person, not hardware-bound. Do not copy
  or share it. Only two credentials are accepted, but copies of a valid code
  could be used on another device. No Face ID or device attestation in this web version.
- Not Signal, not independently audited, not forward-secret: compromise of the shared
  key exposes past and future ciphertext. A malicious hosting operator or same-origin
  compromised app/service-worker update could serve hostile JavaScript and steal secrets.
  For truly high-risk messaging, use a mature audited native protocol/client; a hardened
  independent origin and externally reviewed distribution are further work.
- Single-process persistent-volume store; do not run multiple writing instances.
  The server refuses additional messages at 2,000 instead of deleting old ones.
  Text only, no attachments yet.

The triple tap is convenience and discretion, not authentication; knowledge of the URL
doesn't reveal conversation contents. Do not promise absolute security or advertise this
as safer than WhatsApp/Signal without independent security validation.
