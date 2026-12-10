import type { LedgerEntry } from '../types';
import { computeChannelRollups, formatUsd } from './cost';

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildLedgerCsv(entries: LedgerEntry[]): string {
  const headers = [
    'id',
    'timestamp',
    'provider',
    'model',
    'channel',
    'agent',
    'statusCode',
    'durationMs',
    'inputTokens',
    'outputTokens',
    'cacheReadTokens',
    'contextFillPct',
    'costUsd',
  ];
  const rows = entries.map((e) =>
    [
      e.id,
      e.timestamp,
      e.provider,
      e.model,
      e.channel,
      e.agent,
      e.statusCode,
      e.durationMs,
      e.inputTokens,
      e.outputTokens,
      e.cacheReadTokens,
      e.contextFillPct,
      e.costUsd,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export function buildLedgerMarkdown(entries: LedgerEntry[]): string {
  const totalCost = entries.reduce((s, e) => s + e.costUsd, 0);
  const channels = computeChannelRollups(entries);
  const lines = [
    '# TokenLedger Cost & Usage Report',
    '',
    `Generated: ${new Date().toISOString()}`,
    `Total Requests: ${entries.length} · Total Spend: ${formatUsd(totalCost)}`,
    '',
    '## Spend by Channel',
    '',
  ];

  for (const ch of channels) {
    lines.push(
      `- **#${ch.channel}** — ${formatUsd(ch.totalCostUsd)} (${ch.requests} reqs, ${ch.totalTokens.toLocaleString()} tok, ${ch.cacheHitPct}% cache hit, avg ${ch.avgContextFillPct}% ctx)`
    );
  }

  return lines.join('\n');
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function buildLedgerZip(entries: LedgerEntry[]): Uint8Array {
  const files = [
    { name: 'tokenledger-report.md', content: buildLedgerMarkdown(entries) },
    { name: 'ledger.json', content: JSON.stringify(entries, null, 2) },
    { name: 'ledger.csv', content: buildLedgerCsv(entries) },
  ];

  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const crc = crc32(dataBytes);

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    localParts.push(local, dataBytes);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralParts.push(central);

    offset += local.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);

  const out = new Uint8Array(offset + centralSize + eocd.length);
  let cursor = 0;
  for (const p of localParts) {
    out.set(p, cursor);
    cursor += p.length;
  }
  for (const p of centralParts) {
    out.set(p, cursor);
    cursor += p.length;
  }
  out.set(eocd, cursor);
  return out;
}

export function triggerDownload(filename: string, data: string | Uint8Array, mime: string) {
  const part: BlobPart = typeof data === 'string' ? data : new Uint8Array(data).buffer;
  const blob = new Blob([part], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
