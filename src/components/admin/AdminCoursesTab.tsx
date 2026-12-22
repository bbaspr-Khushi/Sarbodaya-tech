import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Layers,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Video,
} from 'lucide-react';
import {
  COURSE_LEVELS,
  CourseLevel,
  LessonResource,
  LevelId,
} from '../../data/platformContent';
import {
  CmsCourseLevelOverride,
  CmsModuleOverride,
  isValidCmsHttpsUrl,
  makeCmsModuleDocId,
} from '../../lib/cms/cmsTypes';
import {
  resetCmsCourseLevel,
  resetCmsModule,
  saveCmsCourseLevel,
  saveCmsModule,
} from '../../lib/cms/cmsFirestore';
import { useCmsContent } from '../../contexts/CmsContentContext';
import { resolveSafeVideo } from '../../lib/videoUrl';

interface AdminCoursesTabProps {
  uid: string;
}

function listToLines(items?: string[]): string {
  return (items ?? []).join('\n');
}

function linesToList(text: string): string[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 15);
}

export function AdminCoursesTab({ uid }: AdminCoursesTabProps) {
  const { snapshot, refreshCms } = useCmsContent();
  const [selectedLevelId, setSelectedLevelId] = useState<LevelId>('basic');
  const [selectedModuleIndex, setSelectedModuleIndex] = useState<number>(0);

  const baseLevel: CourseLevel = useMemo(
    () => COURSE_LEVELS.find((l) => l.id === selectedLevelId) ?? COURSE_LEVELS[0],
    [selectedLevelId]
  );

  // Build effective modules list for this level (including any unpublished or custom CMS modules)
  const effectiveModulesCount = useMemo(() => {
    const maxCmsIndex = Object.values(snapshot.moduleOverrides)
      .filter((m) => m.levelId === selectedLevelId)
      .reduce((max, m) => Math.max(max, m.moduleIndex + 1), 0);
    return Math.max(baseLevel.modules.length, maxCmsIndex);
  }, [baseLevel.modules.length, snapshot.moduleOverrides, selectedLevelId]);

  const [levelForm, setLevelForm] = useState<CmsCourseLevelOverride>({
    levelId: selectedLevelId,
    code: baseLevel.code,
    nepaliTitle: baseLevel.nepaliTitle,
    englishTitle: baseLevel.englishTitle,
    audienceNote: baseLevel.audienceNote ?? '',
    shortDescription: baseLevel.shortDescription,
    detailedSummary: baseLevel.detailedSummary,
    formatLabel: baseLevel.formatLabel,
    practicalOutcome: baseLevel.practicalOutcome,
    imageUrl: '',
    isPublished: true,
  });
  const [levelBusy, setLevelBusy] = useState(false);
  const [levelStatus, setLevelStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [moduleForm, setModuleForm] = useState<CmsModuleOverride>({
    moduleDocId: makeCmsModuleDocId(selectedLevelId, 0),
    levelId: selectedLevelId,
    moduleIndex: 0,
    title: '',
    detail: '',
    summary: '',
    activityNote: '',
    videoUrl: '',
    topics: [],
    objectives: [],
    examples: [],
    resources: [],
    isPublished: true,
  });
  const [topicsText, setTopicsText] = useState('');
  const [objectivesText, setObjectivesText] = useState('');
  const [examplesText, setExamplesText] = useState('');
  const [moduleBusy, setModuleBusy] = useState(false);
  const [moduleStatus, setModuleStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Sync level form when level or snapshot changes
  useEffect(() => {
    const override = snapshot.levelOverrides[selectedLevelId];
    setLevelForm({
      levelId: selectedLevelId,
      code: override?.code ?? baseLevel.code,
      nepaliTitle: override?.nepaliTitle ?? baseLevel.nepaliTitle,
      englishTitle: override?.englishTitle ?? baseLevel.englishTitle,
      audienceNote: override?.audienceNote ?? baseLevel.audienceNote ?? '',
      shortDescription: override?.shortDescription ?? baseLevel.shortDescription,
      detailedSummary: override?.detailedSummary ?? baseLevel.detailedSummary,
      formatLabel: override?.formatLabel ?? baseLevel.formatLabel,
      practicalOutcome: override?.practicalOutcome ?? baseLevel.practicalOutcome,
      imageUrl: override?.imageUrl ?? '',
      isPublished: override ? override.isPublished : true,
    });
    setSelectedModuleIndex(0);
    setLevelStatus(null);
  }, [selectedLevelId, baseLevel, snapshot.levelOverrides]);

  // Sync module form when level, moduleIndex, or snapshot changes
  useEffect(() => {
    const docId = makeCmsModuleDocId(selectedLevelId, selectedModuleIndex);
    const modOverride = snapshot.moduleOverrides[docId];
    const baseMod = baseLevel.modules[selectedModuleIndex];

    const resolvedTopics =
      modOverride && modOverride.topics.length > 0
        ? modOverride.topics
        : baseMod?.topics ?? [];
    const resolvedObjectives =
      modOverride && modOverride.objectives.length > 0
        ? modOverride.objectives
        : baseMod?.objectives ?? [];
    const resolvedExamples =
      modOverride && modOverride.examples.length > 0
        ? modOverride.examples
        : baseMod?.examples ?? [];

    setModuleForm({
      moduleDocId: docId,
      levelId: selectedLevelId,
      moduleIndex: selectedModuleIndex,
      title: modOverride?.title ?? baseMod?.title ?? `Module ${selectedModuleIndex + 1}`,
      detail: modOverride?.detail ?? baseMod?.detail ?? '',
      summary: modOverride?.summary ?? baseMod?.summary ?? '',
      activityNote: modOverride?.activityNote ?? baseMod?.activityNote ?? '',
      videoUrl: modOverride?.videoUrl ?? baseMod?.videoUrl ?? '',
      topics: resolvedTopics,
      objectives: resolvedObjectives,
      examples: resolvedExamples,
      resources: modOverride?.resources ?? baseMod?.resources ?? [],
      isPublished: modOverride ? modOverride.isPublished : true,
    });
    setTopicsText(listToLines(resolvedTopics));
    setObjectivesText(listToLines(resolvedObjectives));
    setExamplesText(listToLines(resolvedExamples));
    setModuleStatus(null);
  }, [selectedLevelId, selectedModuleIndex, baseLevel, snapshot.moduleOverrides]);

  const hasLevelOverride = Boolean(snapshot.levelOverrides[selectedLevelId]);
  const currentModuleDocId = makeCmsModuleDocId(selectedLevelId, selectedModuleIndex);
  const hasModuleOverride = Boolean(snapshot.moduleOverrides[currentModuleDocId]);
  const isCustomAddedModule = selectedModuleIndex >= baseLevel.modules.length;
  const videoPreview = useMemo(() => resolveSafeVideo(moduleForm.videoUrl), [moduleForm.videoUrl]);

  const handleSaveLevel = async (e: React.FormEvent) => {
    e.preventDefault();
    setLevelBusy(true);
    setLevelStatus(null);
    try {
      await saveCmsCourseLevel(uid, levelForm);
      await refreshCms();
      setLevelStatus({ type: 'ok', text: 'तह विवरण सुरक्षित गरियो र साइटमा लागू भयो।' });
    } catch (err) {
      setLevelStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'तह विवरण सुरक्षित गर्न सकिएन।',
      });
    } finally {
      setLevelBusy(false);
    }
  };

  const handleResetLevel = async () => {
    if (!hasLevelOverride) return;
    setLevelBusy(true);
    setLevelStatus(null);
    try {
      await resetCmsCourseLevel(selectedLevelId);
      await refreshCms();
      setLevelStatus({ type: 'ok', text: 'तह विवरण पूर्वनिर्धारित (Default) अवस्थामा फर्काइयो।' });
    } catch (err) {
      setLevelStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'रिसेट गर्न सकिएन।',
      });
    } finally {
      setLevelBusy(false);
    }
  };

  const handleSaveModule = async (e: React.FormEvent) => {
    e.preventDefault();
    setModuleBusy(true);
    setModuleStatus(null);
    try {
      await saveCmsModule(uid, {
        ...moduleForm,
        topics: linesToList(topicsText),
        objectives: linesToList(objectivesText),
        examples: linesToList(examplesText),
      });
      await refreshCms();
      setModuleStatus({ type: 'ok', text: 'मोड्युल सामग्री र भिडियो लिङ्क सुरक्षित गरियो।' });
    } catch (err) {
      setModuleStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'मोड्युल सुरक्षित गर्न सकिएन।',
      });
    } finally {
      setModuleBusy(false);
    }
  };

  const handleResetModule = async () => {
    if (!hasModuleOverride) return;
    setModuleBusy(true);
    setModuleStatus(null);
    try {
      await resetCmsModule(selectedLevelId, selectedModuleIndex);
      await refreshCms();
      if (isCustomAddedModule) {
        setSelectedModuleIndex(0);
      }
      setModuleStatus({
        type: 'ok',
        text: isCustomAddedModule
          ? 'थपिएको मोड्युल हटाइयो।'
          : 'मोड्युल पूर्वनिर्धारित सामग्रीमा फर्काइयो।',
      });
    } catch (err) {
      setModuleStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'मोड्युल रिसेट गर्न सकिएन।',
      });
    } finally {
      setModuleBusy(false);
    }
  };

  const handleAddModule = () => {
    if (effectiveModulesCount >= 20) return;
    setSelectedModuleIndex(effectiveModulesCount);
  };

  const addResourceRow = () => {
    if (moduleForm.resources.length >= 6) return;
    setModuleForm((prev) => ({
      ...prev,
      resources: [...prev.resources, { title: '', url: '', type: 'reference' }],
    }));
  };

  const updateResourceRow = (
    idx: number,
    patch: Partial<LessonResource>
  ) => {
    setModuleForm((prev) => ({
      ...prev,
      resources: prev.resources.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  const removeResourceRow = (idx: number) => {
    setModuleForm((prev) => ({
      ...prev,
      resources: prev.resources.filter((_, i) => i !== idx),
    }));
  };

  return (
    <div className="space-y-6">
      {/* Level Selector Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="कोर्स तह छनोट">
          {COURSE_LEVELS.map((lvl) => {
            const active = lvl.id === selectedLevelId;
            const overridden = Boolean(snapshot.levelOverrides[lvl.id]);
            return (
              <button
                key={lvl.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedLevelId(lvl.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#2563EB] text-white border-[#2563EB]'
                    : 'bg-white text-[#172033] border-[#E5EAF2] hover:bg-[#F7F9FC]'
                }`}
              >
                <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{lvl.englishTitle.split('–')[0].trim()}</span>
                {overridden && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[11px] font-semibold ${
                      active ? 'bg-white/20 text-white' : 'bg-[#EFF6FF] text-[#2563EB]'
                    }`}
                  >
                    Live
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <p className="text-xs text-[#64748B] tabular-nums">
          कुल मोड्युल: {effectiveModulesCount} (अधिकतम २०)
        </p>
      </div>

      {/* Level Metadata Editor Card */}
      <form
        onSubmit={(e) => void handleSaveLevel(e)}
        className="rounded-2xl bg-white border border-[#E5EAF2] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5EAF2] pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#172033]">
              १. तहको मुख्य विवरण (Course Level Metadata)
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              गृहपृष्ठ, कोर्स कार्ड, मोडल र ड्यासबोर्डमा देखिने शीर्षक, विवरण र कभर छवि अद्यावधिक गर्नुहोस्।
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#172033] px-3 py-2 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] cursor-pointer">
              <input
                type="checkbox"
                checked={levelForm.isPublished}
                onChange={(e) =>
                  setLevelForm((prev) => ({ ...prev, isPublished: e.target.checked }))
                }
                className="w-4 h-4 accent-[#2563EB]"
              />
              <span>सार्वजनिक सक्रिय (Published)</span>
            </label>
            {hasLevelOverride && (
              <button
                type="button"
                onClick={() => void handleResetLevel()}
                disabled={levelBusy}
                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold text-[#64748B] hover:text-[#DC2626] bg-white border border-[#E5EAF2] rounded-xl cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Default फर्काउनुहोस्</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">कोड (Code)</span>
            <input
              type="text"
              required
              maxLength={32}
              value={levelForm.code}
              onChange={(e) => setLevelForm((p) => ({ ...p, code: e.target.value }))}
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">English Title</span>
            <input
              type="text"
              required
              maxLength={160}
              value={levelForm.englishTitle}
              onChange={(e) => setLevelForm((p) => ({ ...p, englishTitle: e.target.value }))}
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">नेपाली शीर्षक (Nepali Title)</span>
            <input
              type="text"
              required
              maxLength={160}
              value={levelForm.nepaliTitle}
              onChange={(e) => setLevelForm((p) => ({ ...p, nepaliTitle: e.target.value }))}
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">Format Label</span>
            <input
              type="text"
              required
              maxLength={120}
              value={levelForm.formatLabel}
              onChange={(e) => setLevelForm((p) => ({ ...p, formatLabel: e.target.value }))}
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">
              Custom Cover Image URL (Optional HTTPS)
            </span>
            <input
              type="url"
              maxLength={500}
              value={levelForm.imageUrl ?? ''}
              onChange={(e) => setLevelForm((p) => ({ ...p, imageUrl: e.target.value }))}
              placeholder="https://... (खाली छोडेमा पूर्वनिर्धारित छवि देखिनेछ)"
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">छोटो विवरण (Card Description)</span>
            <textarea
              rows={3}
              required
              maxLength={500}
              value={levelForm.shortDescription}
              onChange={(e) => setLevelForm((p) => ({ ...p, shortDescription: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">विस्तृत सारांश (Detailed Summary)</span>
            <textarea
              rows={3}
              required
              maxLength={1000}
              value={levelForm.detailedSummary}
              onChange={(e) => setLevelForm((p) => ({ ...p, detailedSummary: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">लक्षित वर्ग नोट (Audience Note)</span>
            <input
              type="text"
              maxLength={240}
              value={levelForm.audienceNote ?? ''}
              onChange={(e) => setLevelForm((p) => ({ ...p, audienceNote: e.target.value }))}
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">व्यावहारिक नतिजा (Practical Outcome)</span>
            <input
              type="text"
              required
              maxLength={500}
              value={levelForm.practicalOutcome}
              onChange={(e) => setLevelForm((p) => ({ ...p, practicalOutcome: e.target.value }))}
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div>
            {levelStatus && (
              <p
                role={levelStatus.type === 'err' ? 'alert' : 'status'}
                className={`text-xs sm:text-sm font-medium ${
                  levelStatus.type === 'ok' ? 'text-[#15803D]' : 'text-[#DC2626]'
                }`}
              >
                {levelStatus.text}
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={levelBusy}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>{levelBusy ? 'सुरक्षित हुँदैछ...' : 'तह विवरण सुरक्षित गर्नुहोस्'}</span>
          </button>
        </div>
      </form>

      {/* Module Selector + Editor Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Module List */}
        <div className="lg:col-span-4 rounded-2xl bg-white border border-[#E5EAF2] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5EAF2]">
            <h3 className="font-display text-sm font-bold text-[#172033]">
              २. मोड्युल सूची ({effectiveModulesCount})
            </h3>
            {effectiveModulesCount < 20 && (
              <button
                type="button"
                onClick={handleAddModule}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] text-xs font-semibold text-[#2563EB] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>नयाँ थप्नुहोस्</span>
              </button>
            )}
          </div>

          <div className="space-y-1.5 max-h-[540px] overflow-y-auto pr-1">
            {Array.from({ length: effectiveModulesCount }).map((_, idx) => {
              const docId = makeCmsModuleDocId(selectedLevelId, idx);
              const modOverride = snapshot.moduleOverrides[docId];
              const baseMod = baseLevel.modules[idx];
              const displayTitle = modOverride?.title ?? baseMod?.title ?? `नयाँ मोड्युल ${idx + 1}`;
              const hasVideo = Boolean(
                (modOverride?.videoUrl ?? baseMod?.videoUrl ?? '').trim()
              );
              const active = idx === selectedModuleIndex;
              return (
                <button
                  key={docId}
                  type="button"
                  onClick={() => setSelectedModuleIndex(idx)}
                  className={`w-full p-3 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                    active
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-[#F7F9FC] text-[#172033] border-[#E5EAF2] hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold tabular-nums">
                    <span className={active ? 'text-[#BAE6FD]' : 'text-[#2563EB]'}>
                      मोड्युल ०{idx + 1}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      {hasVideo && <Video className="w-3.5 h-3.5" aria-label="भिडियो छ" />}
                      {modOverride && (
                        <span
                          className={`px-1.5 py-0.5 rounded ${
                            active ? 'bg-white/20 text-white' : 'bg-[#DCFCE7] text-[#15803D]'
                          }`}
                        >
                          Edited
                        </span>
                      )}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm font-medium leading-snug line-clamp-2">
                    {displayTitle}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Active Module Form */}
        <form
          onSubmit={(e) => void handleSaveModule(e)}
          className="lg:col-span-8 rounded-2xl bg-white border border-[#E5EAF2] p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5EAF2] pb-4">
            <div>
              <p className="text-xs font-semibold text-[#2563EB] tabular-nums">
                {selectedLevelId.toUpperCase()} · मोड्युल ०{selectedModuleIndex + 1} ({currentModuleDocId})
              </p>
              <h3 className="font-display text-lg font-bold text-[#172033] mt-0.5">
                मोड्युल सामग्री, भिडियो र स्रोत सम्पादन
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#172033] px-3 py-2 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] cursor-pointer">
                <input
                  type="checkbox"
                  checked={moduleForm.isPublished}
                  onChange={(e) =>
                    setModuleForm((p) => ({ ...p, isPublished: e.target.checked }))
                  }
                  className="w-4 h-4 accent-[#2563EB]"
                />
                <span>सक्रिय (Published)</span>
              </label>
              {hasModuleOverride && (
                <button
                  type="button"
                  onClick={() => void handleResetModule()}
                  disabled={moduleBusy}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold text-[#64748B] hover:text-[#DC2626] bg-white border border-[#E5EAF2] rounded-xl cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isCustomAddedModule ? 'मोड्युल मेटाउनुहोस्' : 'Default फर्काउनुहोस्'}</span>
                </button>
              )}
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">मोड्युल शीर्षक (Module Title)</span>
            <input
              type="text"
              required
              minLength={2}
              maxLength={160}
              value={moduleForm.title}
              onChange={(e) => setModuleForm((p) => ({ ...p, title: e.target.value }))}
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">संक्षिप्त विवरण (Short Detail)</span>
            <textarea
              rows={2}
              required
              minLength={2}
              maxLength={500}
              value={moduleForm.detail}
              onChange={(e) => setModuleForm((p) => ({ ...p, detail: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#172033]">विस्तृत सारांश (Summary)</span>
              <textarea
                rows={2}
                maxLength={800}
                value={moduleForm.summary ?? ''}
                onChange={(e) => setModuleForm((p) => ({ ...p, summary: e.target.value }))}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#172033]">अभ्यास नोट (Activity Note)</span>
              <textarea
                rows={2}
                maxLength={400}
                value={moduleForm.activityNote ?? ''}
                onChange={(e) => setModuleForm((p) => ({ ...p, activityNote: e.target.value }))}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </label>
          </div>

          {/* Module Video URL + Live Preview Status */}
          <div className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] space-y-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#172033] flex items-center gap-1.5">
                <Video className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                <span>मोड्युल भिडियो लिङ्क (YouTube / Vimeo / MP4 HTTPS URL)</span>
              </span>
              <input
                type="url"
                maxLength={500}
                value={moduleForm.videoUrl ?? ''}
                onChange={(e) => setModuleForm((p) => ({ ...p, videoUrl: e.target.value }))}
                placeholder="https://www.youtube.com/watch?v=... वा https://vimeo.com/..."
                className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-white border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB]"
              />
            </label>
            {moduleForm.videoUrl?.trim() && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                {videoPreview.kind === 'iframe' ? (
                  <span className="inline-flex items-center gap-1.5 text-[#15803D] font-semibold">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    मान्य {videoPreview.provider.toUpperCase()} एम्बेड लिङ्क (कोर्स प्लेयरमा प्रत्यक्ष चल्नेछ)
                  </span>
                ) : videoPreview.kind === 'video' ? (
                  <span className="inline-flex items-center gap-1.5 text-[#15803D] font-semibold">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    मान्य सिधा भिडियो फाइल (MP4/WebM)
                  </span>
                ) : isValidCmsHttpsUrl(moduleForm.videoUrl.trim()) ? (
                  <span className="text-[#0284C7] font-medium">
                    मान्य HTTPS बाह्य भिडियो लिङ्क (नयाँ ट्याबमा खुल्नेछ)
                  </span>
                ) : (
                  <span className="text-[#DC2626] font-medium">
                    अमान्य URL: कृपया https:// बाट सुरु हुने मान्य ठेगाना प्रविष्ट गर्नुहोस्।
                  </span>
                )}
                {isValidCmsHttpsUrl(moduleForm.videoUrl.trim()) && (
                  <a
                    href={moduleForm.videoUrl.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline"
                  >
                    <span>लिङ्क परीक्षण</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#172033]">
                पाठ शीर्षकहरू (प्रत्येक लाइन १ विषय, max १५)
              </span>
              <textarea
                rows={5}
                value={topicsText}
                onChange={(e) => setTopicsText(e.target.value)}
                placeholder="प्रत्येक पाठ शीर्षक नयाँ लाइनमा लेख्नुहोस्"
                className="w-full px-3 py-2.5 text-xs rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#172033]">
                उद्देश्यहरू (Objectives, max १५)
              </span>
              <textarea
                rows={5}
                value={objectivesText}
                onChange={(e) => setObjectivesText(e.target.value)}
                placeholder="प्रत्येक उद्देश्य नयाँ लाइनमा लेख्नुहोस्"
                className="w-full px-3 py-2.5 text-xs rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#172033]">
                उदाहरणहरू (Examples, max १५)
              </span>
              <textarea
                rows={5}
                value={examplesText}
                onChange={(e) => setExamplesText(e.target.value)}
                placeholder="प्रत्येक उदाहरण नयाँ लाइनमा लेख्नुहोस्"
                className="w-full px-3 py-2.5 text-xs rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </label>
          </div>

          {/* External Resources */}
          <div className="space-y-3 pt-2 border-t border-[#E5EAF2]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#172033]">
                अतिरिक्त सिकाइ स्रोत लिङ्कहरू (PDF / Guide / Reference · max ६)
              </span>
              {moduleForm.resources.length < 6 && (
                <button
                  type="button"
                  onClick={addResourceRow}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#2563EB] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>स्रोत थप्नुहोस्</span>
                </button>
              )}
            </div>

            {moduleForm.resources.length === 0 ? (
              <p className="text-xs text-[#64748B]">कुनै बाह्य स्रोत लिङ्क थपिएको छैन।</p>
            ) : (
              <div className="space-y-2.5">
                {moduleForm.resources.map((res, rIdx) => (
                  <div
                    key={rIdx}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
                  >
                    <input
                      type="text"
                      maxLength={120}
                      placeholder="स्रोतको नाम"
                      value={res.title}
                      onChange={(e) => updateResourceRow(rIdx, { title: e.target.value })}
                      className="sm:col-span-4 px-3 py-2 text-xs rounded-lg bg-white border border-[#E5EAF2]"
                    />
                    <input
                      type="url"
                      maxLength={500}
                      placeholder="https://..."
                      value={res.url}
                      onChange={(e) => updateResourceRow(rIdx, { url: e.target.value })}
                      className="sm:col-span-5 px-3 py-2 text-xs rounded-lg bg-white border border-[#E5EAF2]"
                    />
                    <select
                      value={res.type ?? 'reference'}
                      onChange={(e) =>
                        updateResourceRow(rIdx, {
                          type: e.target.value as LessonResource['type'],
                        })
                      }
                      className="sm:col-span-2 px-2.5 py-2 text-xs rounded-lg bg-white border border-[#E5EAF2]"
                    >
                      <option value="reference">Reference</option>
                      <option value="guide">Guide</option>
                      <option value="pdf">PDF</option>
                      <option value="video">Video</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => removeResourceRow(rIdx)}
                      aria-label="स्रोत हटाउनुहोस्"
                      className="sm:col-span-1 inline-flex items-center justify-center p-2 rounded-lg text-[#DC2626] hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5EAF2]">
            <div>
              {moduleStatus && (
                <p
                  role={moduleStatus.type === 'err' ? 'alert' : 'status'}
                  className={`text-xs sm:text-sm font-medium ${
                    moduleStatus.type === 'ok' ? 'text-[#15803D]' : 'text-[#DC2626]'
                  }`}
                >
                  {moduleStatus.text}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={moduleBusy}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{moduleBusy ? 'सुरक्षित हुँदैछ...' : 'मोड्युल सुरक्षित गर्नुहोस्'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
