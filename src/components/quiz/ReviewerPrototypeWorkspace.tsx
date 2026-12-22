import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Edit3,
  FileCheck2,
  Filter,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { COURSE_LEVELS, LevelId } from '../../data/platformContent';
import {
  DraftReviewStatus,
  INITIAL_REVIEWER_DRAFTS,
  PrototypeDifficulty,
  PrototypeQuestionType,
  PrototypeReviewerDraftItem,
} from '../../data/quizPrototypeData';

interface ReviewerPrototypeWorkspaceProps {
  onBackToHome: () => void;
  onOpenQuizPrototype: (levelId: LevelId) => void;
}

type ReviewerTab = 'drafts' | 'bank';

const LEVEL_NAMES: Record<LevelId, string> = {
  basic: 'तह ०१ · Basic',
  intermediate: 'तह ०२ · Intermediate',
  advanced: 'तह ०३ · Advanced (Teachers)',
};

const DIFFICULTY_LABELS: Record<PrototypeDifficulty, string> = {
  easy: 'सरल (Easy)',
  medium: 'मध्यम (Medium)',
  challenging: 'विश्लेषणात्मक (Challenging)',
};

const QUESTION_TYPE_LABELS: Record<PrototypeQuestionType, string> = {
  mcq: 'MCQ',
  true_false: 'True / False',
  multiple_select: 'Multiple Select',
  scenario: 'Scenario',
};

function StatusLabel({ status }: { status: DraftReviewStatus }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Approved</span>
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DC2626]">
        <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Rejected</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#92400E]">
      <ClipboardList className="w-3.5 h-3.5 text-[#D97706] shrink-0" aria-hidden="true" />
      <span>Draft (Pending Review)</span>
    </span>
  );
}

export function ReviewerPrototypeWorkspace({
  onBackToHome,
  onOpenQuizPrototype,
}: ReviewerPrototypeWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<ReviewerTab>('drafts');
  const [items, setItems] = useState<PrototypeReviewerDraftItem[]>(INITIAL_REVIEWER_DRAFTS);
  const [draftStatusFilter, setDraftStatusFilter] = useState<'all' | DraftReviewStatus>('all');
  const [selectedId, setSelectedId] = useState<string>(INITIAL_REVIEWER_DRAFTS[0]?.id ?? '');
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Edit state
  const [editing, setEditing] = useState(false);
  const [editPrompt, setEditPrompt] = useState('');
  const [editScenarioContext, setEditScenarioContext] = useState('');
  const [editOptions, setEditOptions] = useState<string[]>([]);
  const [editCorrectIdx, setEditCorrectIdx] = useState(0);
  const [editCorrectIndices, setEditCorrectIndices] = useState<number[]>([]);
  const [editExplanation, setEditExplanation] = useState('');
  const [editDifficulty, setEditDifficulty] = useState<PrototypeDifficulty>('medium');
  const [editNote, setEditNote] = useState('');

  // Approved Bank Filters
  const [bankSearch, setBankSearch] = useState('');
  const [bankLevelFilter, setBankLevelFilter] = useState<'all' | LevelId>('all');
  const [bankModuleFilter, setBankModuleFilter] = useState<string>('all');
  const [bankTypeFilter, setBankTypeFilter] = useState<'all' | PrototypeQuestionType>('all');

  const filteredDrafts = useMemo(
    () =>
      draftStatusFilter === 'all'
        ? items
        : items.filter((item) => item.status === draftStatusFilter),
    [items, draftStatusFilter]
  );

  const selectedDraft =
    items.find((item) => item.id === selectedId) ?? filteredDrafts[0] ?? items[0];

  const approvedItems = useMemo(
    () => items.filter((item) => item.status === 'approved'),
    [items]
  );

  const availableBankModules = useMemo(() => {
    const source =
      bankLevelFilter === 'all'
        ? approvedItems
        : approvedItems.filter((item) => item.levelId === bankLevelFilter);
    return Array.from(new Set(source.map((item) => item.moduleTitle)));
  }, [approvedItems, bankLevelFilter]);

  const filteredApprovedBank = useMemo(() => {
    const q = bankSearch.trim().toLowerCase();
    return approvedItems.filter((item) => {
      if (bankLevelFilter !== 'all' && item.levelId !== bankLevelFilter) return false;
      if (bankModuleFilter !== 'all' && item.moduleTitle !== bankModuleFilter) return false;
      if (bankTypeFilter !== 'all' && item.type !== bankTypeFilter) return false;
      if (!q) return true;
      return (
        item.prompt.toLowerCase().includes(q) ||
        item.moduleTitle.toLowerCase().includes(q) ||
        item.lessonTitle.toLowerCase().includes(q) ||
        item.explanation.toLowerCase().includes(q)
      );
    });
  }, [approvedItems, bankLevelFilter, bankModuleFilter, bankTypeFilter, bankSearch]);

  const beginEdit = (draft: PrototypeReviewerDraftItem) => {
    setEditPrompt(draft.prompt);
    setEditScenarioContext(draft.scenarioContext ?? '');
    setEditOptions([...draft.options]);
    setEditCorrectIdx(draft.correctOptionIndex);
    setEditCorrectIndices(
      draft.correctOptionIndices && draft.correctOptionIndices.length > 0
        ? [...draft.correctOptionIndices]
        : [draft.correctOptionIndex]
    );
    setEditExplanation(draft.explanation);
    setEditDifficulty(draft.difficulty);
    setEditNote(draft.reviewerNote ?? '');
    setEditing(true);
    setActionNotice(null);
  };

  const applyDraftStatus = (nextStatus: DraftReviewStatus, label: string) => {
    if (!selectedDraft) return;
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== selectedDraft.id) return item;
        if (editing) {
          const cleanMulti = Array.from(new Set(editCorrectIndices)).sort((a, b) => a - b);
          return {
            ...item,
            ...(item.type === 'scenario'
              ? { scenarioContext: editScenarioContext.trim() || item.scenarioContext }
              : {}),
            prompt: editPrompt.trim() || item.prompt,
            options: editOptions.map((opt, idx) => opt.trim() || item.options[idx]),
            correctOptionIndex:
              item.type === 'multiple_select'
                ? cleanMulti[0] ?? item.correctOptionIndex
                : editCorrectIdx,
            ...(item.type === 'multiple_select'
              ? {
                  correctOptionIndices:
                    cleanMulti.length > 0 ? cleanMulti : item.correctOptionIndices,
                }
              : {}),
            explanation: editExplanation.trim() || item.explanation,
            difficulty: editDifficulty,
            reviewerNote: editNote.trim(),
            status: nextStatus,
          };
        }
        return {
          ...item,
          status: nextStatus,
        };
      })
    );
    setEditing(false);
    setActionNotice(
      `UX प्रोटोटाइप अद्यावधिक: "${label}" स्थिति अस्थायी मेमोरीमा लागू गरियो (Firestore मा लेखिएको छैन)।`
    );
  };

  const handleResetPrototype = () => {
    setItems(INITIAL_REVIEWER_DRAFTS);
    setSelectedId(INITIAL_REVIEWER_DRAFTS[0]?.id ?? '');
    setEditing(false);
    setActionNotice('सबै नमुना मस्यौदाहरू प्रारम्भिक अवस्थामा रिसेट गरियो।');
  };

  const draftCount = items.filter((i) => i.status === 'draft').length;
  const approvedCount = approvedItems.length;
  const rejectedCount = items.filter((i) => i.status === 'rejected').length;

  return (
    <section
      id="reviewer-preview"
      aria-label="Human Reviewer UI Prototype"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6"
    >
      {/* Distinct Editorial-Review Header with Prominent Non-Privileged Prototype Notice */}
      <div className="rounded-2xl bg-white border border-[#D97706]/40 shadow-xs p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              <span>गृहपृष्ठ</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenQuizPrototype('basic')}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer"
            >
              <span>Learner Quiz UX Preview</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetPrototype}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
            <span>नमुना मस्यौदा रिसेट</span>
          </button>
        </div>

        {/* Non-Privileged Prototype Security Notice */}
        <div
          role="note"
          className="p-4 rounded-xl bg-[#FFFBEB] border border-[#D97706]/35 flex items-start gap-3"
        >
          <ShieldAlert className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-xs sm:text-sm font-bold text-[#92400E]">
              Prototype Preview Only — गैर-विशेषाधिकारयुक्त समीक्षा UI नमुना
            </p>
            <p className="text-xs text-[#172033] leading-relaxed">
              यो स्क्रिन Step 07C-01 अन्तर्गत AI-निर्मित प्रश्न मस्यौदाको मानवीय समीक्षा (Human Review)
              UX प्रदर्शनका लागि मात्र हो। यसले वास्तविक Reviewer अनुमति, प्रमाणीकरण बाइपास, AI
              उत्पादन, वा Firestore डेटाबेस लेखन प्रदान गर्दैन।
            </p>
          </div>
        </div>

        <div className="pt-2 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#92400E] tabular-nums">
              Editorial Review Console (UI Prototype) · Draft: {draftCount} · Approved:{' '}
              {approvedCount} · Rejected: {rejectedCount}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#172033]">
              AI प्रश्न मस्यौदा समीक्षा र स्वीकृत प्रश्न बैंक
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B]">
              प्रस्तावित प्रवाह: पाठ सामग्री → AI मस्यौदा (भविष्यको चरण) → मानवीय समीक्षा → स्वीकृत प्रश्न बैंक
            </p>
          </div>

          {/* Primary Reviewer Tabs */}
          <div
            role="tablist"
            aria-label="Reviewer खण्डहरू"
            className="flex items-center gap-2 p-1 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'drafts'}
              onClick={() => setActiveTab('drafts')}
              className={`inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'drafts'
                  ? 'bg-[#F4A62A] text-[#172033] font-semibold'
                  : 'text-[#172033] hover:text-[#172033]'
              }`}
            >
              <ClipboardList className="w-4 h-4" aria-hidden="true" />
              <span>मस्यौदा सूची र समीक्षा ({items.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'bank'}
              onClick={() => setActiveTab('bank')}
              className={`inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'bank'
                  ? 'bg-[#F4A62A] text-[#172033] font-semibold'
                  : 'text-[#172033] hover:text-[#172033]'
              }`}
            >
              <FileCheck2 className="w-4 h-4" aria-hidden="true" />
              <span>Approved Question Bank ({approvedCount})</span>
            </button>
          </div>
        </div>
      </div>

      {actionNotice && (
        <p
          role="status"
          className="px-4 py-3 rounded-xl bg-[#FFFBEB] border border-[#D97706]/35 text-xs sm:text-sm font-medium text-[#92400E]"
        >
          {actionNotice}
        </p>
      )}

      {/* TAB 1: QUESTION DRAFT LIST + QUESTION REVIEW + REVIEWER ACTIONS */}
      {activeTab === 'drafts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Screen 1: Question Draft List */}
          <div className="lg:col-span-5 rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-[#172033]">
                Question Draft List
              </h2>
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'all', label: 'सबै' },
                    { id: 'draft', label: 'Draft' },
                    { id: 'approved', label: 'Approved' },
                    { id: 'rejected', label: 'Rejected' },
                  ] as Array<{ id: 'all' | DraftReviewStatus; label: string }>
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDraftStatusFilter(tab.id)}
                    className={`px-2.5 py-1 text-xs rounded-md border cursor-pointer ${
                      draftStatusFilter === tab.id
                        ? 'bg-[#2563EB] text-white border-[#2563EB] font-semibold'
                        : 'bg-[#F7F9FC] text-[#64748B] border-[#E5EAF2] hover:text-[#172033]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredDrafts.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#64748B]">
                यस स्थितिमा कुनै मस्यौदा प्रश्न छैन।
              </p>
            ) : (
              <div className="divide-y divide-[#E5EAF2]">
                {filteredDrafts.map((draft) => {
                  const isSelected = selectedDraft?.id === draft.id;
                  return (
                    <button
                      key={draft.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(draft.id);
                        setEditing(false);
                        setActionNotice(null);
                      }}
                      className={`w-full py-3.5 px-3 text-left rounded-xl transition-colors space-y-1.5 cursor-pointer ${
                        isSelected ? 'bg-[#EFF6FF] ring-1 ring-[#0F766E]/40' : 'hover:bg-[#F7F9FC]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <StatusLabel status={draft.status} />
                        <span className="text-[11px] text-[#64748B] tabular-nums">
                          {draft.createdDate}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#172033] line-clamp-2">
                        {draft.prompt}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {LEVEL_NAMES[draft.levelId]} ·{' '}
                        {QUESTION_TYPE_LABELS[draft.type]} ·{' '}
                        {DIFFICULTY_LABELS[draft.difficulty]}
                      </p>
                      <p className="text-[11px] text-[#64748B] truncate py-0.5">
                        {draft.moduleTitle} / {draft.lessonTitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Screen 2 & 3: Question Review Screen + Reviewer Actions */}
          <div className="lg:col-span-7 rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-6 sm:p-8 space-y-6">
            {selectedDraft ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E5EAF2]">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                      <StatusLabel status={selectedDraft.status} />
                      <span aria-hidden="true">·</span>
                      <span>{LEVEL_NAMES[selectedDraft.levelId]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{QUESTION_TYPE_LABELS[selectedDraft.type]}</span>
                    </div>
                    <h2 className="font-display text-xl font-semibold text-[#172033]">
                      Question Review (मस्यौदा निरीक्षण)
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => (editing ? setEditing(false) : beginEdit(selectedDraft))}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-[#D97706]" aria-hidden="true" />
                    <span>{editing ? 'सम्पादन रद्द (Cancel)' : 'Edit (सम्पादन)'}</span>
                  </button>
                </div>

                {/* Source Lesson Reference & Difficulty */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] space-y-1">
                    <p className="text-[#64748B]">स्रोत पाठ सन्दर्भ (Source Lesson)</p>
                    <p className="text-[#172033] font-semibold">{selectedDraft.moduleTitle}</p>
                    <p className="text-[#64748B]">{selectedDraft.lessonTitle}</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] space-y-1">
                    <p className="text-[#64748B]">कठिनाइ स्तर र सिर्जना मिति</p>
                    <p className="text-[#172033] font-semibold">
                      {DIFFICULTY_LABELS[selectedDraft.difficulty]}
                    </p>
                    <p className="text-[#64748B] tabular-nums">
                      सिर्जना: {selectedDraft.createdDate} · {selectedDraft.sourceSummary}
                    </p>
                  </div>
                </div>

                {editing ? (
                  <div className="space-y-4">
                    {selectedDraft.type === 'scenario' && (
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-[#172033]">
                          परिस्थिति सन्दर्भ (Scenario Context)
                        </label>
                        <textarea
                          rows={2}
                          value={editScenarioContext}
                          onChange={(e) => setEditScenarioContext(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] focus:outline-none focus:border-[#2563EB] focus:bg-white"
                        />
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#172033]">
                        प्रश्न पाठ (Question Text)
                      </label>
                      <textarea
                        rows={3}
                        value={editPrompt}
                        onChange={(e) => setEditPrompt(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] focus:outline-none focus:border-[#2563EB] focus:bg-white"
                      />
                    </div>

                    <div className="space-y-2">
                      <span className="block text-xs font-semibold text-[#172033]">
                        विकल्पहरू र सही उत्तर छनोट
                      </span>
                      {editOptions.map((opt, idx) => (
                        <div key={idx} className="flex items-center gap-2.5">
                          {selectedDraft.type === 'multiple_select' ? (
                            <input
                              type="checkbox"
                              checked={editCorrectIndices.includes(idx)}
                              onChange={() =>
                                setEditCorrectIndices((prev) =>
                                  prev.includes(idx)
                                    ? prev.filter((x) => x !== idx)
                                    : [...prev, idx].sort((a, b) => a - b)
                                )
                              }
                              aria-label={`विकल्प ${idx + 1} सही मान्नुहोस्`}
                              className="accent-[#0F766E] w-4 h-4 shrink-0 cursor-pointer"
                            />
                          ) : (
                            <input
                              type="radio"
                              name="reviewer-correct-option"
                              checked={editCorrectIdx === idx}
                              onChange={() => setEditCorrectIdx(idx)}
                              aria-label={`विकल्प ${idx + 1} सही मान्नुहोस्`}
                              className="accent-[#0F766E] w-4 h-4 shrink-0 cursor-pointer"
                            />
                          )}
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) =>
                              setEditOptions((prev) =>
                                prev.map((v, i) => (i === idx ? e.target.value : v))
                              )
                            }
                            className="flex-1 px-3 py-2 text-sm rounded-lg bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] focus:outline-none focus:border-[#2563EB] focus:bg-white"
                          />
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-[#172033]">
                          कठिनाइ स्तर (Difficulty)
                        </label>
                        <select
                          value={editDifficulty}
                          onChange={(e) =>
                            setEditDifficulty(e.target.value as PrototypeDifficulty)
                          }
                          className="w-full px-3 py-2 text-sm rounded-lg bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] focus:outline-none focus:border-[#2563EB] focus:bg-white"
                        >
                          <option value="easy">सरल (Easy)</option>
                          <option value="medium">मध्यम (Medium)</option>
                          <option value="challenging">विश्लेषणात्मक (Challenging)</option>
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-[#172033]">
                          Reviewer टिप्पणी
                        </label>
                        <input
                          type="text"
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          className="w-full px-3 py-2 text-sm rounded-lg bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] focus:outline-none focus:border-[#2563EB] focus:bg-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#172033]">
                        व्याख्या (Explanation)
                      </label>
                      <textarea
                        rows={2}
                        value={editExplanation}
                        onChange={(e) => setEditExplanation(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] focus:outline-none focus:border-[#2563EB] focus:bg-white"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {selectedDraft.scenarioContext && (
                      <div className="p-3.5 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] space-y-1">
                        <p className="text-xs font-semibold text-[#0F766E]">परिस्थिति सन्दर्भ</p>
                        <p className="text-xs sm:text-sm text-[#172033] leading-relaxed">
                          {selectedDraft.scenarioContext}
                        </p>
                      </div>
                    )}
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium text-[#64748B]">प्रश्न (Question Text)</p>
                      <p className="font-display text-base sm:text-lg font-medium text-[#172033] leading-relaxed">
                        {selectedDraft.prompt}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[#64748B]">विकल्पहरू र सही उत्तर</p>
                      <div className="space-y-2">
                        {selectedDraft.options.map((opt, idx) => {
                          const isCorrect =
                            selectedDraft.type === 'multiple_select' &&
                            selectedDraft.correctOptionIndices
                              ? selectedDraft.correctOptionIndices.includes(idx)
                              : idx === selectedDraft.correctOptionIndex;
                          return (
                            <div
                              key={opt}
                              className={`p-3 rounded-xl border text-sm flex items-center justify-between gap-3 ${
                                isCorrect
                                  ? 'bg-[#F0FDF4] border-[#15803D]/35 text-[#172033] font-medium'
                                  : 'bg-[#F7F9FC] border-[#E5EAF2] text-[#172033]'
                              }`}
                            >
                              <span>{opt}</span>
                              {isCorrect && (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D] shrink-0">
                                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>सही उत्तर</span>
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] space-y-1.5 text-sm">
                      <p className="text-xs font-semibold text-[#64748B]">व्याख्या (Explanation)</p>
                      <p className="text-[#172033] leading-relaxed">{selectedDraft.explanation}</p>
                      {selectedDraft.reviewerNote && (
                        <p className="text-xs text-[#92400E] pt-1">
                          <strong>Reviewer Note:</strong> {selectedDraft.reviewerNote}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* Reviewer Actions */}
                <div className="pt-4 border-t border-[#E5EAF2] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => applyDraftStatus('approved', 'Approved')}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-xl cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>Approve (स्वीकृत)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => applyDraftStatus('rejected', 'Rejected')}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-semibold text-[#DC2626] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#DC2626]/35 rounded-xl cursor-pointer"
                    >
                      <XCircle className="w-4 h-4" aria-hidden="true" />
                      <span>Reject (अस्वीकृत)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => applyDraftStatus('draft', 'Save as Draft')}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] text-xs sm:text-sm font-semibold text-[#92400E] bg-[#FFFBEB] hover:bg-[#FEF3C7] border border-[#D97706]/35 rounded-xl cursor-pointer"
                    >
                      <Save className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
                      <span>Save as Draft</span>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-sm text-[#64748B]">
                निरीक्षण गर्न बायाँ सूचीबाट एउटा मस्यौदा छान्नुहोस्।
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: APPROVED QUESTION BANK */}
      {activeTab === 'bank' && (
        <div className="rounded-2xl bg-white border border-[#E5EAF2] shadow-xs p-6 sm:p-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#2563EB]">Approved Question Bank (Preview)</p>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#172033]">
                स्वीकृत प्रश्न बैंक ({filteredApprovedBank.length} प्रश्न)
              </h2>
            </div>

            {/* Search & Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 w-full lg:w-auto">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={bankSearch}
                  onChange={(e) => setBankSearch(e.target.value)}
                  placeholder="प्रश्न वा पाठ खोज्नुहोस्..."
                  aria-label="स्वीकृत प्रश्न खोज्नुहोस्"
                  className="w-full pl-9 pr-3 py-2 min-h-[42px] text-xs sm:text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#2563EB] focus:bg-white"
                />
              </div>

              <select
                value={bankLevelFilter}
                onChange={(e) => {
                  setBankLevelFilter(e.target.value as 'all' | LevelId);
                  setBankModuleFilter('all');
                }}
                aria-label="तह अनुसार छान्नुहोस्"
                className="px-3 py-2 min-h-[42px] text-xs sm:text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] focus:outline-none focus:border-[#2563EB] focus:bg-white"
              >
                <option value="all">सबै तह (All Levels)</option>
                {COURSE_LEVELS.map((lvl) => (
                  <option key={lvl.id} value={lvl.id}>
                    {lvl.code} · {lvl.englishTitle.split('–')[0].trim()}
                  </option>
                ))}
              </select>

              <select
                value={bankModuleFilter}
                onChange={(e) => setBankModuleFilter(e.target.value)}
                aria-label="मोड्युल अनुसार छान्नुहोस्"
                className="px-3 py-2 min-h-[42px] text-xs sm:text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] focus:outline-none focus:border-[#2563EB] focus:bg-white"
              >
                <option value="all">सबै मोड्युल (All Modules)</option>
                {availableBankModules.map((modTitle) => (
                  <option key={modTitle} value={modTitle}>
                    {modTitle}
                  </option>
                ))}
              </select>

              <select
                value={bankTypeFilter}
                onChange={(e) =>
                  setBankTypeFilter(e.target.value as 'all' | PrototypeQuestionType)
                }
                aria-label="प्रश्न प्रकार अनुसार छान्नुहोस्"
                className="px-3 py-2 min-h-[42px] text-xs sm:text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] text-[#172033] focus:outline-none focus:border-[#2563EB] focus:bg-white"
              >
                <option value="all">सबै प्रकार (All Types)</option>
                <option value="mcq">MCQ मात्र</option>
                <option value="true_false">True / False मात्र</option>
                <option value="multiple_select">Multiple Select मात्र</option>
                <option value="scenario">Scenario मात्र</option>
              </select>
            </div>
          </div>

          {filteredApprovedBank.length === 0 ? (
            <div className="p-8 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] text-center space-y-3">
              <Filter className="w-6 h-6 text-[#64748B] mx-auto" aria-hidden="true" />
              <p className="text-sm text-[#172033]">
                तपाईँको छनोट वा खोजसँग मिल्ने स्वीकृत प्रश्न भेटिएन।
              </p>
              <button
                type="button"
                onClick={() => {
                  setBankSearch('');
                  setBankLevelFilter('all');
                  setBankModuleFilter('all');
                  setBankTypeFilter('all');
                }}
                className="px-4 py-2 text-xs font-semibold text-[#172033] bg-[#F4A62A] hover:bg-[#E5981D] rounded-lg cursor-pointer"
              >
                फिल्टर रिसेट गर्नुहोस्
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#E5EAF2]">
              {filteredApprovedBank.map((item) => {
                const correctTexts =
                  item.type === 'multiple_select' && item.correctOptionIndices
                    ? item.correctOptionIndices.map((idx) => item.options[idx]).filter(Boolean).join(' · ')
                    : item.options[item.correctOptionIndex];
                return (
                  <article key={item.id} className="py-5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-[#64748B]">
                        {LEVEL_NAMES[item.levelId]} · {item.moduleTitle} ·{' '}
                        {QUESTION_TYPE_LABELS[item.type]} ·{' '}
                        {DIFFICULTY_LABELS[item.difficulty]}
                      </span>
                      <StatusLabel status={item.status} />
                    </div>
                    {item.scenarioContext && (
                      <p className="text-xs text-[#64748B] bg-[#F7F9FC] border border-[#E5EAF2] rounded-lg px-3 py-2">
                        {item.scenarioContext}
                      </p>
                    )}
                    <h3 className="font-display text-base font-medium text-[#172033]">
                      {item.prompt}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#172033]">
                      <strong className="text-[#15803D]">सही उत्तर:</strong> {correctTexts}
                    </p>
                    <p className="text-xs text-[#64748B] leading-relaxed">{item.explanation}</p>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
