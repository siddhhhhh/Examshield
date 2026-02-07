import crypto from 'crypto';

/**
 * Compute the next audit log hash for the chain.
 * hash = SHA256(previousLogHash + canonical event payload)
 * @param {string} previousLogHash - Hash of the previous log entry (use 'GENESIS' for first)
 * @param {string} eventType
 * @param {object} eventData
 * @param {Date} serverTimestamp
 * @param {Date|null} [clientTimestamp]
 * @returns {string} hex digest
 */
export function computeAuditHash(previousLogHash, eventType, eventData, serverTimestamp, clientTimestamp = null) {
  const payload = {
    eventType,
    eventData,
    serverTimestamp: serverTimestamp.toISOString(),
    ...(clientTimestamp && { clientTimestamp: clientTimestamp.toISOString() }),
  };
  const canonical = JSON.stringify(payload, Object.keys(payload).sort());
  const input = previousLogHash + canonical;
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}
