'use strict';
// Run only on a trusted LOCAL computer. Never run in the host/server or CI.
const { randomBytes, createHash } = require('node:crypto');
const code = () => randomBytes(32).toString('base64url');
const hash = value => createHash('sha256').update(value, 'ascii').digest('hex');
const louie = code(), ariel = code(), shared = code();
console.log('Set only these TWO hashes as hosting environment variables:');
console.log('VAULT_LOUIE_TOKEN_SHA256=' + hash(louie));
console.log('VAULT_ARIEL_TOKEN_SHA256=' + hash(ariel));
console.log('\nKeep the following codes OFF the hosting server, repo, chat and logs.');
console.log('Louie access code: ' + louie);
console.log('Ariel access code: ' + ariel);
console.log('Shared encryption key (both phones, exchange in person): ' + shared);
