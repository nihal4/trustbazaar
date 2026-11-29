#!/usr/bin/env node
// The current six-digit code of an authenticator setup key, for a laptop without the phone app (the staff console asks for it).
//   node scripts/demo/totp.js JXZE3E23FYPB3I2RMANX5BKA7OITLWDH
const crypto = require('crypto');
const secret = (process.argv[2] || '').replace(/\s/g, '').toUpperCase();
if (!/^[A-Z2-7]{16,}$/.test(secret)) { console.error('usage: node scripts/demo/totp.js SETUP-KEY'); process.exit(1); }
const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
let bits = '';
for (const ch of secret) bits += a.indexOf(ch).toString(2).padStart(5, '0');
const key = Buffer.from(bits.match(/.{8}/g).map((b) => parseInt(b, 2)));
const c = Buffer.alloc(8);
c.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
const h = crypto.createHmac('sha1', key).update(c).digest();
const o = h[h.length - 1] & 15;
const left = 30 - (Math.floor(Date.now() / 1000) % 30);
console.log(String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0') + `   (valid for ${left} more seconds)`);
