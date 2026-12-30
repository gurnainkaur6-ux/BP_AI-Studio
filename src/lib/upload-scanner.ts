export interface UploadScanResult {
  safe: boolean;
  scanStatus: 'clean' | 'quarantined';
  reason?: string;
}

const EICAR_SIGNATURE = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

function startsWithBytes(buf: Buffer, sig: number[], offset = 0): boolean {
  if (buf.length < offset + sig.length) return false;
  for (let i = 0; i < sig.length; i += 1) {
    if (buf[offset + i] !== sig[i]) return false;
  }
  return true;
}

function isDangerousExecutable(buf: Buffer): string | null {
  // Windows PE / MZ
  if (startsWithBytes(buf, [0x4d, 0x5a])) {
    return 'Executable binary (PE/MZ) rejected.';
  }
  // Linux ELF
  if (startsWithBytes(buf, [0x7f, 0x45, 0x4c, 0x46])) {
    return 'Executable binary (ELF) rejected.';
  }
  // Mach-O 32/64-bit magic
  if (
    startsWithBytes(buf, [0xfe, 0xed, 0xfa, 0xce]) ||
    startsWithBytes(buf, [0xfe, 0xed, 0xfa, 0xcf]) ||
    startsWithBytes(buf, [0xcf, 0xfa, 0xed, 0xfe])
  ) {
    return 'Executable binary (Mach-O) rejected.';
  }
  // ZIP / JAR archive masquerading as media
  if (startsWithBytes(buf, [0x50, 0x4b, 0x03, 0x04])) {
    return 'Archive file rejected for this upload type.';
  }
  return null;
}

function verifyMagicBytes(buf: Buffer, mimeType: string): boolean {
  switch (mimeType) {
    case 'image/png':
      return startsWithBytes(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case 'image/jpeg':
      return startsWithBytes(buf, [0xff, 0xd8, 0xff]);
    case 'image/webp':
      return (
        startsWithBytes(buf, [0x52, 0x49, 0x46, 0x46]) &&
        startsWithBytes(buf, [0x57, 0x45, 0x42, 0x50], 8)
      );
    case 'application/pdf':
      return startsWithBytes(buf, [0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-
    case 'video/mp4':
    case 'video/quicktime':
      return buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp';
    case 'video/webm':
      return startsWithBytes(buf, [0x1a, 0x45, 0xdf, 0xa3]);
    case 'audio/wav':
      return (
        startsWithBytes(buf, [0x52, 0x49, 0x46, 0x46]) &&
        startsWithBytes(buf, [0x57, 0x41, 0x56, 0x45], 8)
      );
    case 'audio/ogg':
      return startsWithBytes(buf, [0x4f, 0x67, 0x67, 0x53]); // OggS
    case 'audio/mpeg':
      return (
        startsWithBytes(buf, [0x49, 0x44, 0x33]) || // ID3 tag
        (buf.length >= 2 && buf[0] === 0xff && (buf[1]! & 0xe0) === 0xe0) // MPEG frame sync
      );
    case 'text/plain': {
      if (buf.includes(0)) return false;
      const sample = buf.subarray(0, 2048).toString('utf8').toLowerCase();
      if (sample.includes('<script') || sample.includes('<html') || sample.includes('<svg')) {
        return false;
      }
      return true;
    }
    default:
      return false;
  }
}

/**
 * Zero-cost server-side upload scanner checking known malware test strings,
 * executable headers, and strict magic-byte MIME verification before persisting files.
 */
export function scanUploadedBuffer(buffer: Buffer, declaredMimeType: string): UploadScanResult {
  if (buffer.byteLength === 0) {
    return { safe: false, scanStatus: 'quarantined', reason: 'Uploaded file is empty.' };
  }

  const asciiHead = buffer.subarray(0, 4096).toString('ascii');
  if (asciiHead.includes(EICAR_SIGNATURE)) {
    return {
      safe: false,
      scanStatus: 'quarantined',
      reason: 'Malware test signature detected and blocked.',
    };
  }

  const execHit = isDangerousExecutable(buffer);
  if (execHit) {
    return { safe: false, scanStatus: 'quarantined', reason: execHit };
  }

  if (!verifyMagicBytes(buffer, declaredMimeType)) {
    return {
      safe: false,
      scanStatus: 'quarantined',
      reason: 'File contents do not match the declared file type.',
    };
  }

  return { safe: true, scanStatus: 'clean' };
}
