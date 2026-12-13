export interface ParsedCsvSantri {
  id: string;
  nama: string;
  accessCode: string;
  noWa: string;
  halaqoh: string;
  kelas: string;
  nominalInfaq: number;
  statusAktif: 'AKTIF' | 'NONAKTIF';
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeKelas(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Tahfizh Reguler';
  const lower = cleaned.toLowerCase();
  if (lower.includes('pagi')) return 'Tahfizh Pagi';
  if (lower.includes('malam')) return 'Tahfizh Malam';
  if (lower.includes('reguler')) return 'Tahfizh Reguler';
  if (lower.includes('idad')) return 'Idad Tahfizh';
  return cleaned;
}

function normalizeHalaqoh(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Halaqoh Umum';
  if (cleaned.toLowerCase() === "ustadzah naafi'") return "Ustadzah Naafi'";
  if (cleaned.toLowerCase() === 'ustadzah suhalia') return 'Ustadzah Suhaila';
  return cleaned;
}

export function parseSantriCsvText(csvText: string): ParsedCsvSantri[] {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);

  if (lines.length <= 1) return [];

  const rows: ParsedCsvSantri[] = [];
  const usedIds = new Set<string>();
  let nextSeq = 54;

  for (let i = 1; i < lines.length; i += 1) {
    const cols = splitCsvLine(lines[i]);
    const rawId = (cols[0] ?? '').trim();
    const rawNama = (cols[1] ?? '').trim();
    const rawPass = (cols[2] ?? '').trim();
    const rawWa = (cols[3] ?? '').trim();
    const rawHalaqoh = (cols[4] ?? '').trim();
    const rawKelas = (cols[5] ?? '').trim();
    const rawNominal = (cols[6] ?? '').trim();
    const rawStatus = (cols[7] ?? '').trim().toUpperCase();

    if (!rawNama) continue;

    let id = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
    while (!id || usedIds.has(id)) {
      id = `SNT-${String(nextSeq).padStart(3, '0')}`;
      nextSeq += 1;
    }
    usedIds.add(id);

    const parsedNominal = Number(rawNominal.replace(/[^0-9]/g, '')) || 0;
    const accessCode = rawPass.length >= 4 ? rawPass : `rtaj${id.replace(/[^0-9]/g, '') || '1234'}`;

    rows.push({
      id,
      nama: rawNama.slice(0, 120),
      accessCode: accessCode.slice(0, 64),
      noWa: rawWa.slice(0, 32),
      halaqoh: normalizeHalaqoh(rawHalaqoh).slice(0, 100),
      kelas: normalizeKelas(rawKelas).slice(0, 60),
      nominalInfaq: parsedNominal,
      statusAktif: rawStatus === 'NONAKTIF' ? 'NONAKTIF' : 'AKTIF',
    });
  }

  return rows;
}

export async function fetchBundledSantriCsv(): Promise<ParsedCsvSantri[]> {
  const response = await fetch('/assets/aistudio/DB_INFAK_RTAJ_SYSTEM_ce68d8bc');
  if (!response.ok) {
    throw new Error('Gagal memuat berkas data santri RTAJ.');
  }
  const text = await response.text();
  return parseSantriCsvText(text);
}
