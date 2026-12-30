import React, { useState, useEffect } from 'react';
import { chefApi } from '../../lib/chefApi';
import {
  ShieldAlert, Lock, AlertTriangle, Key, Plus, Trash2, ShieldCheck,
  Eye, Laptop, Download, Upload, Play, CheckCircle2, XCircle
} from 'lucide-react';
import ChefStepUpModal from './ChefStepUpModal';

// Cryptographic helpers for WebAuthn binary conversion
function base64urlToBytes(base64url) {
  let base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) base64 += '=';
  const binStr = window.atob(base64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64url(bytes) {
  let binStr = '';
  for (let i = 0; i < bytes.length; i++) {
    binStr += String.fromCharCode(bytes[i]);
  }
  const base64 = window.btoa(binStr);
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

export default function ChefSecurityCenter() {
  const [auditLogs, setAuditLogs] = useState([]);
  const [allowlist, setAllowlist] = useState([]);
  const [devices, setDevices] = useState([]);
  const [penTestReport, setPenTestReport] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const [newIp, setNewIp] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [lockdownMessage, setLockdownMessage] = useState('');
  const [passkeyName, setPasskeyName] = useState('');
  const [restoreJson, setRestoreJson] = useState('');

  // Step-up verification modal state
  const [stepUp, setStepUp] = useState({
    isOpen: false,
    actionLabel: '',
    confirmWord: null,
    onSuccess: null,
  });

  const loadSecurityData = async () => {
    setIsLoading(true);
    try {
      const [logsRes, ipsRes, devicesRes] = await Promise.all([
        chefApi.getAuditLogs(60),
        chefApi.getIpAllowlist(),
        chefApi.getDevices(),
      ]);

      if (logsRes.success) setAuditLogs(logsRes.logs);
      if (ipsRes.success) setAllowlist(ipsRes.ips);
      if (devicesRes.success) setDevices(devicesRes.devices);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSecurityData();
  }, []);

  const handleAddIp = (e) => {
    e.preventDefault();
    if (!newIp) return;

    setStepUp({
      isOpen: true,
      actionLabel: `Add IP '${newIp}' to Access Allowlist`,
      confirmWord: null,
      onSuccess: async (stepUpToken) => {
        try {
          await chefApi.addIpAllowlist(newIp, newDesc, stepUpToken);
          setNewIp('');
          setNewDesc('');
          await loadSecurityData();
        } catch (err) {
          alert(err.message || 'Failed to add IP');
        }
      }
    });
  };

  const handleRemoveIp = (id, ipAddress) => {
    setStepUp({
      isOpen: true,
      actionLabel: `Remove IP '${ipAddress}' from Access Allowlist`,
      confirmWord: null,
      onSuccess: async (stepUpToken) => {
        try {
          await chefApi.removeIpAllowlist(id, stepUpToken);
          await loadSecurityData();
        } catch (err) {
          alert(err.message || 'Failed to remove IP');
        }
      }
    });
  };

  const handleApproveDevice = (id, name) => {
    setStepUp({
      isOpen: true,
      actionLabel: `Authorize & Approve Device '${name}'`,
      confirmWord: null,
      onSuccess: async (stepUpToken) => {
        try {
          await chefApi.approveDevice(id, stepUpToken);
          await loadSecurityData();
        } catch (err) {
          alert(err.message || 'Failed to approve device');
        }
      }
    });
  };

  const handleDeleteDevice = (id, name) => {
    setStepUp({
      isOpen: true,
      actionLabel: `Revoke & Remove Device '${name}'`,
      confirmWord: 'DELETE',
      onSuccess: async (stepUpToken) => {
        try {
          await chefApi.deleteDevice(id, stepUpToken);
          await loadSecurityData();
        } catch (err) {
          alert(err.message || 'Failed to delete device');
        }
      }
    });
  };

  const handleRegisterPasskey = async () => {
    try {
      const options = await chefApi.getPasskeyRegisterOptions();
      
      const challengeBytes = base64urlToBytes(options.challenge);
      const userIdBytes = base64urlToBytes(options.user.id);

      const credentialCreationOptions = {
        publicKey: {
          challenge: challengeBytes,
          rp: options.rp,
          user: {
            ...options.user,
            id: userIdBytes,
          },
          pubKeyCredParams: options.pubKeyCredParams,
          timeout: options.timeout,
          attestation: options.attestation,
        }
      };

      const credential = await navigator.credentials.create(credentialCreationOptions);

      const formattedCredential = {
        id: credential.id,
        rawId: bytesToBase64url(new Uint8Array(credential.rawId)),
        type: credential.type,
        response: {
          clientDataJSON: bytesToBase64url(new Uint8Array(credential.response.clientDataJSON)),
          attestationObject: bytesToBase64url(new Uint8Array(credential.response.attestationObject)),
        }
      };

      await chefApi.verifyPasskeyRegister(formattedCredential, passkeyName || 'Owner Security Key');
      alert('Passkey / WebAuthn security key registered successfully!');
      setPasskeyName('');
      await loadSecurityData();
    } catch (err) {
      alert(err.message || 'Failed to register Passkey');
    }
  };

  const handleExportBackup = () => {
    setStepUp({
      isOpen: true,
      actionLabel: 'Export AES-256 Encrypted Database Snapshot',
      confirmWord: null,
      onSuccess: async (stepUpToken) => {
        try {
          const res = await chefApi.exportBackup(stepUpToken);
          const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(res.backup, null, 2));
          const downloadAnchor = document.createElement('a');
          downloadAnchor.setAttribute("href", dataStr);
          downloadAnchor.setAttribute("download", res.filename || "goorder-backup.json");
          document.body.appendChild(downloadAnchor);
          downloadAnchor.click();
          downloadAnchor.remove();
        } catch (err) {
          alert(err.message || 'Failed to export backup');
        }
      }
    });
  };

  const handleRestoreBackup = () => {
    if (!restoreJson) return alert('Please paste encrypted backup JSON payload first');
    let parsed;
    try {
      parsed = JSON.parse(restoreJson);
    } catch {
      return alert('Invalid JSON payload format');
    }

    setStepUp({
      isOpen: true,
      actionLabel: 'RESTORE DATABASE FROM ENCRYPTED BACKUP',
      confirmWord: 'RESTORE',
      onSuccess: async (stepUpToken) => {
        try {
          const res = await chefApi.restoreBackup(parsed, stepUpToken);
          alert(res.message);
          setRestoreJson('');
          await loadSecurityData();
        } catch (err) {
          alert(err.message || 'Failed to restore backup');
        }
      }
    });
  };

  const handleRunPenTest = async () => {
    try {
      const res = await chefApi.runPenTest();
      setPenTestReport(res);
    } catch (err) {
      alert(err.message || 'Failed to run penetration test runner');
    }
  };

  const handleEmergencyLockdown = () => {
    setStepUp({
      isOpen: true,
      actionLabel: 'Enable Emergency Platform-Wide Maintenance Mode',
      confirmWord: 'MAINTENANCE',
      onSuccess: async (stepUpToken) => {
        try {
          const res = await chefApi.toggleEmergencyLockdown(true, stepUpToken);
          setLockdownMessage(res.message);
          setTimeout(() => setLockdownMessage(''), 5000);
        } catch (err) {
          alert(err.message || 'Failed to trigger emergency lockdown');
        }
      }
    });
  };

  if (isLoading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '16rem', color: 'var(--admin-accent)', fontFamily: 'monospace', fontSize: '0.875rem' }}>
        <div style={{
          width: '1.25rem', height: '1.25rem',
          border: '2px solid var(--admin-accent)',
          borderTopColor: 'transparent',
          borderRadius: '50%',
          animation: 'spin 0.7s linear infinite',
          marginRight: '0.75rem'
        }} />
        Loading Security Audit Logs &amp; Zero Trust Telemetry Controls...
      </div>
    );
  }

  const cardStyle = {
    background: 'var(--admin-card-bg)',
    border: '1px solid var(--admin-border)',
    borderRadius: '0.875rem',
    padding: '1.25rem',
    boxShadow: '0 2px 12px rgba(139,58,32,0.06)',
  };

  const labelStyle = {
    fontSize: '0.65rem',
    fontFamily: 'monospace',
    fontWeight: 700,
    color: 'var(--admin-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
  };

  const inputStyle = {
    width: '100%',
    padding: '0.5rem 0.75rem',
    borderRadius: '0.5rem',
    background: 'var(--admin-bg)',
    border: '1px solid var(--admin-border)',
    color: 'var(--admin-text)',
    fontFamily: 'monospace',
    fontSize: '0.75rem',
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color 0.2s',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>

      {/* Header */}
      <div style={{
        ...cardStyle,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '1rem',
      }}>
        <div>
          <h2 style={{
            fontSize: '0.95rem',
            fontWeight: 800,
            fontFamily: 'monospace',
            color: 'var(--admin-accent)',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            margin: 0,
          }}>
            <ShieldAlert style={{ width: '1.1rem', height: '1.1rem', color: '#b91c1c' }} />
            Zero Trust Root Security &amp; Audit Log Center
          </h2>
          <p style={{ ...labelStyle, marginTop: '0.25rem', fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>
            Defense-in-depth security envelope: Passkeys, device binding, encrypted backups, and OWASP Pen-Testing.
          </p>
        </div>

        <button
          onClick={handleEmergencyLockdown}
          style={{
            padding: '0.6rem 1rem',
            borderRadius: '0.625rem',
            background: '#fef2f2',
            border: '1.5px solid #fca5a5',
            color: '#b91c1c',
            fontFamily: 'monospace',
            fontSize: '0.72rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            cursor: 'pointer',
            transition: 'background 0.18s',
          }}
          onMouseEnter={e => e.currentTarget.style.background = '#fee2e2'}
          onMouseLeave={e => e.currentTarget.style.background = '#fef2f2'}
        >
          <Lock style={{ width: '0.875rem', height: '0.875rem' }} />
          Trigger Emergency Lockdown
        </button>
      </div>

      {/* Lockdown alert */}
      {lockdownMessage && (
        <div style={{
          padding: '0.875rem 1rem',
          borderRadius: '0.625rem',
          background: '#fef2f2',
          border: '1.5px solid #fca5a5',
          color: '#b91c1c',
          fontSize: '0.75rem',
          fontFamily: 'monospace',
          fontWeight: 600,
        }}>
          🚨 {lockdownMessage}
        </div>
      )}

      {/* Main grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.5rem' }}>

        {/* Audit Log Stream — 2/3 width */}
        <div style={{ ...cardStyle, gridColumn: 'span 2', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--admin-border)', paddingBottom: '0.75rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, fontFamily: 'monospace', color: 'var(--admin-text)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Immutable Platform Audit Stream
            </span>
            <span style={{ ...labelStyle, fontWeight: 400 }}>Read-Only Database Audit Logs</span>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: 'monospace', fontSize: '0.72rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--admin-border)' }}>
                  {['Timestamp', 'Action', 'Category', 'Level', 'IP Address'].map(h => (
                    <th key={h} style={{ ...labelStyle, padding: '0 0 0.5rem 0', textAlign: 'left', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ padding: '2rem 0', textAlign: 'center', color: 'var(--admin-muted)', fontFamily: 'monospace', fontSize: '0.75rem' }}>
                      No audit log entries found.
                    </td>
                  </tr>
                ) : auditLogs.map(log => (
                  <tr key={log.id} style={{ borderBottom: '1px solid var(--admin-border)', transition: 'background 0.15s' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(139,58,32,0.04)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                  >
                    <td style={{ padding: '0.6rem 0', color: 'var(--admin-muted)', whiteSpace: 'nowrap' }}>
                      {new Date(log.createdAt).toLocaleTimeString()}
                    </td>
                    <td style={{ padding: '0.6rem 0.5rem 0.6rem 0', fontWeight: 700, color: 'var(--admin-accent)', whiteSpace: 'nowrap' }}>
                      {log.action}
                    </td>
                    <td style={{ padding: '0.6rem 0.5rem 0.6rem 0', color: 'var(--admin-text)' }}>
                      {log.category}
                    </td>
                    <td style={{ padding: '0.6rem 0.5rem 0.6rem 0' }}>
                      <span style={{
                        padding: '0.125rem 0.5rem',
                        borderRadius: '0.25rem',
                        fontSize: '0.625rem',
                        fontWeight: 700,
                        ...(log.level === 'CRITICAL' || log.level === 'WARN'
                          ? { background: '#fef2f2', color: '#b91c1c', border: '1px solid #fca5a5' }
                          : { background: 'var(--admin-bg)', color: 'var(--admin-muted)', border: '1px solid var(--admin-border)' }
                        )
                      }}>
                        {log.level}
                      </span>
                    </td>
                    <td style={{ padding: '0.6rem 0', color: 'var(--admin-muted)' }}>
                      {log.ipAddress}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* IP Allowlist Manager — 1/3 width */}
        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h3 style={{
            fontSize: '0.75rem', fontWeight: 800, fontFamily: 'monospace',
            color: 'var(--admin-text)', textTransform: 'uppercase', letterSpacing: '0.06em',
            borderBottom: '1px solid var(--admin-border)', paddingBottom: '0.75rem', margin: 0,
            display: 'flex', alignItems: 'center', gap: '0.4rem',
          }}>
            <Key style={{ width: '0.875rem', height: '0.875rem', color: 'var(--admin-accent)' }} />
            IP Access Restrictions
          </h3>

          <form onSubmit={handleAddIp} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <input
              type="text"
              required
              value={newIp}
              onChange={e => setNewIp(e.target.value)}
              placeholder="e.g. 192.168.1.100"
              style={inputStyle}
              onFocus={e => e.target.style.borderColor = 'var(--admin-accent)'}
              onBlur={e => e.target.style.borderColor = 'var(--admin-border)'}
            />
            <input
              type="text"
              value={newDesc}
              onChange={e => setNewDesc(e.target.value)}
              placeholder="Description (Optional)"
              style={inputStyle}
              onFocus={e => e.target.style.borderColor = 'var(--admin-accent)'}
              onBlur={e => e.target.style.borderColor = 'var(--admin-border)'}
            />
            <button
              type="submit"
              style={{
                width: '100%',
                padding: '0.5rem',
                borderRadius: '0.5rem',
                background: 'var(--admin-accent)',
                border: 'none',
                color: '#fff',
                fontFamily: 'monospace',
                fontSize: '0.72rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.35rem',
                cursor: 'pointer',
                transition: 'opacity 0.18s',
              }}
              onMouseEnter={e => e.currentTarget.style.opacity = '0.85'}
              onMouseLeave={e => e.currentTarget.style.opacity = '1'}
            >
              <Plus style={{ width: '0.875rem', height: '0.875rem' }} />
              Allow IP Address
            </button>
          </form>

          <div style={{ borderTop: '1px solid var(--admin-border)', paddingTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {allowlist.length === 0 ? (
              <div style={{ fontSize: '0.72rem', fontFamily: 'monospace', color: 'var(--admin-muted)', textAlign: 'center', padding: '1.5rem 0' }}>
                No IP restrictions active. All network addresses permitted.
              </div>
            ) : (
              allowlist.map(item => (
                <div key={item.id} style={{
                  padding: '0.6rem 0.75rem',
                  borderRadius: '0.5rem',
                  background: 'var(--admin-bg)',
                  border: '1px solid var(--admin-border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontFamily: 'monospace',
                  fontSize: '0.72rem',
                }}>
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--admin-accent)' }}>{item.ipAddress}</div>
                    <div style={{ fontSize: '0.625rem', color: 'var(--admin-muted)' }}>{item.description}</div>
                  </div>
                  <button
                    onClick={() => handleRemoveIp(item.id, item.ipAddress)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#b91c1c', padding: '0.25rem' }}
                    title="Remove IP"
                  >
                    <Trash2 style={{ width: '0.875rem', height: '0.875rem' }} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

      </div>

      {/* Grid Row 2: Enrolled Devices & WebAuthn Passkeys */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1.5rem' }}>

        {/* Enrolled Trusted Devices */}
        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h3 style={{
            fontSize: '0.75rem', fontWeight: 800, fontFamily: 'monospace',
            color: 'var(--admin-text)', textTransform: 'uppercase', letterSpacing: '0.06em',
            borderBottom: '1px solid var(--admin-border)', paddingBottom: '0.75rem', margin: 0,
            display: 'flex', alignItems: 'center', gap: '0.4rem',
          }}>
            <Laptop style={{ width: '0.875rem', height: '0.875rem', color: 'var(--admin-accent)' }} />
            Zero Trust Enrolled Devices (Layer 2 &amp; 6)
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {devices.length === 0 ? (
              <div style={{ fontSize: '0.72rem', fontFamily: 'monospace', color: 'var(--admin-muted)', textAlign: 'center', padding: '1rem 0' }}>
                No enrolled devices registered. First connection will auto-enroll.
              </div>
            ) : (
              devices.map(dev => (
                <div key={dev.id} style={{
                  padding: '0.75rem',
                  borderRadius: '0.5rem',
                  background: 'var(--admin-bg)',
                  border: '1px solid var(--admin-border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontFamily: 'monospace',
                  fontSize: '0.72rem',
                }}>
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--admin-text)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      {dev.deviceName}
                      <span style={{
                        padding: '0.1rem 0.4rem',
                        borderRadius: '0.2rem',
                        fontSize: '0.6rem',
                        fontWeight: 700,
                        ...(dev.approved ? { background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0' } : { background: '#fffbeb', color: '#b45309', border: '1px solid #fde68a' })
                      }}>
                        {dev.approved ? 'APPROVED' : 'PENDING'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.625rem', color: 'var(--admin-muted)', marginTop: '0.2rem' }}>
                      ID: {dev.deviceId} • Last active: {new Date(dev.lastUsedAt).toLocaleDateString()}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    {!dev.approved && (
                      <button
                        onClick={() => handleApproveDevice(dev.id, dev.deviceName)}
                        style={{ padding: '0.25rem 0.5rem', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#047857', borderRadius: '0.25rem', cursor: 'pointer', fontWeight: 700, fontSize: '0.65rem' }}
                      >
                        Approve
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteDevice(dev.id, dev.deviceName)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#b91c1c', padding: '0.25rem' }}
                      title="Revoke Device"
                    >
                      <Trash2 style={{ width: '0.875rem', height: '0.875rem' }} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* WebAuthn Passkeys & Hardware Security Keys */}
        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h3 style={{
            fontSize: '0.75rem', fontWeight: 800, fontFamily: 'monospace',
            color: 'var(--admin-text)', textTransform: 'uppercase', letterSpacing: '0.06em',
            borderBottom: '1px solid var(--admin-border)', paddingBottom: '0.75rem', margin: 0,
            display: 'flex', alignItems: 'center', gap: '0.4rem',
          }}>
            <Key style={{ width: '0.875rem', height: '0.875rem', color: 'var(--admin-accent)' }} />
            WebAuthn Passkeys &amp; YubiKey (Layer 5)
          </h3>

          <p style={{ fontSize: '0.72rem', fontFamily: 'monospace', color: 'var(--admin-muted)', margin: 0 }}>
            Register Touch ID, Windows Hello, or YubiKey hardware security keys for cryptographic authentication.
          </p>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              type="text"
              value={passkeyName}
              onChange={e => setPasskeyName(e.target.value)}
              placeholder="Key Name (e.g. YubiKey 5C / Macbook TouchID)"
              style={inputStyle}
            />
            <button
              onClick={handleRegisterPasskey}
              style={{
                padding: '0.5rem 1rem',
                borderRadius: '0.5rem',
                background: 'var(--admin-accent)',
                border: 'none',
                color: '#fff',
                fontFamily: 'monospace',
                fontSize: '0.72rem',
                fontWeight: 700,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
              }}
            >
              + Register Passkey
            </button>
          </div>
        </div>

      </div>

      {/* Grid Row 3: Encrypted Database Backups & Pen-Test Audit */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1.5rem' }}>

        {/* Encrypted Database Backups */}
        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <h3 style={{
            fontSize: '0.75rem', fontWeight: 800, fontFamily: 'monospace',
            color: 'var(--admin-text)', textTransform: 'uppercase', letterSpacing: '0.06em',
            borderBottom: '1px solid var(--admin-border)', paddingBottom: '0.75rem', margin: 0,
            display: 'flex', alignItems: 'center', gap: '0.4rem',
          }}>
            <Download style={{ width: '0.875rem', height: '0.875rem', color: 'var(--admin-accent)' }} />
            AES-256 Encrypted Database Backups (Layer 21)
          </h3>

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button
              onClick={handleExportBackup}
              style={{
                flex: 1,
                padding: '0.6rem',
                borderRadius: '0.5rem',
                background: 'var(--admin-accent)',
                color: '#fff',
                border: 'none',
                fontFamily: 'monospace',
                fontSize: '0.72rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
              }}
            >
              <Download style={{ width: '0.875rem', height: '0.875rem' }} />
              Export Encrypted Snapshot
            </button>
          </div>

          <div style={{ borderTop: '1px solid var(--admin-border)', paddingTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.68rem', fontFamily: 'monospace', fontWeight: 700, color: 'var(--admin-muted)', textTransform: 'uppercase' }}>
              Restore From Encrypted JSON Payload
            </span>
            <textarea
              rows={3}
              value={restoreJson}
              onChange={e => setRestoreJson(e.target.value)}
              placeholder="Paste encrypted backup JSON ({ iv, authTag, encryptedData })..."
              style={{ ...inputStyle, resize: 'none' }}
            />
            <button
              onClick={handleRestoreBackup}
              style={{
                padding: '0.5rem',
                borderRadius: '0.5rem',
                background: '#fef2f2',
                border: '1px solid #fca5a5',
                color: '#b91c1c',
                fontFamily: 'monospace',
                fontSize: '0.72rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
              }}
            >
              <Upload style={{ width: '0.875rem', height: '0.875rem' }} />
              Restore Database Snapshot (Step-Up Required)
            </button>
          </div>
        </div>

        {/* OWASP Pen-Test Simulation */}
        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--admin-border)', paddingBottom: '0.75rem' }}>
            <h3 style={{
              fontSize: '0.75rem', fontWeight: 800, fontFamily: 'monospace',
              color: 'var(--admin-text)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: 0,
              display: 'flex', alignItems: 'center', gap: '0.4rem',
            }}>
              <Play style={{ width: '0.875rem', height: '0.875rem', color: 'var(--admin-accent)' }} />
              OWASP Top 10 Pen-Test Suite (Layer 25)
            </h3>

            <button
              onClick={handleRunPenTest}
              style={{
                padding: '0.4rem 0.75rem',
                borderRadius: '0.4rem',
                background: 'var(--admin-accent)',
                color: '#fff',
                border: 'none',
                fontFamily: 'monospace',
                fontSize: '0.68rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Run Security Audit
            </button>
          </div>

          {penTestReport ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', fontFamily: 'monospace', fontWeight: 800, color: 'var(--admin-accent)' }}>
                <span>Security Score</span>
                <span>{penTestReport.score}</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: '160px', overflowY: 'auto' }}>
                {penTestReport.report.map((item, idx) => (
                  <div key={idx} style={{
                    padding: '0.4rem 0.6rem',
                    borderRadius: '0.4rem',
                    background: 'var(--admin-bg)',
                    border: '1px solid var(--admin-border)',
                    fontSize: '0.68rem',
                    fontFamily: 'monospace',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}>
                    <div>
                      <div style={{ fontWeight: 700, color: 'var(--admin-text)' }}>{item.name}</div>
                      <div style={{ fontSize: '0.6rem', color: 'var(--admin-muted)' }}>{item.detail}</div>
                    </div>
                    {item.status === 'PASS' ? (
                      <CheckCircle2 style={{ width: '0.875rem', height: '0.875rem', color: '#059669', flexShrink: 0 }} />
                    ) : (
                      <XCircle style={{ width: '0.875rem', height: '0.875rem', color: '#d97706', flexShrink: 0 }} />
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div style={{ fontSize: '0.72rem', fontFamily: 'monospace', color: 'var(--admin-muted)', textAlign: 'center', padding: '2rem 0' }}>
              Click "Run Security Audit" to programmatically verify OWASP Top 10 vulnerabilities and platform security readiness.
            </div>
          )}
        </div>

      </div>

      {/* Step-Up Challenge overlay */}
      <ChefStepUpModal
        isOpen={stepUp.isOpen}
        onClose={() => setStepUp(s => ({ ...s, isOpen: false }))}
        onSuccess={(token) => stepUp.onSuccess(token)}
        actionLabel={stepUp.actionLabel}
        confirmWord={stepUp.confirmWord}
        danger={stepUp.confirmWord !== null}
      />

    </div>
  );
}
