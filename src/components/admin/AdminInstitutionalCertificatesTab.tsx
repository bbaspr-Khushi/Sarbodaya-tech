import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck,
  FolderArchive,
  Info,
  Lock,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useCmsContent } from '../../contexts/CmsContentContext';
import {
  activateInstitutionalProgram,
  archiveInstitutionalProgram,
  completeInstitutionalProgram,
  fetchAllInstitutions,
  fetchAllInstitutionalPrograms,
  fetchRegistrationsForProgram,
  issueInstitutionalCertificate,
  reopenInstitutionalProgram,
  saveInstitutionProfile,
  saveInstitutionalProgram,
  submitInstitutionalRegistration,
  updateParticipantStatus,
} from '../../lib/exam/institutionalFirestore';
import {
  BAGLUNG_WARD_10_INSTITUTION_DEFAULT,
  BAGLUNG_WARD_10_PROGRAM_DEFAULT,
  InstitutionProfile,
  InstitutionalCertificateSnapshot,
  InstitutionalProgram,
  InstitutionalRegistration,
  InstitutionType,
  ParticipantStatus,
  ProgramStatus,
  ProgramType,
  RegistrationStatus,
} from '../../lib/exam/institutionalTypes';
import { InstitutionalCertificateCard } from '../exam/InstitutionalCertificateCard';
import {
  CertificateWindowMode,
  evaluateAddParticipantGate,
  evaluateInstitutionPreLaunchChecklist,
  evaluateInstitutionalIssuanceGate,
  formatNepalDate,
  formatNepalDateTime,
  resolveCertificateWindowEndNpt,
} from '../../lib/exam/nepalDateFormat';

interface AdminInstitutionalCertificatesTabProps {
  uid: string;
}

type SubTab = 'institutions' | 'programs' | 'registrations' | 'preview' | 'archive';

export function AdminInstitutionalCertificatesTab({ uid }: AdminInstitutionalCertificatesTabProps) {
  const { isAdmin } = useCmsContent();
  const [activeSubTab, setActiveSubTab] = useState<SubTab>('institutions');

  // Data states
  const [institutions, setInstitutions] = useState<InstitutionProfile[]>([BAGLUNG_WARD_10_INSTITUTION_DEFAULT]);
  const [programs, setPrograms] = useState<InstitutionalProgram[]>([BAGLUNG_WARD_10_PROGRAM_DEFAULT]);
  const [registrations, setRegistrations] = useState<InstitutionalRegistration[]>([]);
  const [selectedProgramId, setSelectedProgramId] = useState<string>(BAGLUNG_WARD_10_PROGRAM_DEFAULT.programId);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err' | 'warn'; text: string } | null>(null);

  // Institution Modal
  const [showInstModal, setShowInstModal] = useState(false);
  const [instForm, setInstForm] = useState<Partial<InstitutionProfile>>(BAGLUNG_WARD_10_INSTITUTION_DEFAULT);

  // Program Modal
  const [showProgModal, setShowProgModal] = useState(false);
  const [progForm, setProgForm] = useState<Partial<InstitutionalProgram>>(BAGLUNG_WARD_10_PROGRAM_DEFAULT);

  // Lifecycle Modals
  const [showActivateModal, setShowActivateModal] = useState(false);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [completeWindowMode, setCompleteWindowMode] = useState<CertificateWindowMode>('preset');
  const [completeWindowDays, setCompleteWindowDays] = useState(30);
  const [completeCustomDateNpt, setCompleteCustomDateNpt] = useState('');
  const [showReopenModal, setShowReopenModal] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [reopenWindowMode, setReopenWindowMode] = useState<CertificateWindowMode>('preset');
  const [reopenWindowDays, setReopenWindowDays] = useState(15);
  const [reopenCustomDateNpt, setReopenCustomDateNpt] = useState('');

  // Participant Form
  const [showPartModal, setShowPartModal] = useState(false);
  const [partForm, setPartForm] = useState({
    learnerNameNe: '',
    learnerNameEn: '',
    email: '',
    contactNumber: '',
    address: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [instList, progList] = await Promise.all([
        fetchAllInstitutions(),
        fetchAllInstitutionalPrograms(),
      ]);
      setInstitutions(instList);
      setPrograms(progList);
      if (progList.length > 0 && (!selectedProgramId || !progList.some(p => p.programId === selectedProgramId))) {
        setSelectedProgramId(progList[0].programId);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    if (selectedProgramId) {
      void fetchRegistrationsForProgram(selectedProgramId).then(setRegistrations);
    }
  }, [selectedProgramId]);

  const selectedProgram = programs.find((p) => p.programId === selectedProgramId) || programs[0] || BAGLUNG_WARD_10_PROGRAM_DEFAULT;
  const selectedInstitution = institutions.find((i) => i.institutionId === selectedProgram?.institutionId) || institutions[0] || BAGLUNG_WARD_10_INSTITUTION_DEFAULT;

  const isPreLaunch = selectedProgram.programStatus === 'Draft' || !selectedProgram.isActivated;
  const addParticipantGate = evaluateAddParticipantGate(selectedProgram, {
    institution: selectedInstitution,
  });
  const issuanceGate = evaluateInstitutionalIssuanceGate(selectedProgram, {
    institution: selectedInstitution,
  });
  const selectedChecklist = evaluateInstitutionPreLaunchChecklist(
    selectedInstitution,
    selectedProgram
  );
  const completeWindowPreview = resolveCertificateWindowEndNpt({
    mode: completeWindowMode,
    windowDays: completeWindowDays,
    customDateNpt: completeCustomDateNpt,
  });
  const reopenWindowPreview = resolveCertificateWindowEndNpt({
    mode: reopenWindowMode,
    windowDays: reopenWindowDays,
    customDateNpt: reopenCustomDateNpt,
  });

  const handleSaveInstitution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setNotice(null);
    const res = await saveInstitutionProfile({
      institutionId: instForm.institutionId || '',
      nameNe: instForm.nameNe || '',
      nameEn: instForm.nameEn || '',
      institutionType: (instForm.institutionType as InstitutionType) || 'Ward',
      logoUrl: instForm.logoUrl || '',
      officialSealUrl: instForm.officialSealUrl || '',
      signatoryName: instForm.signatoryName || '',
      signatoryDesignation: instForm.signatoryDesignation || '',
      signatureUrl: instForm.signatureUrl || '',
      secondSignatoryName: instForm.secondSignatoryName || '',
      secondSignatoryDesignation: instForm.secondSignatoryDesignation || '',
      secondSignatureUrl: instForm.secondSignatureUrl || '',
      address: instForm.address || '',
      contactEmail: instForm.contactEmail || '',
      contactPhone: instForm.contactPhone || '',
      status: (instForm.status as 'active' | 'inactive') || 'active',
      agreementStatus: instForm.agreementStatus || 'SIGNED',
      agreementCompleted: instForm.agreementCompleted !== false,
      agreementDate: instForm.agreementDate || '',
    });

    if (res.ok) {
      setNotice({ type: 'ok', text: 'संस्था विवरण सुरक्षित गरियो (Institution profile saved successfully).' });
      setShowInstModal(false);
      void loadData();
    } else {
      setNotice({ type: 'err', text: res.error || 'Failed to save institution.' });
    }
  };

  const handleSaveProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setNotice(null);
    const res = await saveInstitutionalProgram({
      programId: progForm.programId || '',
      institutionId: progForm.institutionId || institutions[0]?.institutionId || '',
      titleNe: progForm.titleNe || '',
      titleEn: progForm.titleEn || '',
      programType: (progForm.programType as ProgramType) || 'Workshop',
      description: progForm.description || '',
      startDate: progForm.startDate || '',
      endDate: progForm.endDate || '',
      venueOrMode: progForm.venueOrMode || '',
      registrationOpenDate: progForm.registrationOpenDate || '',
      registrationCloseDate: progForm.registrationCloseDate || '',
      eligibilityRequirements: progForm.eligibilityRequirements || '',
      programStatus: (progForm.programStatus as ProgramStatus) || 'Draft',
      registrationStatus: (progForm.registrationStatus as RegistrationStatus) || 'Closed',
      isActivated: progForm.isActivated === true,
      capacity: progForm.capacity || 50,
    }, uid);

    if (res.ok) {
      setNotice({ type: 'ok', text: 'कार्यक्रम ढाँचा सुरक्षित गरियो (Program saved successfully).' });
      setShowProgModal(false);
      void loadData();
    } else {
      setNotice({ type: 'err', text: res.error || 'Failed to save program.' });
    }
  };

  const handleConfirmActivation = async () => {
    if (!selectedProgramId) return;
    setNotice(null);
    const res = await activateInstitutionalProgram(selectedProgramId, uid);
    if (res.ok) {
      setNotice({ type: 'ok', text: 'कार्यक्रम आधिकारिक रूपमा सुरु (Activated) भयो! अब दर्ता तथा सहभागी व्यवस्थापन खुला छ।' });
      setShowActivateModal(false);
      void loadData();
    } else {
      setNotice({ type: 'err', text: res.error || 'Activation failed.' });
    }
  };

  const handleConfirmCompletion = async () => {
    if (!selectedProgramId) return;
    if (!completeWindowPreview.ok) {
      setNotice({ type: 'err', text: completeWindowPreview.error || 'Invalid certificate window.' });
      return;
    }
    setNotice(null);
    const res = await completeInstitutionalProgram(
      selectedProgramId,
      completeWindowDays,
      uid,
      completeWindowMode === 'custom' ? completeCustomDateNpt : undefined
    );
    if (res.ok) {
      const endLabel = res.closesAtIso ? formatNepalDateTime(res.closesAtIso, 'en-US') : `${completeWindowDays} days`;
      setNotice({ type: 'ok', text: `कार्यशाला सम्पन्न भयो! प्रमाणपत्र वितरण विन्डो समाप्ति: ${endLabel}` });
      setShowCompleteModal(false);
      void loadData();
    } else {
      setNotice({ type: 'err', text: res.error || 'Completion failed.' });
    }
  };

  const handleConfirmArchive = async () => {
    if (!selectedProgramId) return;
    setNotice(null);
    const res = await archiveInstitutionalProgram(selectedProgramId, uid);
    if (res.ok) {
      setNotice({ type: 'ok', text: 'कार्यक्रम सुरक्षित रूपमा अभिलेख (Archived) भयो। नयाँ प्रमाणपत्र वितरण बन्द गरिएको छ।' });
      void loadData();
    } else {
      setNotice({ type: 'err', text: res.error || 'Archiving failed.' });
    }
  };

  const handleConfirmReopen = async () => {
    if (!selectedProgramId) return;
    if (!reopenWindowPreview.ok) {
      setNotice({ type: 'err', text: reopenWindowPreview.error || 'Invalid reopen window.' });
      return;
    }
    setNotice(null);
    const res = await reopenInstitutionalProgram({
      programId: selectedProgramId,
      reason: reopenReason,
      windowDays: reopenWindowDays,
      adminUid: uid,
      customDateNpt: reopenWindowMode === 'custom' ? reopenCustomDateNpt : undefined,
    });
    if (res.ok) {
      const endLabel = res.closesAtIso ? formatNepalDateTime(res.closesAtIso, 'en-US') : `${reopenWindowDays} days`;
      setNotice({ type: 'ok', text: `कार्यक्रम पुनः सक्रिय गरियो। नयाँ वितरण विन्डो समाप्ति: ${endLabel}` });
      setShowReopenModal(false);
      setReopenReason('');
      void loadData();
    } else {
      setNotice({ type: 'err', text: res.error || 'Reopening failed.' });
    }
  };

  const handleAddParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !selectedProgram) return;

    if (!addParticipantGate.allowed) {
      setNotice({ type: 'err', text: addParticipantGate.reasonNe });
      return;
    }

    const res = await submitInstitutionalRegistration({
      programId: selectedProgram.programId,
      institutionId: selectedProgram.institutionId,
      learnerNameNe: partForm.learnerNameNe,
      learnerNameEn: partForm.learnerNameEn,
      email: partForm.email,
      contactNumber: partForm.contactNumber,
      address: partForm.address,
      source: 'ADMIN',
      status: 'APPROVED',
    });

    if (res.ok) {
      setNotice({ type: 'ok', text: 'सहभागी प्रशासकद्वारा दर्ता तथा स्वीकृत गरियो।' });
      setShowPartModal(false);
      setPartForm({ learnerNameNe: '', learnerNameEn: '', email: '', contactNumber: '', address: '' });
      const regs = await fetchRegistrationsForProgram(selectedProgram.programId);
      setRegistrations(regs);
    } else {
      setNotice({ type: 'err', text: res.error || 'Registration failed.' });
    }
  };

  const handleUpdateStatus = async (regId: string, status: ParticipantStatus) => {
    if (!isAdmin) {
      setNotice({ type: 'err', text: 'अनाधिकृत अनुरोध: केवल अधिकृत प्रशासकले मात्र स्थिति परिवर्तन गर्न सक्छन्।' });
      return;
    }
    if (!addParticipantGate.allowed) {
      setNotice({ type: 'err', text: addParticipantGate.reasonNe });
      return;
    }
    const res = await updateParticipantStatus(regId, status, { isAdminAuthorized: isAdmin });
    if (res.ok && selectedProgramId) {
      const regs = await fetchRegistrationsForProgram(selectedProgramId);
      setRegistrations(regs);
    } else {
      setNotice({ type: 'err', text: res.error || 'Status update failed.' });
    }
  };

  const handleIssueCert = async (regId: string) => {
    if (!isAdmin || !selectedProgram) return;
    if (!issuanceGate.allowed) {
      setNotice({ type: 'err', text: issuanceGate.reasonNe });
      return;
    }
    const res = await issueInstitutionalCertificate(
      {
        registrationId: regId,
        programId: selectedProgram.programId,
        institutionId: selectedProgram.institutionId,
      },
      { isAdminAuthorized: isAdmin }
    );
    if (res.ok) {
      setNotice({ type: 'ok', text: `प्रमाणपत्र जारी भयो! ID: ${res.certificateId}` });
      if (selectedProgramId) {
        const regs = await fetchRegistrationsForProgram(selectedProgramId);
        setRegistrations(regs);
      }
    } else {
      setNotice({ type: 'err', text: res.error || 'Issuance failed.' });
    }
  };

  // Sample Preview Snapshot without writing to Firestore
  const sampleSnapshot: InstitutionalCertificateSnapshot = {
    certificateId: 'INST-PREVIEW-SAMPLE',
    registrationId: 'sample-reg',
    programId: selectedProgram.programId,
    institutionId: selectedInstitution.institutionId,
    learnerName: 'नमुना सहभागीको नाम (Sample Participant)',
    programTitle: selectedProgram.titleEn || selectedProgram.titleNe,
    institutionName: selectedInstitution.nameNe,
    institutionType: selectedInstitution.institutionType,
    logoUrl: selectedInstitution.logoUrl,
    officialSealUrl: selectedInstitution.officialSealUrl,
    signatoryName: selectedInstitution.signatoryName || 'वडा अध्यक्ष',
    signatoryDesignation: selectedInstitution.signatoryDesignation || 'वडा अध्यक्ष (Ward Chairperson)',
    signatureUrl: selectedInstitution.signatureUrl,
    secondSignatoryName: selectedInstitution.secondSignatoryName || 'कार्यक्रम संयोजक',
    secondSignatoryDesignation: selectedInstitution.secondSignatoryDesignation || 'Sarbodaya Tech – Ai Sikau',
    secondSignatureUrl: selectedInstitution.secondSignatureUrl,
    status: 'valid',
  };

  const activeProgramsCount = programs.filter((p) => p.programStatus === 'Active').length;

  return (
    <div className="space-y-6" data-testid="admin-institutional-certificates-tab">
      {/* Console Header Banner */}
      <div className="rounded-2xl bg-white border border-[#E5EAF2] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-[#0D1B3E] flex items-center justify-center text-[#FDE68A] shrink-0">
            <Building2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#0D1B3E]">
                Unified Institutional Certificate System
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
                सम्झौता सम्पन्न (Agreement Signed)
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#475569] mt-0.5">
              बागलुङ नगरपालिका, वडा नं. १० पहिलो अधिकृत साझेदार संस्थाको रूपमा एकीकृत।
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`px-3 py-1.5 rounded-full text-xs font-bold ${
              activeProgramsCount === 1
                ? 'bg-[#DCFCE7] text-[#15803D]'
                : activeProgramsCount > 1
                  ? 'bg-[#FEE2E2] text-[#B91C1C]'
                  : 'bg-[#FEF3C7] text-[#92400E]'
            }`}
          >
            Active Programs: {activeProgramsCount}/1 Global Limit
          </span>
          <button
            type="button"
            onClick={() => void loadData()}
            className="p-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#475569] hover:text-[#0D1B3E] cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Pre-Launch Warning Banner when program is in Draft/Pre-Launch */}
      {isPreLaunch && (
        <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-4 text-[#92400E] text-xs sm:text-sm space-y-2">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Lock className="w-4 h-4 text-[#D97706]" />
            <span>READY BUT DISABLED: सञ्चालन पूर्वतयारी अवस्था (Pre-Launch / Not Started)</span>
          </div>
          <p className="leading-relaxed">
            बागलुङ नगरपालिका, वडा नं. १० सँगको सम्झौता सम्पन्न भइसकेको छ तर कार्यशाला हाल सुरु गरिएको छैन।
            अनधिकृत दर्ता, स्वीकृति वा प्रमाणपत्र जारी हुनबाट जोगाउन प्रणालीका सबै सञ्चालन कार्यहरू <strong>सर्भर तथा प्रयोगकर्ता इन्टरफेस दुवैमा पूर्ण रूपमा बन्द (DISABLED)</strong> राखिएका छन्।
            प्रशासकले ढाँचा सम्पादन तथा नमुना पूर्वावलोकन गर्न सक्नेछन्। कार्यशाला सुरु भएपछि मात्र तलको <strong>"कार्यशाला सुरु गर्नुहोस् (Activate)"</strong> बटनमार्फत सक्रिय गर्न सकिन्छ।
          </p>
        </div>
      )}

      {/* Sub-Tab Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-[#E5EAF2] pb-2">
        <button
          type="button"
          onClick={() => setActiveSubTab('institutions')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
            activeSubTab === 'institutions'
              ? 'bg-[#0D1B3E] text-white border-[#0D1B3E]'
              : 'bg-[#F7F9FC] text-[#172033] border-[#E5EAF2] hover:bg-white'
          }`}
        >
          <Building2 className="w-4 h-4 shrink-0" />
          <span>संस्था प्रोफाइल (Institutions) ({institutions.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('programs')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
            activeSubTab === 'programs'
              ? 'bg-[#0D1B3E] text-white border-[#0D1B3E]'
              : 'bg-[#F7F9FC] text-[#172033] border-[#E5EAF2] hover:bg-white'
          }`}
        >
          <Calendar className="w-4 h-4 shrink-0" />
          <span>कार्यक्रम व्यवस्थापन (Programs) ({programs.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('registrations')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
            activeSubTab === 'registrations'
              ? 'bg-[#0D1B3E] text-white border-[#0D1B3E]'
              : 'bg-[#F7F9FC] text-[#172033] border-[#E5EAF2] hover:bg-white'
          }`}
        >
          <Users className="w-4 h-4 shrink-0" />
          <span>सहभागी तथा स्वीकृति कतार ({registrations.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('preview')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
            activeSubTab === 'preview'
              ? 'bg-[#0D1B3E] text-white border-[#0D1B3E]'
              : 'bg-[#F7F9FC] text-[#172033] border-[#E5EAF2] hover:bg-white'
          }`}
        >
          <Eye className="w-4 h-4 shrink-0" />
          <span>प्रमाणपत्र नमुना पूर्वावलोकन (Preview)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('archive')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
            activeSubTab === 'archive'
              ? 'bg-[#0D1B3E] text-white border-[#0D1B3E]'
              : 'bg-[#F7F9FC] text-[#172033] border-[#E5EAF2] hover:bg-white'
          }`}
        >
          <FolderArchive className="w-4 h-4 shrink-0" />
          <span>अभिलेख तथा अन्तिम प्रतिवेदन (Archive)</span>
        </button>
      </div>

      {notice && (
        <div
          role="status"
          className={`p-4 rounded-xl border text-xs sm:text-sm font-medium flex items-center gap-3 ${
            notice.type === 'ok'
              ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#15803D]'
              : notice.type === 'warn'
                ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
          }`}
        >
          {notice.type === 'ok' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : notice.type === 'warn' ? (
            <AlertTriangle className="w-5 h-5 shrink-0" />
          ) : (
            <ShieldAlert className="w-5 h-5 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* SUB-TAB 1: INSTITUTION PROFILE */}
      {activeSubTab === 'institutions' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#172033]">
              Partner Institutions
            </h3>
            <button
              type="button"
              onClick={() => {
                setInstForm(BAGLUNG_WARD_10_INSTITUTION_DEFAULT);
                setShowInstModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0D1B3E] hover:bg-[#1E3A8A] rounded-xl cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Register New Institution</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {institutions.map((inst) => (
              <div key={inst.institutionId} className="rounded-2xl bg-white border border-[#E5EAF2] p-6 space-y-4 shadow-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] text-[#2563EB]">
                          {inst.institutionType}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#DCFCE7] text-[#15803D]">
                          सम्झौता सम्पन्न (Agreement Signed)
                        </span>
                      </div>
                      <h4 className="font-display text-lg font-bold text-[#172033] mt-2">
                        {inst.nameNe}
                      </h4>
                      <p className="text-xs text-[#64748B] font-semibold">{inst.nameEn}</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#F1F5F9] text-[#475569]">
                      {inst.status}
                    </span>
                  </div>

                  {/* Asset Verification Badges */}
                  <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2 text-xs text-[#334155]">
                    <p className="font-bold text-[#0D1B3E] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#15803D]" />
                      <span>प्रमाणित स्थिर छवि सम्पत्तिहरू (Bundled Static Assets):</span>
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div>• निसान छाप: <code className="text-[#2563EB]">{inst.logoUrl || 'nepal_emblem.png'}</code></div>
                      <div>• वडा छाप: <code className="text-[#2563EB]">{inst.officialSealUrl || 'municipal_seal.png'}</code></div>
                      <div>• वडा अध्यक्ष हस्ताक्षर: <code className="text-[#2563EB]">{inst.signatureUrl || 'chairperson_sig.png'}</code></div>
                      <div>• संयोजक हस्ताक्षर: <code className="text-[#2563EB]">{inst.secondSignatureUrl || 'coordinator_sig.png'}</code></div>
                    </div>
                  </div>

                  {/* Pre-Launch Readiness Checklist */}
                  {(() => {
                    const instProgram = programs.find((p) => p.institutionId === inst.institutionId) || null;
                    const checklist = evaluateInstitutionPreLaunchChecklist(inst, instProgram);
                    return (
                      <div className={`p-3.5 rounded-xl border text-[11px] space-y-2 ${checklist.allReady ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]' : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'}`}>
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-bold flex items-center gap-1.5">
                            {checklist.allReady ? (
                              <ShieldCheck className="w-4 h-4 text-[#15803D]" />
                            ) : (
                              <Lock className="w-3.5 h-3.5 text-[#D97706]" />
                            )}
                            <span>Pre-Launch Readiness Checklist</span>
                          </p>
                          <span className="font-bold">
                            {checklist.completedCount} / {checklist.requiredCount}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {checklist.items.map((item) => (
                            <div key={item.id} className="flex items-start gap-1.5">
                              {item.ready ? (
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#15803D] mt-0.5" />
                              ) : (
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#D97706] mt-0.5" />
                              )}
                              <span className={item.ready ? 'text-[#166534]' : 'text-[#92400E] font-medium'}>
                                {item.labelEn}
                              </span>
                            </div>
                          ))}
                        </div>
                        {!checklist.allReady && (
                          <p className="pt-1 border-t border-[#FDE68A]/70 text-[10px]">
                            Program remains locked in Pre-Launch until all required items above are verified.
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  <div className="text-xs text-[#475569] space-y-1 pt-2 border-t border-[#F1F5F9]">
                    <p><strong>ठेगाना:</strong> {inst.address}</p>
                    <p><strong>हस्ताक्षरकर्ता:</strong> {inst.signatoryName || 'नाम प्रविष्टि बाँकी'} ({inst.signatoryDesignation})</p>
                    <p><strong>सम्पर्क:</strong> {inst.contactEmail || 'इमेल बाँकी'} · {inst.contactPhone || 'फोन बाँकी'}</p>
                    {inst.agreementDate && (
                      <p><strong>सम्झौता मिति:</strong> {formatNepalDate(inst.agreementDate, 'en-US')} (NPT)</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setInstForm(inst);
                      setShowInstModal(true);
                    }}
                    className="w-full mt-2 py-2 text-xs font-semibold text-[#0D1B3E] bg-[#F8FAFC] hover:bg-[#F1F5FB] border border-[#CBD5E1] rounded-xl cursor-pointer"
                  >
                    संस्था विवरण सम्पादन गर्नुहोस् (Edit Institution)
                  </button>
                </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: PROGRAM MANAGEMENT */}
      {activeSubTab === 'programs' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#172033]">
                Institutional Programs Lifecycle
              </h3>
              <p className="text-xs text-[#64748B]">
                कार्यशाला तयारी, सक्रियता, समापन र प्रमाणपत्र विन्डो व्यवस्थापन
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setProgForm(BAGLUNG_WARD_10_PROGRAM_DEFAULT);
                setShowProgModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0D1B3E] hover:bg-[#1E3A8A] rounded-xl cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>नयाँ कार्यक्रम सिर्जना (Create Program)</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {programs.map((prog) => {
              const inst = institutions.find((i) => i.institutionId === prog.institutionId);
              const progIsPreLaunch = prog.programStatus === 'Draft' || !prog.isActivated;
              return (
                <div key={prog.programId} className="rounded-2xl bg-white border border-[#E5EAF2] p-6 space-y-4 shadow-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FEF3C7] text-[#B45309]">
                          {prog.programType}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            progIsPreLaunch
                              ? 'bg-[#F1F5F9] text-[#64748B] border border-[#CBD5E1]'
                              : prog.programStatus === 'Active'
                                ? 'bg-[#DCFCE7] text-[#15803D]'
                                : prog.programStatus === 'Completed'
                                  ? 'bg-[#EFF6FF] text-[#2563EB]'
                                  : 'bg-[#FEE2E2] text-[#B91C1C]'
                          }`}
                        >
                          {progIsPreLaunch ? 'Pre-Launch / सञ्चालन सुरु नभएको' : prog.programStatus}
                        </span>
                      </div>
                      <h4 className="font-display text-lg font-bold text-[#172033] mt-2">
                        {prog.titleNe}
                      </h4>
                      <p className="text-xs text-[#64748B] font-semibold">{prog.titleEn}</p>
                      <p className="text-xs text-[#0D1B3E] font-medium mt-1">{inst?.nameNe}</p>
                    </div>
                  </div>

                  <p className="text-xs text-[#475569] leading-relaxed">{prog.description}</p>

                  <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5 text-xs text-[#334155]">
                    <p><strong>स्थान / माध्यम:</strong> {prog.venueOrMode}</p>
                    <p><strong>सहभागी क्षमता:</strong> {prog.capacity || 'अनिश्चित'} जना</p>
                    <p><strong>दर्ता स्थिति:</strong> <span className={prog.registrationStatus === 'Open' ? 'text-[#15803D] font-bold' : 'text-[#B91C1C] font-bold'}>{prog.registrationStatus}</span></p>
                    <p><strong>योग्यता मापदण्ड:</strong> {prog.eligibilityRequirements}</p>
                    {prog.activatedAt && (
                      <p><strong>सक्रिय मिति (Activated):</strong> {formatNepalDateTime(prog.activatedAt, 'en-US')}</p>
                    )}
                    {prog.certificateWindowClosesAt && (
                      <p><strong>प्रमाणपत्र विन्डो समाप्ति:</strong> {formatNepalDateTime(prog.certificateWindowClosesAt, 'en-US')}</p>
                    )}
                    {prog.archivedAt && (
                      <p><strong>अभिलेख मिति (Archived):</strong> {formatNepalDateTime(prog.archivedAt, 'en-US')}</p>
                    )}
                    {prog.reopenedAt && (
                      <p><strong>पुनः खोलिएको मिति (Reopened):</strong> {formatNepalDateTime(prog.reopenedAt, 'en-US')}</p>
                    )}
                  </div>

                  {/* Lifecycle Control Actions */}
                  <div className="pt-2 border-t border-[#F1F5F9] space-y-2">
                    <p className="text-xs font-bold text-[#0D1B3E]">प्रशासकीय सञ्चालन नियन्त्रण (Admin Lifecycle Actions):</p>
                    <div className="flex flex-wrap items-center gap-2">
                      {progIsPreLaunch ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProgramId(prog.programId);
                            setShowActivateModal(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#15803D] hover:bg-[#166534] rounded-xl cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>कार्यशाला सुरु गर्नुहोस् (Activate Workshop)</span>
                        </button>
                      ) : prog.programStatus === 'Active' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProgramId(prog.programId);
                            setShowCompleteModal(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>कार्यशाला सम्पन्न र प्रमाणपत्र विन्डो खोल्नुहोस्</span>
                        </button>
                      ) : prog.programStatus === 'Completed' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProgramId(prog.programId);
                            void handleConfirmArchive();
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#475569] hover:bg-[#334155] rounded-xl cursor-pointer"
                        >
                          <FolderArchive className="w-3.5 h-3.5" />
                          <span>कार्यक्रम अभिलेख गर्नुहोस् (Archive)</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProgramId(prog.programId);
                            setShowReopenModal(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#D97706] hover:bg-[#B45309] rounded-xl cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>कार्यक्रम पुनः खोल्नुहोस् (Reopen)</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setProgForm(prog);
                          setShowProgModal(true);
                        }}
                        className="py-2 px-3 text-xs font-semibold text-[#0D1B3E] bg-[#F8FAFC] border border-[#CBD5E1] rounded-xl cursor-pointer"
                      >
                        सम्पादन (Edit)
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: REGISTRATIONS & PARTICIPANTS */}
      {activeSubTab === 'registrations' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-[#334155]">Select Program:</label>
              <select
                value={selectedProgramId}
                onChange={(e) => setSelectedProgramId(e.target.value)}
                className="px-3 py-2 text-xs font-medium rounded-xl border border-[#CBD5E1] bg-white"
              >
                {programs.map((p) => (
                  <option key={p.programId} value={p.programId}>
                    {p.titleNe} ({p.programStatus})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              disabled={!addParticipantGate.allowed}
              onClick={() => setShowPartModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0D1B3E] hover:bg-[#1E3A8A] rounded-xl cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              title={!addParticipantGate.allowed ? addParticipantGate.reasonEn : 'Register participant'}
            >
              <Plus className="w-4 h-4" />
              <span>सहभागी दर्ता गर्नुहोस् (Add Participant)</span>
            </button>
          </div>

          {!addParticipantGate.allowed && (
            <div className="p-3.5 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] text-xs text-[#92400E] flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              <span>{addParticipantGate.reasonNe}</span>
            </div>
          )}

          <div className="rounded-2xl bg-white border border-[#E5EAF2] overflow-hidden shadow-xs">
            <div className="p-4 border-b border-[#E5EAF2] flex items-center justify-between">
              <h4 className="font-display text-sm font-bold text-[#172033]">
                सहभागी तथा स्वीकृति कतार (Participants: {registrations.length})
              </h4>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#F8FAFC] text-[#475569] border-b border-[#E5EAF2]">
                    <th className="p-3 font-bold">Learner Name</th>
                    <th className="p-3 font-bold">Contact</th>
                    <th className="p-3 font-bold">Source</th>
                    <th className="p-3 font-bold">Status</th>
                    <th className="p-3 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {registrations.map((reg) => (
                    <tr key={reg.registrationId} className="border-b border-[#F1F5F9] hover:bg-[#F8FAFC]">
                      <td className="p-3">
                        <p className="font-bold text-[#172033]">{reg.learnerNameEn}</p>
                        <p className="text-[11px] text-[#64748B]">{reg.learnerNameNe}</p>
                      </td>
                      <td className="p-3">
                        <p className="text-[#172033]">{reg.contactNumber}</p>
                        <p className="text-[11px] text-[#64748B]">{reg.email || 'No email'}</p>
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EFF6FF] text-[#2563EB]">
                          {reg.registrationSource}
                        </span>
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                            reg.status === 'APPROVED' || reg.status === 'CERTIFICATE_ELIGIBLE'
                              ? 'bg-[#DCFCE7] text-[#15803D]'
                              : reg.status === 'PENDING'
                                ? 'bg-[#FEF3C7] text-[#B45309]'
                                : reg.status === 'CERTIFICATE_ISSUED'
                                  ? 'bg-[#E0E7FF] text-[#3730A3]'
                                  : 'bg-[#FEE2E2] text-[#B91C1C]'
                          }`}
                        >
                          {reg.status}
                        </span>
                      </td>
                      <td className="p-3 text-right space-x-2 whitespace-nowrap">
                        {reg.status === 'PENDING' && (
                          <>
                            <button
                              type="button"
                              disabled={!addParticipantGate.allowed || !isAdmin}
                              title={!addParticipantGate.allowed ? addParticipantGate.reasonEn : 'Approve participant'}
                              onClick={() => handleUpdateStatus(reg.registrationId, 'APPROVED')}
                              className="px-2.5 py-1 rounded-lg text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={!addParticipantGate.allowed || !isAdmin}
                              title={!addParticipantGate.allowed ? addParticipantGate.reasonEn : 'Reject participant'}
                              onClick={() => handleUpdateStatus(reg.registrationId, 'REJECTED')}
                              className="px-2.5 py-1 rounded-lg text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {reg.status === 'APPROVED' && (
                          <button
                            type="button"
                            disabled={!addParticipantGate.allowed || !isAdmin}
                            title={!addParticipantGate.allowed ? addParticipantGate.reasonEn : 'Mark participant eligible'}
                            onClick={() => handleUpdateStatus(reg.registrationId, 'CERTIFICATE_ELIGIBLE')}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            Mark Eligible
                          </button>
                        )}
                        {(reg.status === 'APPROVED' || reg.status === 'CERTIFICATE_ELIGIBLE') && issuanceGate.allowed && (
                          <button
                            type="button"
                            disabled={!isAdmin}
                            onClick={() => handleIssueCert(reg.registrationId)}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold text-white bg-[#0D1B3E] hover:bg-[#1E3A8A] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            Issue Certificate
                          </button>
                        )}
                        {!addParticipantGate.allowed && !issuanceGate.allowed && reg.status !== 'CERTIFICATE_ISSUED' && (
                          <span className="text-[#94A3B8] italic text-[11px] block mt-1">
                            {addParticipantGate.reasonCode === 'PRE_LAUNCH'
                              ? 'Actions disabled (Pre-Launch)'
                              : `Actions disabled (${addParticipantGate.reasonCode})`}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {registrations.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-[#64748B]">
                        {!addParticipantGate.allowed
                          ? `कुनै सहभागी विवरण फेला परेन। ${addParticipantGate.reasonNe}`
                          : 'कुनै सहभागी विवरण फेला परेन।'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: CERTIFICATE PREVIEW (Safe Sample Preview, Zero Issuance) */}
      {activeSubTab === 'preview' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white border border-[#E5EAF2] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-[#172033] flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#2563EB]" />
                <span>बागलुङ वडा नं. १० प्रमाणपत्र प्रत्यक्ष नमुना (Live Certificate Preview)</span>
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                यो प्रत्यक्ष नमुना पूर्वावलोकन मात्र हो (SAMPLE — NO QR)। यसले कुनै वास्तविक प्रमाणपत्र ID वा डाटाबेस रेकर्ड सिर्जना गर्दैन।
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]">
              SAMPLE PREVIEW ONLY
            </span>
          </div>

          <div className="rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-4">
            <InstitutionalCertificateCard
              certificate={sampleSnapshot}
              isSamplePreview={true}
            />
          </div>
        </div>
      )}

      {/* SUB-TAB 5: ARCHIVE & REPORTS */}
      {activeSubTab === 'archive' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white border border-[#E5EAF2] p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[#172033] flex items-center gap-2">
              <FolderArchive className="w-5 h-5 text-[#2563EB]" />
              <span>कार्यक्रम अभिलेख तथा प्रतिवेदन (Archive Card & Final Report)</span>
            </h3>
            <p className="text-xs text-[#64748B]">
              सम्पन्न भएका कार्यक्रमहरूको स्थायी अभिलेख, जारी गरिएका प्रमाणपत्रहरू र QR प्रमाणीकरण इतिहास।
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                <p className="text-xs font-bold text-[#64748B]">कुल दर्ता सहभागी</p>
                <p className="text-2xl font-black text-[#0D1B3E] mt-1">{registrations.length}</p>
              </div>
              <div className="p-4 rounded-xl bg-[#F0FDF4] border border-[#86EFAC]">
                <p className="text-xs font-bold text-[#15803D]">स्वीकृत तथा योग्य</p>
                <p className="text-2xl font-black text-[#15803D] mt-1">
                  {registrations.filter((r) => r.status === 'APPROVED' || r.status === 'CERTIFICATE_ELIGIBLE' || r.status === 'CERTIFICATE_ISSUED').length}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE]">
                <p className="text-xs font-bold text-[#1E3A8A]">जारी गरिएका प्रमाणपत्र</p>
                <p className="text-2xl font-black text-[#1E3A8A] mt-1">
                  {registrations.filter((r) => r.status === 'CERTIFICATE_ISSUED').length}
                </p>
              </div>
            </div>

            {(selectedProgram.activatedAt ||
              selectedProgram.certificateWindowClosesAt ||
              selectedProgram.archivedAt ||
              selectedProgram.reopenedAt) && (
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#334155] space-y-1">
                <p className="font-bold text-[#0D1B3E] mb-1">
                  समयरेखा अभिलेख (Lifecycle Timestamps — Asia/Kathmandu / NPT)
                </p>
                {selectedProgram.activatedAt && (
                  <p><strong>सक्रिय मिति:</strong> {formatNepalDateTime(selectedProgram.activatedAt, 'en-US')}</p>
                )}
                {selectedProgram.certificateWindowClosesAt && (
                  <p><strong>प्रमाणपत्र विन्डो समाप्ति:</strong> {formatNepalDateTime(selectedProgram.certificateWindowClosesAt, 'en-US')}</p>
                )}
                {selectedProgram.archivedAt && (
                  <p><strong>अभिलेख मिति:</strong> {formatNepalDateTime(selectedProgram.archivedAt, 'en-US')}</p>
                )}
                {selectedProgram.reopenedAt && (
                  <p>
                    <strong>पुनः खोलिएको मिति:</strong> {formatNepalDateTime(selectedProgram.reopenedAt, 'en-US')}
                    {selectedProgram.reopenReason ? ` — कारण: ${selectedProgram.reopenReason}` : ''}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ACTIVATION CONFIRMATION MODAL */}
      {showActivateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mx-auto ${selectedChecklist.allReady ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#FEF3C7] text-[#B45309]'}`}>
              {selectedChecklist.allReady ? <Play className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
            </div>
            <h3 className="font-display text-lg font-bold text-center text-[#0D1B3E]">
              कार्यशाला सक्रियता पुष्टि (Confirm Activation)
            </h3>
            <p className="text-xs text-[#475569] leading-relaxed text-center">
              {selectedChecklist.allReady
                ? 'सक्रिय गरेपछि सहभागी दर्ता, स्वीकृति र उपस्थिति व्यवस्थापन सुरु हुनेछ।'
                : 'सक्रिय गर्नु अघि तलका बाँकी आवश्यक विवरणहरू पूरा गर्नुहोस्।'}
            </p>
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] text-[#334155] space-y-1.5">
              <p className="font-bold text-[#0D1B3E]">
                Readiness: {selectedChecklist.completedCount} / {selectedChecklist.requiredCount}
              </p>
              {selectedChecklist.items.filter((i) => !i.ready).map((item) => (
                <p key={item.id} className="text-[#B45309] flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.labelEn} — {item.detail}</span>
                </p>
              ))}
              <p className="pt-1 border-t border-[#E2E8F0] text-[#64748B]">• Admin UID: <code className="text-[#0D1B3E] font-bold">{uid}</code></p>
              <p className="text-[#64748B]">• Global rule: Only ONE active program is permitted across all institutions.</p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowActivateModal(false)}
                className="px-4 py-2 text-xs font-semibold text-[#475569] bg-[#F1F5F9] rounded-xl cursor-pointer"
              >
                रद्द गर्नुहोस्
              </button>
              <button
                type="button"
                disabled={!selectedChecklist.allReady}
                onClick={handleConfirmActivation}
                className="px-5 py-2 text-xs font-bold text-white bg-[#15803D] hover:bg-[#166534] rounded-xl cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {selectedChecklist.allReady ? 'हो, सुरु गर्नुहोस् (Activate)' : 'Locked (Incomplete Checklist)'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* COMPLETION & CERTIFICATE WINDOW MODAL */}
      {showCompleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-[#0D1B3E]">
              कार्यशाला सम्पन्न र प्रमाणपत्र विन्डो (NPT)
            </h3>
            <p className="text-xs text-[#475569] leading-relaxed">
              विन्डो समाप्ति समय <strong>Nepal Standard Time (Asia/Kathmandu, UTC+05:45)</strong> मा स्वतः लागु हुनेछ।
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCompleteWindowMode('preset')}
                className={`px-3 py-2 text-xs font-semibold rounded-xl border cursor-pointer ${completeWindowMode === 'preset' ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]' : 'bg-white border-[#CBD5E1] text-[#475569]'}`}
              >
                Preset Duration
              </button>
              <button
                type="button"
                onClick={() => setCompleteWindowMode('custom')}
                className={`px-3 py-2 text-xs font-semibold rounded-xl border cursor-pointer ${completeWindowMode === 'custom' ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]' : 'bg-white border-[#CBD5E1] text-[#475569]'}`}
              >
                Custom Date (NPT)
              </button>
            </div>
            {completeWindowMode === 'preset' ? (
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">वितरण विन्डो अवधि (Days):</span>
                <select
                  value={completeWindowDays}
                  onChange={(e) => setCompleteWindowDays(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#CBD5E1]"
                >
                  <option value={7}>७ दिन (7 Days)</option>
                  <option value={15}>१५ दिन (15 Days)</option>
                  <option value={30}>३० दिन (30 Days)</option>
                  <option value={45}>४५ दिन (45 Days)</option>
                  <option value={60}>६० दिन (60 Days)</option>
                </select>
              </label>
            ) : (
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">समाप्ति मिति (Nepal Time, 11:59 PM NPT):</span>
                <input
                  type="date"
                  value={completeCustomDateNpt}
                  onChange={(e) => setCompleteCustomDateNpt(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#CBD5E1]"
                />
              </label>
            )}
            <div className={`p-3 rounded-xl border text-[11px] ${completeWindowPreview.ok ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]' : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'}`}>
              {completeWindowPreview.ok && completeWindowPreview.closesAtIso ? (
                <p>
                  <strong>Closes at:</strong> {formatNepalDateTime(completeWindowPreview.closesAtIso, 'en-US')} ({completeWindowPreview.windowDays} days)
                </p>
              ) : (
                <p>{completeWindowPreview.error}</p>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCompleteModal(false)}
                className="px-4 py-2 text-xs font-semibold text-[#475569] bg-[#F1F5F9] rounded-xl cursor-pointer"
              >
                रद्द गर्नुहोस्
              </button>
              <button
                type="button"
                disabled={!completeWindowPreview.ok}
                onClick={handleConfirmCompletion}
                className="px-5 py-2 text-xs font-bold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer disabled:opacity-50"
              >
                सम्पन्न गरी विन्डो खोल्नुहोस्
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REOPEN MODAL */}
      {showReopenModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-[#0D1B3E]">
              अभिलेख गरिएको कार्यक्रम पुनः खोल्नुहोस् (Reopen)
            </h3>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#334155]">पुनः खोल्नुको कारण (Mandatory Reason):</span>
              <textarea
                rows={2}
                required
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                placeholder="e.g. थप छुटेका सहभागीहरूका लागि वडा अध्यक्षको अनुरोधमा..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-[#CBD5E1]"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setReopenWindowMode('preset')}
                className={`px-3 py-2 text-xs font-semibold rounded-xl border cursor-pointer ${reopenWindowMode === 'preset' ? 'bg-[#FFFBEB] border-[#D97706] text-[#B45309]' : 'bg-white border-[#CBD5E1] text-[#475569]'}`}
              >
                Preset Duration
              </button>
              <button
                type="button"
                onClick={() => setReopenWindowMode('custom')}
                className={`px-3 py-2 text-xs font-semibold rounded-xl border cursor-pointer ${reopenWindowMode === 'custom' ? 'bg-[#FFFBEB] border-[#D97706] text-[#B45309]' : 'bg-white border-[#CBD5E1] text-[#475569]'}`}
              >
                Custom Date (NPT)
              </button>
            </div>
            {reopenWindowMode === 'preset' ? (
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">नयाँ विन्डो अवधि (Days):</span>
                <select
                  value={reopenWindowDays}
                  onChange={(e) => setReopenWindowDays(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#CBD5E1]"
                >
                  <option value={7}>७ दिन (7 Days)</option>
                  <option value={15}>१५ दिन (15 Days)</option>
                  <option value={30}>३० दिन (30 Days)</option>
                </select>
              </label>
            ) : (
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">नयाँ समाप्ति मिति (Nepal Time, 11:59 PM NPT):</span>
                <input
                  type="date"
                  value={reopenCustomDateNpt}
                  onChange={(e) => setReopenCustomDateNpt(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[#CBD5E1]"
                />
              </label>
            )}
            <div className={`p-3 rounded-xl border text-[11px] ${reopenWindowPreview.ok ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]' : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'}`}>
              {reopenWindowPreview.ok && reopenWindowPreview.closesAtIso ? (
                <p>
                  <strong>Closes at:</strong> {formatNepalDateTime(reopenWindowPreview.closesAtIso, 'en-US')} ({reopenWindowPreview.windowDays} days)
                </p>
              ) : (
                <p>{reopenWindowPreview.error}</p>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowReopenModal(false)}
                className="px-4 py-2 text-xs font-semibold text-[#475569] bg-[#F1F5F9] rounded-xl cursor-pointer"
              >
                रद्द
              </button>
              <button
                type="button"
                disabled={!reopenReason.trim() || !reopenWindowPreview.ok}
                onClick={handleConfirmReopen}
                className="px-5 py-2 text-xs font-bold text-white bg-[#D97706] hover:bg-[#B45309] rounded-xl cursor-pointer disabled:opacity-50"
              >
                पुष्टि गरी पुनः खोल्नुहोस्
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INSTITUTION EDIT MODAL */}
      {showInstModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form onSubmit={handleSaveInstitution} className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <h3 className="font-display text-lg font-bold text-[#0D1B3E]">
              {instForm.institutionId ? 'संस्था विवरण सम्पादन गर्नुहोस्' : 'नयाँ संस्था दर्ता गर्नुहोस्'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">Name (Nepali)</span>
                <input
                  type="text"
                  required
                  value={instForm.nameNe || ''}
                  onChange={(e) => setInstForm((p) => ({ ...p, nameNe: e.target.value }))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">Name (English)</span>
                <input
                  type="text"
                  required
                  value={instForm.nameEn || ''}
                  onChange={(e) => setInstForm((p) => ({ ...p, nameEn: e.target.value }))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">Signatory Name</span>
                <input
                  type="text"
                  placeholder="e.g. वडा अध्यक्ष"
                  value={instForm.signatoryName || ''}
                  onChange={(e) => setInstForm((p) => ({ ...p, signatoryName: e.target.value }))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">Signatory Designation</span>
                <input
                  type="text"
                  required
                  value={instForm.signatoryDesignation || ''}
                  onChange={(e) => setInstForm((p) => ({ ...p, signatoryDesignation: e.target.value }))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">Contact Email</span>
                <input
                  type="email"
                  placeholder="ward10@baglungmun.gov.np"
                  value={instForm.contactEmail || ''}
                  onChange={(e) => setInstForm((p) => ({ ...p, contactEmail: e.target.value }))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">Contact Phone</span>
                <input
                  type="text"
                  placeholder="98XXXXXXXX"
                  value={instForm.contactPhone || ''}
                  onChange={(e) => setInstForm((p) => ({ ...p, contactPhone: e.target.value }))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1]"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#334155]">Address</span>
              <input
                type="text"
                required
                value={instForm.address || ''}
                onChange={(e) => setInstForm((p) => ({ ...p, address: e.target.value }))}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1]"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">Agreement Date (NPT)</span>
                <input
                  type="date"
                  value={instForm.agreementDate || ''}
                  onChange={(e) => setInstForm((p) => ({ ...p, agreementDate: e.target.value }))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1]"
                />
              </label>
              <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] text-[#475569]">
                <p className="font-semibold text-[#0D1B3E]">Static Branding Assets</p>
                <p className="text-[10px]">Managed via local files under <code>/assets/certificate/</code>. Cloud uploads deferred.</p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowInstModal(false)}
                className="px-4 py-2 text-xs font-semibold text-[#475569] bg-[#F1F5F9] rounded-xl cursor-pointer"
              >
                रद्द
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-bold text-white bg-[#0D1B3E] hover:bg-[#1E3A8A] rounded-xl cursor-pointer"
              >
                सुरक्षित गर्नुहोस्
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PROGRAM EDIT MODAL */}
      {showProgModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form onSubmit={handleSaveProgram} className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <h3 className="font-display text-lg font-bold text-[#0D1B3E]">
              {progForm.programId ? 'कार्यक्रम ढाँचा सम्पादन गर्नुहोस्' : 'नयाँ कार्यक्रम सिर्जना गर्नुहोस्'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">Title (Nepali)</span>
                <input
                  type="text"
                  required
                  value={progForm.titleNe || ''}
                  onChange={(e) => setProgForm((p) => ({ ...p, titleNe: e.target.value }))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">Title (English)</span>
                <input
                  type="text"
                  required
                  value={progForm.titleEn || ''}
                  onChange={(e) => setProgForm((p) => ({ ...p, titleEn: e.target.value }))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1]"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[#334155]">Description</span>
              <textarea
                rows={2}
                required
                value={progForm.description || ''}
                onChange={(e) => setProgForm((p) => ({ ...p, description: e.target.value }))}
                className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1]"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">स्थान / मोड</span>
                <input
                  type="text"
                  required
                  value={progForm.venueOrMode || ''}
                  onChange={(e) => setProgForm((p) => ({ ...p, venueOrMode: e.target.value }))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1]"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#334155]">क्षमता (Capacity)</span>
                <input
                  type="number"
                  value={progForm.capacity || 50}
                  onChange={(e) => setProgForm((p) => ({ ...p, capacity: Number(e.target.value) }))}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[#CBD5E1]"
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowProgModal(false)}
                className="px-4 py-2 text-xs font-semibold text-[#475569] bg-[#F1F5F9] rounded-xl cursor-pointer"
              >
                रद्द
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-bold text-white bg-[#0D1B3E] hover:bg-[#1E3A8A] rounded-xl cursor-pointer"
              >
                सुरक्षित गर्नुहोस्
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
