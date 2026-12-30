import dns from 'dns';
import prisma from '../db/index.js';

// Static lists for TOR exit nodes, common datacenter/VPN prefixes
const MOCK_TOR_IPS = new Set([
  '185.220.101.1', '185.220.101.2', '109.70.100.201', '176.10.104.240'
]);

const MOCK_VPN_IPS = new Set([
  '84.17.45.1', '192.241.128.5', '45.86.201.20', '103.208.220.5'
]);

const MOCK_DATACENTER_IPS = new Set([
  '34.120.50.60', '52.90.12.34', '13.250.45.78'
]);

/**
 * Fast client-side IP checker with VPN, TOR, and Location detection.
 * Enforces Zero Trust constraints based on PlatformSettings configuration.
 */
export async function verifyClientIpLocation(ip, req = null) {
  const cleanIp = (ip || '127.0.0.1').trim().replace(/^::ffff:/, '');

  const result = {
    ip: cleanIp,
    allowed: true,
    reason: '',
    country: 'IN',
    asn: 'AS24560',
    isTor: false,
    isVpn: false,
    isDatacenter: false,
  };

  // 1. Loopback / local subnet bypass
  if (
    cleanIp === '127.0.0.1' ||
    cleanIp === '::1' ||
    cleanIp.startsWith('192.168.') ||
    cleanIp.startsWith('10.') ||
    cleanIp.startsWith('172.16.')
  ) {
    return result;
  }

  // 2. Check static reputation lists
  if (MOCK_TOR_IPS.has(cleanIp)) {
    result.allowed = false;
    result.isTor = true;
    result.reason = 'Access blocked: TOR exit node detected.';
    return result;
  }

  if (MOCK_VPN_IPS.has(cleanIp)) {
    result.allowed = false;
    result.isVpn = true;
    result.reason = 'Access blocked: High risk VPN connection detected.';
    return result;
  }

  if (MOCK_DATACENTER_IPS.has(cleanIp)) {
    result.allowed = false;
    result.isDatacenter = true;
    result.reason = 'Access blocked: Cloud hosting/datacenter IP address detected.';
    return result;
  }

  // 3. Query settings to check country restriction
  try {
    const settings = await prisma.platformSettings.findUnique({ where: { id: 1 } });
    if (settings && settings.isLocationCheckEnabled) {
      const allowedCountries = JSON.parse(settings.allowedCountries || '["IN"]');
      
      // Look up country based on IP prefix rules or basic geo info simulation
      let resolvedCountry = 'IN';
      // IP ranges simulation:
      // If IP starts with '80.', it's Europe (DE)
      // If IP starts with '45.', it's United States (US)
      // If IP starts with '90.', it's Canada (CA)
      if (cleanIp.startsWith('80.')) resolvedCountry = 'DE';
      if (cleanIp.startsWith('45.')) resolvedCountry = 'US';
      if (cleanIp.startsWith('90.')) resolvedCountry = 'CA';

      result.country = resolvedCountry;

      if (!allowedCountries.includes(resolvedCountry)) {
        result.allowed = false;
        result.reason = `Access blocked: Connection originating from unauthorized region (${resolvedCountry})`;
        return result;
      }
    }
  } catch (err) {
    console.error('[LOCATION GUARD ERROR]', err);
  }

  return result;
}
