/**
 * Lightweight User Agent parser for audit logs.
 * Extracts OS, Browser, Device type from a user-agent string
 * without requiring any external dependency.
 */
export function parseUserAgent(ua = '') {
  const str = ua || '';

  // OS detection
  let os = 'Unknown OS';
  if (/Windows NT 10/.test(str))       os = 'Windows 10/11';
  else if (/Windows NT 6\.3/.test(str)) os = 'Windows 8.1';
  else if (/Windows NT 6\.1/.test(str)) os = 'Windows 7';
  else if (/Mac OS X/.test(str))        os = 'macOS';
  else if (/Android/.test(str))         os = 'Android';
  else if (/iPhone|iPad/.test(str))     os = 'iOS';
  else if (/Linux/.test(str))           os = 'Linux';

  // Browser detection
  let browser = 'Unknown Browser';
  if (/Edg\//.test(str))               browser = 'Microsoft Edge';
  else if (/OPR\/|Opera/.test(str))    browser = 'Opera';
  else if (/Chrome\//.test(str))       browser = 'Google Chrome';
  else if (/Firefox\//.test(str))      browser = 'Mozilla Firefox';
  else if (/Safari\//.test(str))       browser = 'Apple Safari';
  else if (/curl/.test(str))           browser = 'cURL';
  else if (/axios|node-fetch/.test(str)) browser = 'Node HTTP Client';

  // Device detection
  let device = 'Desktop';
  if (/Mobile|Android|iPhone|iPad/.test(str)) device = 'Mobile/Tablet';

  return { os, browser, device };
}
