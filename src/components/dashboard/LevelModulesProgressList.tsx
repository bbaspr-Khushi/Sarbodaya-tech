import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  PlayCircle,
} from 'lucide-react';
import { CourseLevel, LevelId, MethodStepId } from '../../data/platformContent';
import {
  MODULE_STATUS_LABELS,
  resolveModuleResumeTarget,
  STAGE_CELL_STATUS_LABELS,
  STAGE_DISPLAY_META,
} from '../../lib/progress/dashboardProgressController';
import {
  LevelProgressSummary,
  ModuleProgressSummary,
  PersistedLearnerResumeRecord,
} from '../../lib/progress/progressEngine';

interface LevelModulesProgressListProps {
  level: CourseLevel;
  levelSummary: LevelProgressSummary;
  levelResume: PersistedLearnerResumeRecord | null;
  expanded: boolean;
  onToggleExpand: () => void;
  onOpenModule: (levelId: LevelId, lessonId: string, stageId: MethodStepId) => void;
}

function getStageTooltipOrSubLabel(
  modSummary: ModuleProgressSummary,
  stageId: MethodStepId
): string {
  const st = modSummary.stages[stageId];
  if (stageId === 'learn') {
    return `${modSummary.learnSubProgress.confirmedLessons}/${modSummary.learnSubProgress.totalLessons} पाठ`;
  }
  if (stageId === 'practice') {
    return `${modSummary.practiceSubProgress.completedActivities}/${modSummary.practiceSubProgress.totalActivities} अभ्यास`;
  }
  if (stageId === 'test') {
    if (st.blockedReason === 'missing_module_questions') {
      return 'प्रश्न बाँकी';
    }
    if (st.status === 'completed') {
      return modSummary.testSubProgress.bestScorePercent !== null
        ? `उत्तीर्ण (${modSummary.testSubProgress.bestScorePercent}%)`
        : 'उत्तीर्ण · पुष्टि';
    }
    if (modSummary.testSubProgress.hasPassedAttempt) {
      return 'पुष्टि बाँकी';
    }
    if (modSummary.testSubProgress.attemptsUsed > 0) {
      return `${modSummary.testSubProgress.attemptsUsed}/${modSummary.testSubProgress.maxAttempts} प्रयास`;
    }
    return '७०%+ पास';
  }
  if (stageId === 'watch') {
    if (st.blockedReason === 'offline_video_unavailable') {
      return 'अफलाइन रोकिएको';
    }
    return STAGE_CELL_STATUS_LABELS[st.status].nepali;
  }
  return STAGE_CELL_STATUS_LABELS[st.status].nepali;
}

export function LevelModulesProgressList({
  level,
  levelSummary,
  levelResume,
  expanded,
  onToggleExpand,
  onOpenModule,
}: LevelModulesProgressListProps) {
  return (
    <div className="pt-3 border-t border-[#E5EAF2] space-y-3">
      <button
        type="button"
        onClick={onToggleExpand}
        aria-expanded={expanded}
        className="w-full flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
      >
        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-semibold text-[#172033] tabular-nums">
          <span>मोड्युलअनुसार प्रगति ({level.modules.length} मोड्युल)</span>
          <span className="text-[#64748B] font-normal">·</span>
          <span className="text-[#2563EB]">
            {levelSummary.completedModulesCount}/{levelSummary.totalModules} मोड्युल पूरा ·{' '}
            {levelSummary.completedStagesCount}/{levelSummary.totalStages} चरण
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB]">
          <span>{expanded ? 'लुकाउनुहोस्' : 'मोड्युल सूची हेर्नुहोस्'}</span>
          {expanded ? (
            <ChevronUp className="w-4 h-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="space-y-3">
          {levelSummary.modules.map((modSummary) => {
            const modMeta = MODULE_STATUS_LABELS[modSummary.status];
            const resumeTarget = resolveModuleResumeTarget({
              levelId: level.id,
              moduleIndex: modSummary.moduleIndex,
              moduleSummary: modSummary,
              levelResume,
            });
            const isResumableHere = resumeTarget.resumedFromSaved;

            return (
              <div
                key={modSummary.moduleId}
                className={`rounded-xl border p-4 space-y-3.5 transition-colors ${
                  modSummary.status === 'completed'
                    ? 'bg-[#EFF6FF]/50 border-[#2563EB]/35'
                    : modSummary.status === 'in_progress'
                      ? 'bg-[#EFF6FF]/40 border-[#2563EB]/30'
                      : 'bg-white border-[#E5EAF2]'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                      <span className="font-semibold text-[#2563EB]">
                        मोड्युल ०{modSummary.moduleIndex + 1}
                      </span>
                      <span aria-hidden="true" className="text-[#94A3B8]">
                        ·
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          modSummary.status === 'completed'
                            ? 'text-[#15803D]'
                            : modSummary.status === 'in_progress'
                              ? 'text-[#2563EB]'
                              : 'text-[#64748B]'
                        }`}
                      >
                        {modSummary.status === 'completed' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        ) : modSummary.status === 'in_progress' ? (
                          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <Circle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>{modMeta.badgeText}</span>
                      </span>
                      <span aria-hidden="true" className="text-[#94A3B8]">
                        ·
                      </span>
                      <span className="text-[#172033] font-medium">
                        {modSummary.completedStagesCount}/{modSummary.totalStages} चरण ({modSummary.progressPercent}%)
                      </span>
                    </div>
                    <h4 className="font-display text-base font-semibold text-[#172033]">
                      {modSummary.moduleTitle}
                    </h4>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onOpenModule(level.id, resumeTarget.lessonId, resumeTarget.stageId)
                    }
                    className={`inline-flex items-center justify-center gap-2 px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      modSummary.status === 'completed'
                        ? 'bg-white hover:bg-[#F7F9FC] text-[#172033] border border-[#E5EAF2]'
                        : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                    }`}
                  >
                    <PlayCircle
                      className={`w-3.5 h-3.5 ${
                        modSummary.status === 'completed' ? 'text-[#2563EB]' : 'text-[#F4A62A]'
                      }`}
                      aria-hidden="true"
                    />
                    <span>
                      {modSummary.status === 'completed'
                        ? 'पुनः हेर्नुहोस्'
                        : isResumableHere
                          ? `जारी राख्नुहोस् (${resumeTarget.stageEnglishLabel})`
                          : modSummary.status === 'in_progress'
                            ? `अर्को: ${resumeTarget.stageEnglishLabel}`
                            : 'सुरु गर्नुहोस्'}
                    </span>
                  </button>
                </div>

                {/* 5-Stage Read-Only Progress Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {STAGE_DISPLAY_META.map((stage) => {
                    const detail = modSummary.stages[stage.id];
                    const isDone = detail.status === 'completed';
                    const isInProg = detail.status === 'in_progress';
                    const isBlocked = Boolean(detail.blockedReason);
                    const subLabel = getStageTooltipOrSubLabel(modSummary, stage.id);

                    return (
                      <div
                        key={stage.id}
                        className={`px-3 py-2 rounded-lg border text-xs ${
                          isDone
                            ? 'bg-[#EFF6FF] border-[#2563EB]/45 text-[#172033]'
                            : isInProg
                              ? 'bg-[#EFF6FF] border-[#2563EB]/40 text-[#172033]'
                              : isBlocked
                                ? 'bg-[#FFFBEB] border-[#D97706]/35 text-[#92400E]'
                                : 'bg-[#F7F9FC] border-[#E5EAF2] text-[#64748B]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 font-semibold">
                          <span className="truncate">{stage.englishLabel}</span>
                          {isDone ? (
                            <Check className="w-3.5 h-3.5 text-[#15803D] shrink-0" aria-hidden="true" />
                          ) : isInProg ? (
                            <Clock className="w-3.5 h-3.5 text-[#2563EB] shrink-0" aria-hidden="true" />
                          ) : isBlocked ? (
                            <AlertCircle className="w-3.5 h-3.5 text-[#D97706] shrink-0" aria-hidden="true" />
                          ) : (
                            <Circle className="w-3 h-3 text-[#94A3B8] shrink-0" aria-hidden="true" />
                          )}
                        </div>
                        <p className="text-[11px] font-medium mt-0.5 truncate">
                          {stage.nepaliLabel} · {subLabel}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
