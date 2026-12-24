import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { photoDaysQuery } from '@/lib/photoDaysQuery';
import { addDays, assignDays, localToday } from '@/lib/dayAssignments';
import { buildDayRecord, dayRecordCSV } from '@/lib/dayRecord';
import { loadPdfAssets } from '@/lib/dayRecordAssets';
import { dayRecordPDF, scriptsNeeded } from '@/lib/dayRecordPdf';
import { evaluateRule, suggestRules } from '@/lib/residencyRules';
import { language, t, translator } from '@/lib/i18n';

// "Export your record": a PDF report (summary, rules, every stay) or a CSV with
// one row per day, for an accountant or an application.
const RULES_KEY = 'waldo.residencyRules';

function periods(today) {
  const y = Number(today.slice(0, 4));
  return [
    { id: 'this-year', label: t('{y} so far', { y }), from: `${y}-01-01`, to: today },
    { id: 'last-year', label: String(y - 1), from: `${y - 1}-01-01`, to: `${y - 1}-12-31` },
    { id: 'year-before', label: String(y - 2), from: `${y - 2}-01-01`, to: `${y - 2}-12-31` },
    { id: 'last-12', label: t('Last 12 months'), from: addDays(today, -364), to: today },
    { id: 'this-year-planned', label: t('{y} with planned trips', { y }), from: `${y}-01-01`, to: `${y}-12-31` },
  ];
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ExportRecord({ locations, user }) {
  const today = localToday();
  const options = periods(today);
  const [periodId, setPeriodId] = useState('last-year');
  const [busy, setBusy] = useState(null);
  const period = options.find((p) => p.id === periodId) || options[0];
  const filename = (ext) => `waldo-days-${period.from}-to-${period.to}.${ext}`;

  const { data: photoDays } = useQuery(photoDaysQuery);
  const rows = () => buildDayRecord(locations, today, period, photoDays);

  const csv = () => {
    download(new Blob([dayRecordCSV(rows())], { type: 'text/csv;charset=utf-8' }), filename('csv'));
  };

  const pdf = async () => {
    setBusy('pdf');
    try {
      // Rules describe where you stand now, so they go in reports that cover this year.
      let rules = [];
      if (period.from.slice(0, 4) === today.slice(0, 4)) {
        const days = assignDays(locations, today, { until: `${today.slice(0, 4)}-12-31` });
        let ids = Array.isArray(user?.residency_rules) ? user.residency_rules : null;
        if (!ids) {
          try { ids = JSON.parse(localStorage.getItem(RULES_KEY)); } catch { /* none saved */ }
        }
        rules = (Array.isArray(ids) ? ids : suggestRules(days)).map((id) => evaluateRule(id, days, today));
      }
      const record = rows();
      const name = user?.display_name || user?.full_name || '';
      const assets = await loadPdfAssets(scriptsNeeded(record, name, language().code));
      const doc = await dayRecordPDF({
        rows: record, from: period.from, to: period.to, rules, generated: today, name, assets, translator: translator(),
      });
      doc.save(filename('pdf'));
    } catch (e) {
      toast.error(e.message || t('Couldn\'t make the PDF'));
    } finally {
      setBusy(null);
    }
  };

  if (!locations?.length) return null;

  return (
    <div className="max-w-xl min-[1100px]:max-w-none mx-auto rounded-xl border border-gray-100 bg-surface p-4">
      <p className="text-sm font-semibold text-ink">{t('Export your record')}</p>
      <p className="text-xs text-gray-500 mt-0.5">
        {t('For your accountant or an application. The PDF lists every stay with its dates; the CSV has a row for every day.')}
      </p>
      <div className="mt-3 flex flex-col sm:flex-row gap-2">
        <select
          value={periodId}
          onChange={(e) => setPeriodId(e.target.value)}
          aria-label={t('Period')}
          className="h-9 rounded-full border border-gray-200 bg-paper px-3 text-sm text-ink sm:flex-1"
        >
          {options.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
        <button
          type="button"
          onClick={pdf}
          disabled={!!busy}
          className="h-9 inline-flex items-center justify-center gap-1.5 rounded-full bg-ink text-paper px-4 text-sm font-medium hover:bg-ink/90 disabled:opacity-60"
        >
          {busy === 'pdf' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}{' '}{t('PDF report')}
        </button>
        <button
          type="button"
          onClick={csv}
          className="h-9 inline-flex items-center justify-center gap-1.5 rounded-full border border-gray-300 px-4 text-sm font-medium text-ink hover:bg-paper"
        >
          <Download className="w-4 h-4" />{' '}{t('CSV')}
        </button>
      </div>
    </div>
  );
}
