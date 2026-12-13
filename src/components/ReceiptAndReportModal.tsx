import React from 'react';
import { MessageCircle, Printer, X } from 'lucide-react';
import type { InfaqTransaction, Santri, SetoranRecord } from '../types/domain';
import {
  buildWhatsAppNotaUrl,
  formatBulan,
  formatRupiah,
  formatTanggal,
} from '../lib/format';

interface ReceiptModalProps {
  transaction: InfaqTransaction | null;
  santriNoWa?: string;
  showWhatsAppAction?: boolean;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  transaction,
  santriNoWa = '',
  showWhatsAppAction = false,
  onClose,
}) => {
  if (!transaction) return null;

  const isApproved = transaction.status === 'LUNAS' || transaction.status === 'SEBAGIAN';
  const statusColor =
    transaction.status === 'LUNAS'
      ? 'text-emerald-700'
      : transaction.status === 'SEBAGIAN'
        ? 'text-amber-700'
        : transaction.status === 'DITOLAK'
          ? 'text-red-700'
          : 'text-amber-700';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full print-container overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="no-print flex flex-wrap items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-200 bg-slate-50 gap-2">
          <span className="text-xs sm:text-sm font-semibold text-slate-900">
            {isApproved ? 'Nota / Kuitansi Infaq' : 'Detail Laporan Infaq'}
          </span>
          <div className="flex items-center gap-2">
            {showWhatsAppAction && isApproved && (
              <a
                href={buildWhatsAppNotaUrl(santriNoWa, transaction)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 text-white text-xs font-medium rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Kirim WA Wali
              </a>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal kuitansi"
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200/70 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-5 border-b border-slate-200">
            <div className="flex items-center gap-3">
              <img
                src="/assets/aistudio/Logo_Full_Color_d530a31c.png"
                alt="Logo Rumah Tahfidz Al Jazary"
                referrerPolicy="no-referrer"
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-full object-cover border border-slate-200 shrink-0"
              />
              <div>
                <h3 className="font-display font-bold text-slate-900 text-base">
                  Rumah Tahfidz Al Jazary
                </h3>
                <p className="text-xs text-slate-500">
                  {isApproved ? 'Nota Pembayaran Infaq Santri Resmi' : 'Laporan Pembayaran Infaq'}
                </p>
              </div>
            </div>
            <div className="sm:text-right">
              <p className="text-[11px] text-slate-500">Nomor Kuitansi</p>
              <p className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                {transaction.nomorKuitansi}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-3 gap-x-4 text-sm">
            <div>
              <p className="text-xs text-slate-500">Nama Santri</p>
              <p className="font-semibold text-slate-900">{transaction.santriNama}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">ID Santri</p>
              <p className="font-mono text-slate-900 tabular-nums">{transaction.santriId}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Halaqoh</p>
              <p className="text-slate-800">{transaction.halaqoh}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Kelas</p>
              <p className="text-slate-800">{transaction.kelas}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Periode Infaq</p>
              <p className="font-medium text-slate-900">{formatBulan(transaction.bulan)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Tanggal Bayar</p>
              <p className="font-mono text-slate-800 tabular-nums">
                {formatTanggal(transaction.tanggalBayar)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Kategori &amp; Metode</p>
              <p className="text-slate-800">
                {transaction.kategori} · {transaction.metode}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Status Pembayaran</p>
              <p className={`font-semibold ${statusColor}`}>
                {transaction.status === 'MENUNGGU_VERIFIKASI'
                  ? 'Menunggu ACC Admin'
                  : transaction.status}
              </p>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex items-center justify-between gap-4">
            <span className="text-xs sm:text-sm font-medium text-slate-700">Nominal Infaq</span>
            <span className="font-mono text-lg sm:text-xl font-bold text-slate-900 tabular-nums">
              {formatRupiah(transaction.nominal)}
            </span>
          </div>

          {transaction.buktiUrl && (
            <div className="border border-slate-200 rounded-lg p-3 space-y-2">
              <p className="text-xs font-medium text-slate-700">Bukti Transfer / Pembayaran</p>
              <img
                src={transaction.buktiUrl}
                alt={`Bukti infaq ${transaction.nomorKuitansi}`}
                className="max-h-56 w-auto rounded-md border border-slate-200 object-contain"
              />
            </div>
          )}

          {(transaction.keterangan || transaction.catatanAdmin) && (
            <div className="text-xs text-slate-600 border-t border-slate-200 pt-3 space-y-1">
              {transaction.keterangan && (
                <p>
                  <span className="font-medium text-slate-700">Keterangan: </span>
                  {transaction.keterangan}
                </p>
              )}
              {transaction.catatanAdmin && (
                <p>
                  <span className="font-medium text-slate-700">Catatan Admin: </span>
                  {transaction.catatanAdmin}
                </p>
              )}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pt-4 border-t border-slate-200 text-xs text-slate-500">
            <div>
              <p>{transaction.sumber === 'WALI' ? 'Dilaporkan oleh' : 'Dicatat oleh'}</p>
              <p className="font-medium text-slate-900 mt-0.5">{transaction.recordedByName}</p>
            </div>
            <p className="sm:text-right">Dokumen sah sistem administrasi RTAJ</p>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SantriReportModalProps {
  santri: Santri | null;
  infaqList: InfaqTransaction[];
  setoranList: SetoranRecord[];
  periodeBulan?: string;
  onClose: () => void;
}

export const SantriReportModal: React.FC<SantriReportModalProps> = ({
  santri,
  infaqList,
  setoranList,
  periodeBulan,
  onClose,
}) => {
  if (!santri) return null;

  const filteredInfaq = (
    periodeBulan ? infaqList.filter((tx) => tx.bulan === periodeBulan) : infaqList
  ).filter((tx) => tx.status === 'LUNAS' || tx.status === 'SEBAGIAN');

  const filteredSetoran = periodeBulan
    ? setoranList.filter((s) => s.tanggal.startsWith(periodeBulan))
    : setoranList;

  const totalInfaq = filteredInfaq.reduce((sum, tx) => sum + tx.nominal, 0);
  const totalBaris = filteredSetoran.reduce((sum, s) => sum + (s.jumlahBaris || 0), 0);
  const ziyadahCount = filteredSetoran.filter((s) => s.jenis === 'Ziyadah').length;
  const murajaahCount = filteredSetoran.filter((s) => s.jenis === 'Murajaah').length;
  const tasmiCount = filteredSetoran.filter((s) => s.jenis === 'Tasmi').length;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-start justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl max-w-4xl w-full my-3 sm:my-6 print-container overflow-hidden">
        <div className="no-print flex flex-wrap items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-200 bg-slate-50 gap-2">
          <span className="text-xs sm:text-sm font-semibold text-slate-900 truncate">
            Pratinjau Laporan — {santri.nama}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              Cetak / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup laporan santri"
              className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200/70 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-200">
            <div className="flex items-center gap-3.5">
              <img
                src="/assets/aistudio/Logo_Full_Color_d530a31c.png"
                alt="Logo Rumah Tahfidz Al Jazary"
                referrerPolicy="no-referrer"
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-full object-cover border border-slate-200 shrink-0"
              />
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
                  Laporan Mutaba&apos;ah Hafalan &amp; Infaq Santri
                </h2>
                <p className="text-xs text-slate-500">
                  Rumah Tahfidz Al Jazary · Periode:{' '}
                  {periodeBulan ? formatBulan(periodeBulan) : 'Semua Periode'}
                </p>
              </div>
            </div>
            <div className="font-mono text-xs text-slate-600 tabular-nums">
              {santri.id}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-5 border-b border-slate-200 text-sm">
            <div>
              <p className="text-xs text-slate-500">Nama Santri</p>
              <p className="font-semibold text-slate-900 mt-0.5">{santri.nama}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Halaqoh</p>
              <p className="text-slate-800 mt-0.5">{santri.halaqoh}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Kelas</p>
              <p className="text-slate-800 mt-0.5">{santri.kelas}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Kewajiban Infaq / Bulan</p>
              <p className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                {santri.nominalInfaq > 0 ? formatRupiah(santri.nominalInfaq) : 'Sukarela'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="p-3.5 sm:p-4 border border-slate-200 rounded-lg bg-slate-50">
              <p className="text-xs text-slate-500">Total Infaq ACC</p>
              <p className="font-mono text-base sm:text-lg font-bold text-slate-900 tabular-nums mt-1">
                {formatRupiah(totalInfaq)}
              </p>
            </div>
            <div className="p-3.5 sm:p-4 border border-slate-200 rounded-lg bg-slate-50">
              <p className="text-xs text-slate-500">Frekuensi Setoran</p>
              <p className="font-mono text-base sm:text-lg font-bold text-slate-900 tabular-nums mt-1">
                {filteredSetoran.length} Kali
              </p>
            </div>
            <div className="p-3.5 sm:p-4 border border-slate-200 rounded-lg bg-slate-50">
              <p className="text-xs text-slate-500">Rincian Jenis</p>
              <p className="text-xs font-semibold text-slate-900 mt-1.5 tabular-nums">
                {ziyadahCount} Ziyadah · {murajaahCount} Muraja&apos;ah · {tasmiCount} Tasmi&apos;
              </p>
            </div>
            <div className="p-3.5 sm:p-4 border border-slate-200 rounded-lg bg-slate-50">
              <p className="text-xs text-slate-500">Akumulasi Baris</p>
              <p className="font-mono text-base sm:text-lg font-bold text-slate-900 tabular-nums mt-1">
                {totalBaris} Baris
              </p>
            </div>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
              Riwayat Pembayaran Infaq Terverifikasi ({filteredInfaq.length})
            </h3>
            {filteredInfaq.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 border border-slate-200 rounded-lg px-4">
                Belum ada catatan pembayaran infaq terverifikasi pada periode ini.
              </p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">Tanggal</th>
                      <th className="py-2.5 px-3 font-medium">Periode</th>
                      <th className="py-2.5 px-3 font-medium">Kuitansi</th>
                      <th className="py-2.5 px-3 font-medium">Metode</th>
                      <th className="py-2.5 px-3 font-medium">Status</th>
                      <th className="py-2.5 px-3 font-medium text-right">Nominal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredInfaq.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">{formatTanggal(tx.tanggalBayar)}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap">{formatBulan(tx.bulan)}</td>
                        <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">{tx.nomorKuitansi}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap">{tx.metode}</td>
                        <td className="py-2.5 px-3 font-medium text-emerald-700 whitespace-nowrap">{tx.status}</td>
                        <td className="py-2.5 px-3 font-mono text-right font-semibold tabular-nums whitespace-nowrap">
                          {formatRupiah(tx.nominal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
              Rekap &amp; Riwayat Setoran Hafalan Al-Qur&apos;an ({filteredSetoran.length})
            </h3>
            {filteredSetoran.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 border border-slate-200 rounded-lg px-4">
                Belum ada catatan setoran hafalan pada periode ini.
              </p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">Tanggal</th>
                      <th className="py-2.5 px-3 font-medium">Jenis</th>
                      <th className="py-2.5 px-3 font-medium">Juz / Surah</th>
                      <th className="py-2.5 px-3 font-medium">Ayat</th>
                      <th className="py-2.5 px-3 font-medium text-right">Baris</th>
                      <th className="py-2.5 px-3 font-medium">Predikat</th>
                      <th className="py-2.5 px-3 font-medium">Catatan Guru</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredSetoran.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                          {formatTanggal(s.tanggal)}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">{s.jenis}</td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          Juz {s.juz} · {s.surah}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                          {s.ayatMulai}–{s.ayatSelesai}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-right tabular-nums">{s.jumlahBaris}</td>
                        <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                          {s.predikat}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{s.catatanGuru || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
