import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Mail, RefreshCw, Search } from 'lucide-react';
import { ContactInquiryRecord } from '../../contexts/AuthContext';
import { loadAdminContactInquiries } from '../../lib/cms/cmsFirestore';
import { LevelId, TrainingMode } from '../../data/platformContent';

export function AdminInquiriesTab() {
  const [inquiries, setInquiries] = useState<ContactInquiryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<'all' | LevelId>('all');
  const [modeFilter, setModeFilter] = useState<'all' | TrainingMode>('all');

  const fetchInquiries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await loadAdminContactInquiries();
      setInquiries(list);
    } catch {
      setError('सम्पर्क सन्देशहरू लोड गर्न समस्या भयो। कृपया Firestore Rules र नेटवर्क जाँच गर्नुहोस्।');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchInquiries();
  }, [fetchInquiries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inquiries.filter((inq) => {
      if (levelFilter !== 'all' && inq.interestedLevel !== levelFilter) return false;
      if (modeFilter !== 'all' && inq.trainingMode !== modeFilter) return false;
      if (q) {
        return (
          inq.senderName.toLowerCase().includes(q) ||
          inq.message.toLowerCase().includes(q) ||
          inq.audienceRole.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [inquiries, levelFilter, modeFilter, search]);

  const handleExportCsv = () => {
    const header = ['Sender', 'Role', 'Level', 'Mode', 'Message', 'Date'].join(',');
    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = filtered.map((inq) =>
      [
        escapeCsv(inq.senderName),
        escapeCsv(inq.audienceRole),
        escapeCsv(inq.interestedLevel),
        escapeCsv(inq.trainingMode),
        escapeCsv(inq.message),
        escapeCsv(inq.createdAt?.toDate?.()?.toISOString?.() ?? ''),
      ].join(',')
    );
    const blob = new Blob([`${header}\n${rows.join('\n')}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-sikau-inquiries-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="rounded-2xl bg-white border border-[#E5EAF2] p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5EAF2] pb-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#172033] flex items-center gap-2">
            <Mail className="w-5 h-5 text-[#2563EB]" aria-hidden="true" />
            <span>प्रशिक्षण र कार्यशाला अनुरोधहरू (Inquiries · {inquiries.length})</span>
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            शिक्षार्थी, विद्यालय वा संस्थाहरूले सम्पर्क फारममार्फत पठाएका सन्देशहरू यहाँ देखिन्छन्।
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void fetchInquiries()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-[#172033] bg-white hover:bg-[#F7F9FC] border border-[#E5EAF2] rounded-xl cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
            <span>ताजा पार्नुहोस्</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-[#172033] bg-white hover:bg-[#F7F9FC] border border-[#E5EAF2] rounded-xl cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
            <span>CSV निर्यात</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6 relative">
          <Search
            className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="नाम वा सन्देशबाट खोज्नुहोस्..."
            className="w-full pl-10 pr-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
          />
        </div>
        <select
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value as 'all' | LevelId)}
          aria-label="तह फिल्टर"
          className="md:col-span-3 px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
        >
          <option value="all">सबै तह</option>
          <option value="basic">Basic</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
        <select
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value as 'all' | TrainingMode)}
          aria-label="माध्यम फिल्टर"
          className="md:col-span-3 px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
        >
          <option value="all">सबै माध्यम</option>
          <option value="hybrid">Hybrid</option>
          <option value="online">Online</option>
          <option value="offline">Offline</option>
        </select>
      </div>

      {error && (
        <p role="alert" className="text-xs sm:text-sm text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] p-3.5 rounded-xl">
          {error}
        </p>
      )}

      {loading ? (
        <p className="py-8 text-center text-sm text-[#64748B]">सन्देशहरू लोड हुँदैछन्...</p>
      ) : filtered.length === 0 ? (
        <p className="py-8 text-center text-sm text-[#64748B] rounded-xl border border-dashed border-[#CBD5E1]">
          हाल कुनै मिल्दो सम्पर्क अनुरोध भेटिएन।
        </p>
      ) : (
        <div className="space-y-3">
          {filtered.map((inq) => (
            <div
              key={inq.id}
              className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-sm font-bold text-[#172033]">
                    {inq.senderName}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-white border border-[#E5EAF2] text-[11px] font-semibold text-[#2563EB]">
                    {inq.audienceRole}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[#EFF6FF] text-[11px] font-semibold text-[#1E3A8A]">
                    {inq.interestedLevel} · {inq.trainingMode}
                  </span>
                </div>
                <span className="text-xs text-[#64748B] tabular-nums">
                  {inq.createdAt?.toDate?.()?.toLocaleDateString('ne-NP') ?? 'भर्खरै'}
                </span>
              </div>
              <p className="text-sm text-[#334155] leading-relaxed">{inq.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
