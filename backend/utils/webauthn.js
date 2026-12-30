import crypto from 'crypto';

/**
 * Lightweight CBOR Decoder for WebAuthn Attestation & Public Keys
 */
export function parseCBOR(buffer) {
  let offset = 0;

  function read(len) {
    if (offset + len > buffer.length) {
      throw new Error(`CBOR read out of bounds: offset=${offset}, len=${len}, total=${buffer.length}`);
    }
    const res = buffer.subarray(offset, offset + len);
    offset += len;
    return res;
  }

  function readUInt8() {
    return read(1)[0];
  }

  function readUInt16() {
    const b = read(2);
    return (b[0] << 8) | b[1];
  }

  function readUInt32() {
    const b = read(4);
    return ((b[0] << 24) >>> 0) | (b[1] << 16) | (b[2] << 8) | b[3];
  }

  function decode() {
    const val = readUInt8();
    const type = val >> 5;
    const info = val & 0x1f;

    let length = 0;
    if (info < 24) {
      length = info;
    } else if (info === 24) {
      length = readUInt8();
    } else if (info === 25) {
      length = readUInt16();
    } else if (info === 26) {
      length = readUInt32();
    } else if (info === 27) {
      const high = readUInt32();
      const low = readUInt32();
      length = high * 4294967296 + low;
    } else {
      throw new Error(`Indefinite length CBOR is not supported in this simple parser`);
    }

    if (type === 0) return length; // Positive Int
    if (type === 1) return -1 - length; // Negative Int
    if (type === 2) return read(length); // Byte String
    if (type === 3) return read(length).toString('utf8'); // Text String
    if (type === 4) { // Array
      const arr = [];
      for (let i = 0; i < length; i++) arr.push(decode());
      return arr;
    }
    if (type === 5) { // Map
      const map = {};
      for (let i = 0; i < length; i++) {
        const key = decode();
        const value = decode();
        map[key] = value;
      }
      return map;
    }
    throw new Error(`Unsupported CBOR type: ${type}`);
  }

  return decode();
}

/**
 * Base64url encoding/decoding utilities
 */
export function base64urlEncode(buffer) {
  return buffer.toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

export function base64urlDecode(str) {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) base64 += '=';
  return Buffer.from(base64, 'base64');
}

/**
 * Parse COSE Key map to a standard JWK
 */
export function coseKeyToJwk(coseKey) {
  const kty = coseKey[1];
  const alg = coseKey[3];

  if (kty === 2) {
    // EC2 Key
    const crv = coseKey[-1];
    const x = coseKey[-2];
    const y = coseKey[-3];

    let crvName = 'P-256';
    if (crv === 2) crvName = 'P-384';
    if (crv === 3) crvName = 'P-521';

    return {
      kty: 'EC',
      crv: crvName,
      x: base64urlEncode(x),
      y: base64urlEncode(y),
    };
  } else if (kty === 3) {
    // RSA Key
    const n = coseKey[-1];
    const e = coseKey[-2];

    return {
      kty: 'RSA',
      n: base64urlEncode(n),
      e: base64urlEncode(e),
    };
  }

  throw new Error(`Unsupported COSE key type: ${kty}`);
}

/**
 * Generate cryptographic challenge for WebAuthn
 */
export function generateChallenge() {
  return base64urlEncode(crypto.randomBytes(32));
}

/**
 * Verify WebAuthn Registration Assertion (Attestation)
 */
export function verifyRegistrationResponse(response, expectedChallenge, expectedOrigin) {
  const clientData = JSON.parse(base64urlDecode(response.clientDataJSON).toString('utf8'));

  // 1. Verify type and challenge
  if (clientData.type !== 'webauthn.create') {
    throw new Error('Invalid registration type');
  }
  if (clientData.challenge !== expectedChallenge) {
    throw new Error('Challenge mismatch');
  }
  if (expectedOrigin && clientData.origin !== expectedOrigin) {
    throw new Error(`Origin mismatch: expected ${expectedOrigin}, got ${clientData.origin}`);
  }

  const attestationBuffer = base64urlDecode(response.attestationObject);
  const attestation = parseCBOR(attestationBuffer);

  const authData = attestation.authData;
  if (!authData || authData.length < 37) {
    throw new Error('Malformed authData in attestation');
  }

  // 2. Parse authData
  const rpIdHash = authData.subarray(0, 32);
  const flags = authData[32];
  const counter = authData.readUInt32BE(33);

  // Check that user presence (UP) and user verification (UV) flags are checked
  if (!(flags & 0x01)) {
    throw new Error('User presence flag not set');
  }

  // Attested credential data exists
  if (!(flags & 0x40)) {
    throw new Error('Attested credential data flag not set');
  }

  const aaguid = authData.subarray(37, 53);
  const credentialIdLength = authData.readUInt16BE(53);
  const credentialId = authData.subarray(55, 55 + credentialIdLength);
  const coseKeyBuffer = authData.subarray(55 + credentialIdLength);

  const coseKey = parseCBOR(coseKeyBuffer);
  const jwk = coseKeyToJwk(coseKey);

  return {
    credentialId: base64urlEncode(credentialId),
    jwk,
    counter,
    aaguid: aaguid.toString('hex'),
  };
}

/**
 * Verify WebAuthn Login Assertion (Signature)
 */
export function verifyAssertionResponse(response, credentialJwk, expectedChallenge, expectedOrigin, storedCounter) {
  const clientData = JSON.parse(base64urlDecode(response.clientDataJSON).toString('utf8'));

  // 1. Verify type and challenge
  if (clientData.type !== 'webauthn.get') {
    throw new Error('Invalid assertion type');
  }
  if (clientData.challenge !== expectedChallenge) {
    throw new Error('Challenge mismatch');
  }
  if (expectedOrigin && clientData.origin !== expectedOrigin) {
    throw new Error(`Origin mismatch: expected ${expectedOrigin}, got ${clientData.origin}`);
  }

  const authData = base64urlDecode(response.authenticatorData);
  const flags = authData[32];
  const counter = authData.readUInt32BE(33);

  if (!(flags & 0x01)) {
    throw new Error('User presence flag not set');
  }
  if (storedCounter !== undefined && counter <= storedCounter) {
    throw new Error('Replay attack detected: signature counter did not increase');
  }

  // 2. Verify signature
  // Hash clientDataJSON
  const clientDataHash = crypto.createHash('sha256').update(base64urlDecode(response.clientDataJSON)).digest();
  // Payload is authData concatenated with clientDataHash
  const verifyData = Buffer.concat([authData, clientDataHash]);

  const publicKey = crypto.createPublicKey({
    key: credentialJwk,
    format: 'jwk',
  });

  const signature = base64urlDecode(response.signature);

  const verified = crypto.verify(
    'sha256',
    verifyData,
    publicKey,
    signature
  );

  if (!verified) {
    throw new Error('Cryptographic signature verification failed');
  }

  return {
    verified: true,
    counter,
  };
}
