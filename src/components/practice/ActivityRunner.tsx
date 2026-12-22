import { CheckCircle2, Circle, FileQuestion, ShieldAlert } from 'lucide-react';
import {
  evaluatePracticeActivity,
  PRACTICE_TYPE_META,
  PracticeActivity,
} from '../../data/practiceActivities';
import {
  PracticeSubmissionPayload,
  PracticeSubmissionState,
} from '../../lib/practiceStorage';
import { PromptWritingActivity } from './PromptWritingActivity';
import { ScenarioActivity } from './ScenarioActivity';
import { ShortAnswerActivity } from './ShortAnswerActivity';
import { DocumentTaskActivity } from './DocumentTaskActivity';
import { WorkflowOrderActivity } from './WorkflowOrderActivity';
import { ReflectionActivity } from './ReflectionActivity';
import { ActivityFeedbackPanel } from './ActivityFeedbackPanel';

interface ActivityRunnerProps {
  activity: PracticeActivity;
  submission?: PracticeSubmissionState;
  onUpdateSubmission: (activityId: string, nextState: PracticeSubmissionState) => void;
  compact?: boolean;
}

export function ActivityRunner({
  activity,
  submission,
  onUpdateSubmission,
  compact = false,
}: ActivityRunnerProps) {
  const typeMeta = PRACTICE_TYPE_META[activity.type];
  const payload: PracticeSubmissionPayload = submission?.payload ?? {};
  const isSubmitted = Boolean(submission?.submitted);
  const isCompleted = Boolean(submission?.completed);

  const handleDraftChange = (nextPayload: PracticeSubmissionPayload) => {
    onUpdateSubmission(activity.id, {
      activityId: activity.id,
      levelId: activity.levelId,
      payload: nextPayload,
      submitted: false,
      completed: isCompleted,
      feedback: submission?.feedback ?? null,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSubmit = () => {
    const feedback = evaluatePracticeActivity(activity, payload);
    onUpdateSubmission(activity.id, {
      activityId: activity.id,
      levelId: activity.levelId,
      payload,
      submitted: true,
      completed: true,
      feedback,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleRetry = () => {
    onUpdateSubmission(activity.id, {
      activityId: activity.id,
      levelId: activity.levelId,
      payload,
      submitted: false,
      completed: isCompleted,
      feedback: null,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-6">
      {/* Activity Header & Metadata */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[#0F766E] font-semibold">{typeMeta.nepaliLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{typeMeta.englishLabel}</span>
            {!compact && (
              <>
                <span aria-hidden="true">·</span>
                <span>{activity.moduleTitle}</span>
              </>
            )}
          </div>

          <span
            className={`inline-flex items-center gap-1.5 font-semibold ${
              isCompleted ? 'text-[#15803D]' : 'text-[#64748B]'
            }`}
          >
            {isCompleted ? (
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Circle className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{isCompleted ? 'अभ्यास पूरा (Attempted)' : 'पूरा गर्न बाँकी'}</span>
          </span>
        </div>

        <h3 className="font-display text-xl sm:text-2xl font-medium text-[#142B4A] leading-snug">
          {activity.title}
        </h3>

        <div className="space-y-1.5 text-sm text-[#1E293B] leading-relaxed">
          <p>
            <strong className="text-[#142B4A] font-semibold">सिकाइ उद्देश्य:</strong>{' '}
            {activity.objective}
          </p>
          <p>
            <strong className="text-[#142B4A] font-semibold">निर्देशन:</strong>{' '}
            {activity.instructions}
          </p>
          <p className="text-[#0F766E] font-medium">
            <strong className="text-[#142B4A] font-semibold">आवश्यक कार्य:</strong>{' '}
            {activity.requiredTask}
          </p>
        </div>

        {activity.safetyReminder && (
          <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#D97706]/35 flex items-start gap-2.5 text-xs sm:text-sm text-[#92400E]">
            <ShieldAlert className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{activity.safetyReminder}</span>
          </div>
        )}
      </div>

      {/* Reusable Activity Engine A-F */}
      <div className="pt-4 border-t border-[#E2E8F0]">
        {activity.type === 'prompt' && (
          <PromptWritingActivity
            activity={activity}
            payload={payload}
            onChange={handleDraftChange}
            onSubmit={handleSubmit}
          />
        )}
        {activity.type === 'scenario' && (
          <ScenarioActivity
            activity={activity}
            payload={payload}
            onChange={handleDraftChange}
            onSubmit={handleSubmit}
          />
        )}
        {activity.type === 'short_answer' && (
          <ShortAnswerActivity
            activity={activity}
            payload={payload}
            onChange={handleDraftChange}
            onSubmit={handleSubmit}
          />
        )}
        {activity.type === 'document_task' && (
          <DocumentTaskActivity
            activity={activity}
            payload={payload}
            onChange={handleDraftChange}
            onSubmit={handleSubmit}
          />
        )}
        {activity.type === 'workflow' && (
          <WorkflowOrderActivity
            activity={activity}
            payload={payload}
            onChange={handleDraftChange}
            onSubmit={handleSubmit}
          />
        )}
        {activity.type === 'reflection' && (
          <ReflectionActivity
            activity={activity}
            payload={payload}
            onChange={handleDraftChange}
            onSubmit={handleSubmit}
          />
        )}
      </div>

      {/* Constructive Deterministic Feedback Panel */}
      {(isSubmitted || submission?.feedback) && (
        <ActivityFeedbackPanel
          feedback={submission?.feedback ?? null}
          completed={isCompleted}
          onRetry={handleRetry}
        />
      )}

      {/* Honest Optional Instructor Resource Slot */}
      {activity.instructorResourcePlaceholder && (
        <div className="p-3.5 rounded-xl bg-[#F7F9FC] border border-[#E2E8F0] flex items-start gap-2.5 text-xs text-[#64748B]">
          <FileQuestion className="w-4 h-4 text-[#64748B] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{activity.instructorResourcePlaceholder}</span>
        </div>
      )}
    </div>
  );
}
