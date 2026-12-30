import { useEffect, useState } from 'react';
import { Award, Building2, Calendar, CheckCircle2, FileText, Send, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  fetchPublicInstitutions,
  fetchAllInstitutionalPrograms,
  submitInstitutionalRegistration,
  lookupInstitutionalCertificate,
} from '../../lib/exam/institutionalFirestore';
import {
  PublicInstitutionCatalog,
  InstitutionalCertificateSnapshot,
  InstitutionalProgram,
} from '../../lib/exam/institutionalTypes';
import { InstitutionalCertificateCard } from './InstitutionalCertificateCard';
import { evaluateAddParticipantGate } from '../../lib/exam/nepalDateFormat';

export function InstitutionalProgramsView() {
  const { user } = useAuth();
  const [institutions, setInstitutions] = useState<PublicInstitutionCatalog[]>([]);
  const [programs, setPrograms] = useState<InstitutionalProgram[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [selectedProgram, setSelectedProgram] = useState<InstitutionalProgram | null>(null);
  const [regForm, setRegForm] = useState({
    learnerNameNe: '',
    learnerNameEn: user?.displayName || '',
    email: user?.email || '',
    contactNumber: '',
    address: '',
    additionalInfo: '',
  });

  const [searchCertId, setSearchCertId] = useState('');
  const [verifiedCert, setVerifiedCert] = useState<InstitutionalCertificateSnapshot | null>(null);

  const loadPublicData = async () => {
    setLoading(true);
    try {
      const [instList, progList] = await Promise.all([
        fetchPublicInstitutions(),
        fetchAllInstitutionalPrograms(),
      ]);
      setInstitutions(instList);
      setPrograms(
        progList.filter((p) => {
          const inst = instList.find((i) => i.institutionId === p.institutionId);
          return evaluateAddParticipantGate(p, { institution: inst }).allowed;
        })
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPublicData();
  }, []);

  const handlePublicRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProgram) return;
    setNotice(null);

    const inst = institutions.find((i) => i.institutionId === selectedProgram.institutionId);
    const gate = evaluateAddParticipantGate(selectedProgram, { institution: inst });
    if (!gate.allowed) {
      setNotice({ type: 'err', text: gate.reasonEn });
      return;
    }

    const res = await submitInstitutionalRegistration({
      programId: selectedProgram.programId,
      institutionId: selectedProgram.institutionId,
      learnerNameNe: regForm.learnerNameNe,
      learnerNameEn: regForm.learnerNameEn,
      email: regForm.email,
      contactNumber: regForm.contactNumber,
      address: regForm.address,
      additionalInfo: regForm.additionalInfo,
      source: 'PUBLIC',
    });

    if (res.ok) {
      setNotice({
        type: 'ok',
        text: 'Registration submitted successfully! Your application is in the admin approval queue.',
      });
      setSelectedProgram(null);
    } else {
      setNotice({ type: 'err', text: res.error || 'Registration failed.' });
    }
  };

  const handleVerifyCert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchCertId.trim()) return;
    const cert = await lookupInstitutionalCertificate(searchCertId.trim());
    if (cert) {
      setVerifiedCert(cert);
      setNotice({ type: 'ok', text: 'Institutional Certificate verified successfully.' });
    } else {
      setVerifiedCert(null);
      setNotice({ type: 'err', text: 'Certificate ID not found or invalid.' });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0D1B3E] via-[#1E3A8A] to-[#2563EB] p-8 text-white shadow-xl">
        <div className="max-w-3xl space-y-4">
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FDE68A] text-[#1E3A8A]">
            Official Institutional Partnership Programs
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-black">
            सार्बोदय टेक – संस्थागत तालिम तथा प्रमाणपत्र पोर्टल
          </h1>
          <p className="text-sm sm:text-base text-blue-100 leading-relaxed">
            Municipality, Ward, School, and NGO partner programs. Register for active programs or verify issued institutional certificates.
          </p>
        </div>
      </div>

      {notice && (
        <div
          role={notice.type === 'err' ? 'alert' : 'status'}
          className={`p-4 rounded-2xl border text-sm font-medium flex items-center gap-3 ${
            notice.type === 'ok'
              ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#15803D]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
          }`}
        >
          {notice.type === 'ok' ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <ShieldCheck className="w-5 h-5 shrink-0" />}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Active Programs Catalogue */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-[#172033]">Active Institutional Programs</h2>
            <p className="text-sm text-[#475569]">Register for open municipal workshops, training sessions, and partner projects.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {programs.map((prog) => {
            const inst = institutions.find((i) => i.institutionId === prog.institutionId);
            return (
              <div key={prog.programId} className="rounded-2xl bg-white border border-[#E5EAF2] p-6 space-y-4 shadow-sm flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#EFF6FF] text-[#2563EB]">
                      {prog.programType}
                    </span>
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#DCFCE7] text-[#15803D]">
                      {prog.programStatus}
                    </span>
                  </div>

                  <h3 className="font-display text-lg font-bold text-[#172033]">{prog.titleEn}</h3>
                  <p className="text-xs text-[#64748B] font-medium">{inst?.nameEn || 'Partner Institution'}</p>
                  <p className="text-xs text-[#475569] line-clamp-3">{prog.description}</p>

                  <div className="text-xs text-[#475569] space-y-1 pt-2 border-t border-[#F1F5F9]">
                    <p className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5 text-[#2563EB]" /> {prog.startDate} to {prog.endDate}</p>
                    <p className="flex items-center gap-1.5"><Building2 className="w-3.5 h-3.5 text-[#2563EB]" /> {prog.venueOrMode}</p>
                  </div>
                </div>

                {(() => {
                  const progGate = evaluateAddParticipantGate(prog, { institution: inst });
                  return (
                    <button
                      type="button"
                      disabled={!progGate.allowed}
                      title={!progGate.allowed ? progGate.reasonEn : 'Register Now'}
                      onClick={() => setSelectedProgram(prog)}
                      className="w-full mt-4 py-2.5 px-4 rounded-xl text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{progGate.allowed ? 'Register Now' : 'Registration Closed'}</span>
                    </button>
                  );
                })()}
              </div>
            );
          })}
          {programs.length === 0 && !loading && (
            <div className="col-span-full rounded-2xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] p-12 text-center text-sm text-[#64748B]">
              No active institutional programs currently open for registration. Check back soon or verify an existing certificate below.
            </div>
          )}
        </div>
      </div>

      {/* Certificate Verification Lookup */}
      <div className="rounded-3xl bg-white border border-[#E5EAF2] p-8 space-y-6 shadow-sm">
        <div>
          <h2 className="font-display text-xl font-bold text-[#172033]">Verify Institutional Certificate</h2>
          <p className="text-sm text-[#475569]">Enter the Certificate ID (e.g. INST-MUNI-XYZ) to inspect authenticity and historical snapshot details.</p>
        </div>

        <form onSubmit={handleVerifyCert} className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            required
            placeholder="Enter Certificate ID..."
            value={searchCertId}
            onChange={(e) => setSearchCertId(e.target.value)}
            className="flex-1 min-w-[280px] px-4 py-3 rounded-xl border border-[#CBD5E1] text-sm"
          />
          <button
            type="submit"
            className="px-6 py-3 rounded-xl bg-[#0D1B3E] hover:bg-[#1E3A8A] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Verify Certificate
          </button>
        </form>

        {verifiedCert && (
          <div className="pt-6 border-t border-[#E5EAF2] space-y-6">
            <div className="p-4 rounded-2xl bg-[#F0FDF4] border border-[#86EFAC] text-[#15803D] flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 shrink-0" />
              <div>
                <p className="text-sm font-bold">Certificate Verified Authentic</p>
                <p className="text-xs text-[#166534]">This institutional certificate is valid and issued by {verifiedCert.institutionName}.</p>
              </div>
            </div>

            <InstitutionalCertificateCard certificate={verifiedCert} />
          </div>
        )}
      </div>

      {/* REGISTRATION MODAL */}
      {selectedProgram && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handlePublicRegistration}
            className="bg-white rounded-3xl max-w-lg w-full p-8 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div>
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#EFF6FF] text-[#2563EB]">
                {selectedProgram.programType} Registration
              </span>
              <h3 className="font-display text-xl font-bold text-[#172033] mt-2">
                {selectedProgram.titleEn}
              </h3>
              <p className="text-xs text-[#64748B] mt-1">{selectedProgram.description}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#334155]">Full Name (English)</span>
                <input
                  type="text"
                  required
                  value={regForm.learnerNameEn}
                  onChange={(e) => setRegForm((p) => ({ ...p, learnerNameEn: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#CBD5E1]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#334155]">Full Name (Nepali)</span>
                <input
                  type="text"
                  required
                  placeholder="पुरा नाम (नेपालीमा)"
                  value={regForm.learnerNameNe}
                  onChange={(e) => setRegForm((p) => ({ ...p, learnerNameNe: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#CBD5E1]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#334155]">Contact Number (Phone / WhatsApp)</span>
                <input
                  type="text"
                  required
                  placeholder="98XXXXXXXX"
                  value={regForm.contactNumber}
                  onChange={(e) => setRegForm((p) => ({ ...p, contactNumber: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#CBD5E1]"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-[#334155]">Email Address</span>
                <input
                  type="email"
                  required
                  value={regForm.email}
                  onChange={(e) => setRegForm((p) => ({ ...p, email: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#CBD5E1]"
                />
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#334155]">Address / Ward / Municipality</span>
              <input
                type="text"
                required
                placeholder="e.g. Baglung Municipality-3"
                value={regForm.address}
                onChange={(e) => setRegForm((p) => ({ ...p, address: e.target.value }))}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#CBD5E1]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#334155]">Additional Information or Notes (Optional)</span>
              <textarea
                rows={2}
                value={regForm.additionalInfo}
                onChange={(e) => setRegForm((p) => ({ ...p, additionalInfo: e.target.value }))}
                className="w-full px-3.5 py-2.5 text-xs rounded-xl border border-[#CBD5E1]"
              />
            </label>

            <div className="flex items-center justify-end gap-3 pt-3">
              <button
                type="button"
                onClick={() => setSelectedProgram(null)}
                className="px-5 py-2.5 text-xs font-semibold text-[#334155] bg-[#F1F5F9] rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  !evaluateAddParticipantGate(selectedProgram, {
                    institution: institutions.find((i) => i.institutionId === selectedProgram.institutionId),
                  }).allowed
                }
                className="px-6 py-2.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Submit Application
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
