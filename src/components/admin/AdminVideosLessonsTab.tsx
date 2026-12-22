import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  RotateCcw,
  Save,
  Search,
  Video,
} from 'lucide-react';
import { LevelId } from '../../data/platformContent';
import { useCmsContent } from '../../contexts/CmsContentContext';
import { CmsLessonOverride, isValidCmsHttpsUrl } from '../../lib/cms/cmsTypes';
import { resetCmsLesson, saveCmsLesson } from '../../lib/cms/cmsFirestore';
import { resolveSafeVideo } from '../../lib/videoUrl';

interface AdminVideosLessonsTabProps {
  uid: string;
}

interface LessonCatalogItem {
  lessonId: string;
  levelId: LevelId;
  moduleIndex: number;
  moduleTitle: string;
  lessonTitle: string;
  effectiveVideoUrl: string;
  hasOverride: boolean;
}

export function AdminVideosLessonsTab({ uid }: AdminVideosLessonsTabProps) {
  const { levels, enrichedLessons, snapshot, refreshCms } = useCmsContent();
  const [levelFilter, setLevelFilter] = useState<'all' | LevelId>('all');
  const [videoFilter, setVideoFilter] = useState<'all' | 'with_video' | 'missing_video'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const catalog = useMemo<LessonCatalogItem[]>(() => {
    const items: LessonCatalogItem[] = [];
    for (const lvl of levels) {
      lvl.modules.forEach((mod, mIdx) => {
        const list = mod.topics && mod.topics.length > 0 ? mod.topics : [mod.title];
        list.forEach((topic, lIdx) => {
          const lessonId = `${lvl.id}-m${mIdx}-l${lIdx}`;
          const lessonOverride = snapshot.lessonOverrides[lessonId];
          const enriched = enrichedLessons[lessonId];
          const effectiveVideoUrl =
            (lessonOverride?.videoUrl ?? enriched?.videoUrl ?? mod.videoUrl ?? '').trim();
          items.push({
            lessonId,
            levelId: lvl.id,
            moduleIndex: mIdx,
            moduleTitle: mod.title,
            lessonTitle: lessonOverride?.title ?? enriched?.title ?? topic,
            effectiveVideoUrl,
            hasOverride: Boolean(lessonOverride),
          });
        });
      });
    }
    return items;
  }, [levels, enrichedLessons, snapshot.lessonOverrides]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((item) => {
      if (levelFilter !== 'all' && item.levelId !== levelFilter) return false;
      if (videoFilter === 'with_video' && !item.effectiveVideoUrl) return false;
      if (videoFilter === 'missing_video' && item.effectiveVideoUrl) return false;
      if (q) {
        return (
          item.lessonTitle.toLowerCase().includes(q) ||
          item.moduleTitle.toLowerCase().includes(q) ||
          item.lessonId.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [catalog, levelFilter, videoFilter, searchQuery]);

  const [selectedLessonId, setSelectedLessonId] = useState<string>('basic-m0-l0');
  const selectedItem =
    catalog.find((c) => c.lessonId === selectedLessonId) ?? catalog[0];

  const [form, setForm] = useState<CmsLessonOverride>({
    lessonId: 'basic-m0-l0',
    levelId: 'basic',
    moduleIndex: 0,
    title: '',
    videoUrl: '',
    illustrationUrl: '',
    illustrationCaption: '',
    introNepaliText: '',
    introImportance: '',
    introRealWorldContext: '',
    introOpeningScenario: '',
    objectives: [],
    detailedNotesMarkdown: '',
    applyTitle: '',
    applyInstructions: '',
    nextActivity: '',
    isPublished: true,
  });
  const [objectivesText, setObjectivesText] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!selectedItem) return;
    const override = snapshot.lessonOverrides[selectedItem.lessonId];
    const baseEnriched = enrichedLessons[selectedItem.lessonId];

    const resolvedObjectives =
      override && override.objectives.length > 0
        ? override.objectives
        : baseEnriched?.objectives ?? [];

    setForm({
      lessonId: selectedItem.lessonId,
      levelId: selectedItem.levelId,
      moduleIndex: selectedItem.moduleIndex,
      title: override?.title ?? baseEnriched?.title ?? selectedItem.lessonTitle,
      videoUrl: override?.videoUrl ?? baseEnriched?.videoUrl ?? '',
      illustrationUrl: override?.illustrationUrl ?? '',
      illustrationCaption:
        override?.illustrationCaption ?? baseEnriched?.illustrationCaption ?? '',
      introNepaliText:
        override?.introNepaliText ?? baseEnriched?.introduction?.nepaliText ?? '',
      introImportance:
        override?.introImportance ?? baseEnriched?.introduction?.importance ?? '',
      introRealWorldContext:
        override?.introRealWorldContext ??
        baseEnriched?.introduction?.realWorldContext ??
        '',
      introOpeningScenario:
        override?.introOpeningScenario ??
        baseEnriched?.introduction?.openingScenario ??
        '',
      objectives: resolvedObjectives,
      detailedNotesMarkdown:
        override?.detailedNotesMarkdown ?? baseEnriched?.detailedNotesMarkdown ?? '',
      applyTitle: override?.applyTitle ?? baseEnriched?.applyTask?.title ?? '',
      applyInstructions:
        override?.applyInstructions ?? baseEnriched?.applyTask?.instructions ?? '',
      nextActivity:
        override?.nextActivity ?? baseEnriched?.furtherLearning?.nextActivity ?? '',
      isPublished: override ? override.isPublished : true,
    });
    setObjectivesText(resolvedObjectives.join('\n'));
    setStatus(null);
  }, [selectedItem, snapshot.lessonOverrides, enrichedLessons]);

  const videoInfo = useMemo(() => resolveSafeVideo(form.videoUrl), [form.videoUrl]);
  const totalWithVideos = useMemo(
    () => catalog.filter((i) => Boolean(i.effectiveVideoUrl)).length,
    [catalog]
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const cleanedObjectives = objectivesText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, 15);
      await saveCmsLesson(uid, {
        ...form,
        objectives: cleanedObjectives,
      });
      await refreshCms();
      setStatus({
        type: 'ok',
        text: 'पाठ सामग्री र भिडियो लिङ्क सफलतापूर्वक सुरक्षित गरियो।',
      });
    } catch (err) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'पाठ सुरक्षित गर्न सकिएन।',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!snapshot.lessonOverrides[form.lessonId]) return;
    setSaving(true);
    setStatus(null);
    try {
      await resetCmsLesson(form.lessonId);
      await refreshCms();
      setStatus({ type: 'ok', text: 'पाठ सामग्री पूर्वनिर्धारित अवस्थामा फर्काइयो।' });
    } catch (err) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'रिसेट गर्न सकिएन।',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top KPI + Search/Filter Strip */}
      <div className="rounded-2xl bg-white border border-[#E5EAF2] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#172033]">
              भिडियो र पाठ सामग्री प्रबन्धक (Videos & Lesson Content)
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              प्रत्येक पाठमा YouTube / Vimeo / MP4 भिडियो थप्नुहोस्, पूर्वावलोकन जाँच्नुहोस् र विस्तृत नेपाली पाठ नोट सम्पादन गर्नुहोस्।
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold tabular-nums">
            <span className="px-3 py-1.5 rounded-lg bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]">
              कुल पाठ: {catalog.length}
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]">
              भिडियो सहित: {totalWithVideos}
            </span>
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
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="पाठ शीर्षक, मोड्युल वा Lesson ID (जस्तै basic-m0-l0) खोज्नुहोस्..."
              className="w-full pl-10 pr-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </div>
          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value as 'all' | LevelId)}
            aria-label="तह फिल्टर"
            className="md:col-span-3 px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
          >
            <option value="all">सबै तहहरू (All Levels)</option>
            <option value="basic">Basic Level</option>
            <option value="intermediate">Intermediate Level</option>
            <option value="advanced">Advanced Level</option>
          </select>
          <select
            value={videoFilter}
            onChange={(e) =>
              setVideoFilter(e.target.value as 'all' | 'with_video' | 'missing_video')
            }
            aria-label="भिडियो अवस्था फिल्टर"
            className="md:col-span-3 px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2]"
          >
            <option value="all">सबै पाठहरू</option>
            <option value="with_video">भिडियो जोडिएका पाठ</option>
            <option value="missing_video">भिडियो नभएका पाठ</option>
          </select>
        </div>
      </div>

      {/* Main Split Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Lesson Selector List */}
        <div className="lg:col-span-4 rounded-2xl bg-white border border-[#E5EAF2] p-4 space-y-2.5">
          <p className="text-xs font-semibold text-[#64748B] px-1 tabular-nums">
            फेला परेका पाठहरू: {filteredCatalog.length}
          </p>
          <div className="space-y-1.5 max-h-[680px] overflow-y-auto pr-1">
            {filteredCatalog.map((item) => {
              const active = item.lessonId === selectedItem?.lessonId;
              return (
                <button
                  key={item.lessonId}
                  type="button"
                  onClick={() => setSelectedLessonId(item.lessonId)}
                  className={`w-full p-3 rounded-xl border text-left transition-colors cursor-pointer space-y-1 ${
                    active
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-[#F7F9FC] text-[#172033] border-[#E5EAF2] hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold tabular-nums">
                    <span className={active ? 'text-[#BAE6FD]' : 'text-[#2563EB]'}>
                      {item.levelId.toUpperCase()} · M{item.moduleIndex + 1}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      {item.effectiveVideoUrl && (
                        <Video className="w-3.5 h-3.5" aria-label="भिडियो उपलब्ध" />
                      )}
                      {item.hasOverride && (
                        <span
                          className={`px-1.5 py-0.5 rounded ${
                            active ? 'bg-white/20 text-white' : 'bg-[#DCFCE7] text-[#15803D]'
                          }`}
                        >
                          Live
                        </span>
                      )}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm font-medium leading-snug line-clamp-2">
                    {item.lessonTitle}
                  </p>
                  <p
                    className={`text-[11px] truncate ${
                      active ? 'text-slate-200' : 'text-[#64748B]'
                    }`}
                  >
                    {item.lessonId}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Lesson & Video Editor Form */}
        <form
          onSubmit={(e) => void handleSave(e)}
          className="lg:col-span-8 rounded-2xl bg-white border border-[#E5EAF2] p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5EAF2] pb-4">
            <div>
              <p className="text-xs font-semibold text-[#2563EB] flex items-center gap-1.5 tabular-nums">
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{form.lessonId}</span>
              </p>
              <h3 className="font-display text-lg font-bold text-[#172033] mt-0.5">
                {form.title || 'पाठ सम्पादन'}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#172033] px-3 py-2 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isPublished}
                  onChange={(e) => setForm((p) => ({ ...p, isPublished: e.target.checked }))}
                  className="w-4 h-4 accent-[#2563EB]"
                />
                <span>सक्रिय (Published)</span>
              </label>
              {snapshot.lessonOverrides[form.lessonId] && (
                <button
                  type="button"
                  onClick={() => void handleReset()}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-semibold text-[#64748B] hover:text-[#DC2626] bg-white border border-[#E5EAF2] rounded-xl cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Default फर्काउनुहोस्</span>
                </button>
              )}
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">पाठको शीर्षक (Lesson Title)</span>
            <input
              type="text"
              required
              minLength={2}
              maxLength={160}
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </label>

          {/* Lesson Video URL + Live Player Preview */}
          <div className="p-4 rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] space-y-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#172033] flex items-center gap-1.5">
                <Video className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                <span>पाठ विशेष भिडियो URL (Lesson Video — मोड्युल भिडियोभन्दा प्राथमिकता पाउँछ)</span>
              </span>
              <input
                type="url"
                maxLength={500}
                value={form.videoUrl ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, videoUrl: e.target.value }))}
                placeholder="https://www.youtube.com/watch?v=... वा https://youtu.be/..."
                className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-white border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB]"
              />
            </label>

            {form.videoUrl?.trim() && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  {videoInfo.kind === 'iframe' ? (
                    <span className="inline-flex items-center gap-1.5 text-[#15803D] font-semibold">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      {videoInfo.provider.toUpperCase()} एम्बेड पूर्वावलोकन तयार छ
                    </span>
                  ) : videoInfo.kind === 'video' ? (
                    <span className="inline-flex items-center gap-1.5 text-[#15803D] font-semibold">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      सिधा भिडियो प्लेयर पूर्वावलोकन
                    </span>
                  ) : isValidCmsHttpsUrl(form.videoUrl.trim()) ? (
                    <span className="text-[#0284C7] font-medium">
                      बाह्य HTTPS भिडियो लिङ्क (नयाँ ट्याबमा खुल्नेछ)
                    </span>
                  ) : (
                    <span className="text-[#DC2626] font-medium">
                      अमान्य URL — कृपया https:// ठेगाना राख्नुहोस्।
                    </span>
                  )}

                  {isValidCmsHttpsUrl(form.videoUrl.trim()) && (
                    <a
                      href={form.videoUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:underline"
                    >
                      <span>लिङ्क खोल्नुहोस्</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>

                {videoInfo.kind === 'iframe' && (
                  <div className="aspect-video w-full max-w-lg rounded-xl overflow-hidden border border-[#E5EAF2] bg-black">
                    <iframe
                      key={videoInfo.embedUrl}
                      src={videoInfo.embedUrl}
                      title="Admin video preview"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full"
                    />
                  </div>
                )}
                {videoInfo.kind === 'video' && (
                  <div className="aspect-video w-full max-w-lg rounded-xl overflow-hidden border border-[#E5EAF2] bg-black">
                    <video
                      key={videoInfo.srcUrl}
                      src={videoInfo.srcUrl}
                      controls
                      playsInline
                      className="w-full h-full"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#172033]">
                सिकाइ चित्र URL (Illustration HTTPS URL, Optional)
              </span>
              <input
                type="url"
                maxLength={500}
                value={form.illustrationUrl ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, illustrationUrl: e.target.value }))}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#172033]">चित्र क्याप्सन (Caption)</span>
              <input
                type="text"
                maxLength={300}
                value={form.illustrationCaption ?? ''}
                onChange={(e) =>
                  setForm((p) => ({ ...p, illustrationCaption: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#172033]">पाठ परिचय (Nepali Intro)</span>
              <textarea
                rows={3}
                maxLength={1500}
                value={form.introNepaliText ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, introNepaliText: e.target.value }))}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#172033]">महत्व (Importance)</span>
              <textarea
                rows={3}
                maxLength={800}
                value={form.introImportance ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, introImportance: e.target.value }))}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#172033]">वास्तविक सन्दर्भ (Real-World Context)</span>
              <textarea
                rows={2}
                maxLength={800}
                value={form.introRealWorldContext ?? ''}
                onChange={(e) =>
                  setForm((p) => ({ ...p, introRealWorldContext: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#172033]">सुरुवाती कथा/प्रसङ्ग (Opening Scenario)</span>
              <textarea
                rows={2}
                maxLength={800}
                value={form.introOpeningScenario ?? ''}
                onChange={(e) =>
                  setForm((p) => ({ ...p, introOpeningScenario: e.target.value }))
                }
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">
              सिकाइ उद्देश्यहरू (प्रत्येक लाइन १ उद्देश्य, max १५)
            </span>
            <textarea
              rows={4}
              value={objectivesText}
              onChange={(e) => setObjectivesText(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">
              विस्तृत पाठ नोट (Markdown Notes)
            </span>
            <textarea
              rows={8}
              maxLength={15000}
              value={form.detailedNotesMarkdown}
              onChange={(e) =>
                setForm((p) => ({ ...p, detailedNotesMarkdown: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm font-mono rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </label>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#172033]">Apply कार्य शीर्षक</span>
              <input
                type="text"
                maxLength={200}
                value={form.applyTitle ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, applyTitle: e.target.value }))}
                className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[#172033]">अर्को गतिविधि सुझाव</span>
              <input
                type="text"
                maxLength={300}
                value={form.nextActivity ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, nextActivity: e.target.value }))}
                className="w-full px-3.5 py-2.5 min-h-[44px] text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[#172033]">Apply कार्य निर्देशन</span>
            <textarea
              rows={2}
              maxLength={1500}
              value={form.applyInstructions ?? ''}
              onChange={(e) => setForm((p) => ({ ...p, applyInstructions: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F7F9FC] border border-[#E5EAF2] focus:outline-none focus:border-[#2563EB] focus:bg-white"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5EAF2]">
            <div>
              {status && (
                <p
                  role={status.type === 'err' ? 'alert' : 'status'}
                  className={`text-xs sm:text-sm font-medium ${
                    status.type === 'ok' ? 'text-[#15803D]' : 'text-[#DC2626]'
                  }`}
                >
                  {status.text}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{saving ? 'सुरक्षित हुँदैछ...' : 'पाठ र भिडियो सुरक्षित गर्नुहोस्'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
