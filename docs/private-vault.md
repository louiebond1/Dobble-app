# Private messaging vault

## Simple first-time pairing (recommended)
The hosting operator installs a SHA-256 hash of a random, expiring setup link token
(`VAULT_SETUP_TOKEN_SHA256` and Unix milliseconds in `VAULT_SETUP_EXPIRES_AT`).
Louie opens the one-time link containing that token in its URL fragment. His phone
generates the encryption key, Louie's access token and Ariel's one-use invitation
token locally, then confirms the passkey before provision is attempted. The host
stores only hashes. The token is consumed by the atomic creation of the identity
record and never allows replacement of an existing vault or message history.
The owner copies the one-time invitation link from the unlocked conversation and
gives it directly to Ariel. Her phone creates its own access token and passkey,
then consumes the invitation. Reuse is rejected. URL fragments are removed from
browser history immediately, but a copied or intercepted unused link can be used
by its holder; share it privately, not in ordinary chat or public links.
Save your own recovery code in a trusted password manager after setup.
If a claim response is interrupted, the PRF-wrapped pending credentials persist
and another passkey unlock retries safely. The persistent identity record contains
only hashes and is stored on the existing volume, mode 0600.

## Manual provisioning / recovery (advanced)
The game has no identity accounts. The two game nicknames are **not** authentication.
This vault stays fail-closed until distinct SHA-256 hashes of two independently generated
256-bit access codes are configured. Do not add the raw access codes or encryption key to
hosting variables, source code, chat, deployment logs or analytics.

1. Open the private vault, tap **First-time setup · Generate private codes**, then generate
   the three codes locally. Save them securely; each person's complete setup code
   combines their own access code and the shared encryption key. A pre-authentication
   draft stays in memory for up to ten minutes while switching apps; it is hidden in the
   background and cleared on timeout, navigation/reload or closing the setup screen.
   It is never written to persistent storage. Copy only the two hosting hashes to share
   with the host. Copying a private setup code or recovery kit exposes it to the device
   clipboard and its sync/clipboard-history features, so save it in a trusted password
   manager and do not send it in chat.
   Alternatively, on a trusted local machine run `node scripts/vault-provision.js` (not on the server).
2. Configure only the two printed hash values as host environment variables
   `VAULT_LOUIE_TOKEN_SHA256` and `VAULT_ARIEL_TOKEN_SHA256`. Deploy/use HTTPS.
3. In person, give Ariel only her own access code and the same shared random encryption key.
   Keep Louie's access code separate. On each phone, triple-tap the heart on the home
   screen, paste the complete setup code (or enter the two individual codes), and continue. The access code determines the sender role;
   it is not based on a name chosen by the user.
4. Tap Create passkey, verify yourself with the platform prompt (e.g. Face ID),
   then tap Confirm passkey and verify again. The vault writes its encrypted local
   credential bundle only after the WebAuthn PRF extension returns a valid secret
   from that exact platform credential. No app password fallback is available.
5. Next time, triple-tap and choose Unlock with Face ID / passkey. Your device
   authenticates you before returning the PRF output. Send a test message and
   confirm it decrypts on the other phone. Keep the setup codes offline somewhere
   secure, because replacing or resetting a phone requires re-enrolment. The codes
   are high-entropy bearer capabilities, not strictly single-use; revoke/rotate
   a leaked access code immediately. Never begin with sensitive content before
   verifying setup and commissioning a security review.

Token rotation: replace the relevant SHA-256 hash on the host and remove/re-enrol
that device with the new corresponding access token. Do not change the shared
encryption key while retaining old messages; migration/rekey is not implemented.

## Security and limits
- HTTPS plus client-side AES-256-GCM authenticated encryption with independent random
  nonces per message and sender/ID associated data. The shared key is 256 random bits,
  not derived from a short password. The host holds only access-code hashes and
  ciphertext, IV, message ID and sender label. Sender/timing/length/traffic metadata
  can still be visible to the host.
- Each device stores only an AES-GCM wrapped copy of its setup, using a 256-bit
  WebAuthn PRF output from its enrolled platform passkey, with HKDF-SHA256 context
  separation, a unique random salt, and a fresh IV. User verification is required;
  unsupported PRF, incorrect origin/RP/credential, or a missing UV flag fails closed.
  No biometrics, raw PRF output, or plaintext credentials are persisted. The passkey
  protects local credentials; it is not a server-side WebAuthn login. Apple may sync
  passkeys or allow its device passcode fallback; websites can't enforce Face ID only.
  The user verification proves control of the configured passkey, not the person's
  real-world identity. The first setup must be performed by Ariel/Louie in person.
  If a previous development preview used password wrapping, re-enrol with offline codes;
  obsolete version-1 local records are removed after successful passkey setup.
- No plaintext history, analytics, push notifications, third-party scripts, or
  cached message API responses. Lock on backgrounding, navigation or idle; JavaScript
  cannot promise physical memory erasure. Screen recording is not preventable in a PWA.
- Authorization is a bearer capability per person, not hardware-bound. Do not copy
  or share it. Only two access credentials are accepted, but copies of a valid code
  could be used on another device. This web implementation supports native passkey
  prompts (including Face ID on compatible Apple devices), not exclusive biometric
  authentication or server-verified hardware device attestation.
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
