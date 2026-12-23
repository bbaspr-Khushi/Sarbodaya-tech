import test from 'node:test';
import assert from 'node:assert/strict';
import { BLUEPRINT_LIMITS, COURSE_LEVELS } from '../src/data/platformContent';
import {
  evaluatePracticeActivity,
  getPracticeActivitiesForLevel,
  getPracticeActivityById,
  PRACTICE_ACTIVITIES,
  PracticeActivityType,
} from '../src/data/practiceActivities';
import {
  buildReflectionNoteSnippet,
  loadUserPracticeMap,
  PracticeSubmissionState,
  removeUserPracticeEntry,
  saveUserPracticeEntry,
  StorageLike,
} from '../src/lib/practiceStorage';

function createMemoryStorage(): StorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      store.set(k, v);
    },
    removeItem: (k) => {
      store.delete(k);
    },
  };
}

test('All existing lessons across Basic, Intermediate, and Advanced connect to Practice activities', () => {
  const basic = getPracticeActivitiesForLevel('basic');
  const intermediate = getPracticeActivitiesForLevel('intermediate');
  const advanced = getPracticeActivitiesForLevel('advanced');

  assert.equal(basic.length, 4);
  assert.equal(intermediate.length, 5);
  assert.equal(advanced.length, 30);
  assert.equal(PRACTICE_ACTIVITIES.length, 39);

  COURSE_LEVELS.forEach((level) => {
    level.modules.forEach((mod, mIdx) => {
      const lessonCount = mod.topics && mod.topics.length > 0 ? mod.topics.length : 1;
      for (let lIdx = 0; lIdx < lessonCount; lIdx += 1) {
        const expectedId = `${level.id}-m${mIdx}-l${lIdx}`;
        const activity = getPracticeActivityById(expectedId);
        assert.ok(activity, `Missing activity for ${expectedId}`);
        assert.ok(activity.title.trim().length > 5);
        assert.ok(activity.objective.trim().length > 5);
        assert.ok(activity.instructions.trim().length > 5);
        assert.ok(activity.requiredTask.trim().length > 5);
      }
    });
  });
});

test('Advanced activities are strictly educator/education oriented and all 6 activity types are present', () => {
  const advanced = getPracticeActivitiesForLevel('advanced');
  const typesSeen = new Set<PracticeActivityType>();
  PRACTICE_ACTIVITIES.forEach((a) => typesSeen.add(a.type));

  assert.deepEqual(
    Array.from(typesSeen).sort(),
    ['document_task', 'prompt', 'reflection', 'scenario', 'short_answer', 'workflow'].sort()
  );

  const educationMarkerRegex =
    /शिक्षक|विद्यार्थी|कक्षा|पाठ|विद्यालय|मूल्याङ्कन|शैक्षिक|प्रश्न|स्लाइड|NotebookLM|RAG|Lesson|Question|Slide|Classroom|Teaching|Educator/i;

  advanced.forEach((act) => {
    const combined = `${act.title} ${act.instructions} ${act.requiredTask} ${act.objective}`;
    assert.ok(
      educationMarkerRegex.test(combined),
      `Advanced activity ${act.id} should be clearly teacher/education focused`
    );
  });
});

test('Deterministic evaluator handles Prompt, Scenario, Short Answer, Document Task, Workflow, and Reflection constructively', () => {
  // 1. Prompt
  const promptAct = getPracticeActivityById('basic-m2-l0')!;
  const strongPromptFeedback = evaluatePracticeActivity(promptAct, {
    promptText:
      'म कक्षा ८ को विद्यार्थी हुँ। सरल नेपाली भाषामा जलवायु परिवर्तनका ३ मुख्य कारण ५ बुँदामा व्याख्या गरिदिनुहोस्।',
  });
  assert.equal(strongPromptFeedback.status, 'strong');
  assert.ok(strongPromptFeedback.strengths.length > 0);
  assert.ok(strongPromptFeedback.modelGuidance);

  const weakPromptFeedback = evaluatePracticeActivity(promptAct, { promptText: 'जलवायु' });
  assert.equal(weakPromptFeedback.status, 'needs_polish');
  assert.ok(weakPromptFeedback.improvements.length > 0);

  // 2. Scenario (supports multiple reasonable approaches)
  const scenarioAct = getPracticeActivityById('basic-m0-l0')!;
  const multiValidFeedback = evaluatePracticeActivity(scenarioAct, {
    selectedOptionIds: ['voice_typing', 'plant_identifier'],
  });
  assert.equal(multiValidFeedback.status, 'strong');

  const partialValidFeedback = evaluatePracticeActivity(scenarioAct, {
    selectedOptionIds: ['voice_typing'],
  });
  assert.equal(partialValidFeedback.status, 'strong');

  // 3. Short Answer (accepts valid alternative wording when thoughtful)
  const shortAct = getPracticeActivityById('basic-m1-l0')!;
  const altValidFeedback = evaluatePracticeActivity(shortAct, {
    explanationText:
      'आधिकारिक सूचना र AI नमुनामा कार्यक्रमको समय र ठाउँ फरक रहेकाले पहिले प्रमाणित गरिनुपर्छ।',
    checkedChecklistIds: shortAct.rubricChecklist?.slice(0, 1) ?? [],
  });
  assert.equal(altValidFeedback.status, 'strong');

  // 4. Document Task
  const docAct = getPracticeActivityById('intermediate-m1-l0')!;
  const docFeedback = evaluatePracticeActivity(docAct, {
    documentFields: {
      executive_summary: '३२ जना स्थानीय उद्यमी र अभिभावक सहभागी कार्यशालाको संक्षिप्त प्रतिवेदन।',
      key_findings: 'अनलाइन सुरक्षा चुनौती र नेपाली Prompt लेखनमा उत्साहजनक अभ्यास देखियो।',
      next_actions: 'अर्को महिना १ घण्टे फलो-अप सत्र सञ्चालन गर्ने।',
    },
    checkedChecklistIds: docAct.checklistItems ?? [],
  });
  assert.equal(docFeedback.status, 'strong');

  // 5. Workflow ordering
  const workflowAct = getPracticeActivityById('intermediate-m4-l0')!;
  const canonicalOrder = workflowAct.steps!.map((s) => s.id);
  const exactWorkflowFeedback = evaluatePracticeActivity(workflowAct, {
    workflowOrder: canonicalOrder,
  });
  assert.equal(exactWorkflowFeedback.status, 'strong');

  const wrongWorkflowFeedback = evaluatePracticeActivity(workflowAct, {
    workflowOrder: [...canonicalOrder].reverse(),
  });
  assert.equal(wrongWorkflowFeedback.status, 'needs_polish');
  assert.ok(wrongWorkflowFeedback.improvements[0].includes('सुझाव'));

  // 6. Reflection + 500-char Study Notes snippet cap
  const reflectionAct = getPracticeActivityById('advanced-m0-l4')!;
  const reflFeedback = evaluatePracticeActivity(reflectionAct, {
    reflectionLearned: 'कक्षा शिक्षणमा मानवीय संवेदनशीलता र तथ्य जाँच शिक्षककै जिम्मा हो।',
    reflectionApply: 'आगामी हप्ता पाठ योजना तयार पारेपछि पाठ्यपुस्तकसँग मिलाएर मात्र कक्षामा लैजान्छु।',
  });
  assert.equal(reflFeedback.status, 'strong');

  const longNote = buildReflectionNoteSnippet(
    reflectionAct.title,
    'अ'.repeat(350),
    'आ'.repeat(350),
    'पुरानो नोट'
  );
  assert.ok(longNote.length <= BLUEPRINT_LIMITS.SAVED_NOTES_MAX);
});

test('Private browser storage isolates Practice data strictly by signed-in user UID', () => {
  const mem = createMemoryStorage();
  const entryA: PracticeSubmissionState = {
    activityId: 'basic-m2-l0',
    levelId: 'basic',
    payload: { promptText: 'Learner A private prompt draft' },
    submitted: true,
    completed: true,
    feedback: null,
    updatedAt: '2026-12-17T09:00:00.000Z',
  };

  saveUserPracticeEntry('user_alpha_123', 'basic-m2-l0', entryA, mem);

  const loadedA = loadUserPracticeMap('user_alpha_123', mem);
  const loadedB = loadUserPracticeMap('user_beta_456', mem);
  const loadedGuest = loadUserPracticeMap(null, mem);
  const loadedInvalid = loadUserPracticeMap('../user_alpha_123', mem);

  assert.equal(loadedA['basic-m2-l0']?.payload.promptText, 'Learner A private prompt draft');
  assert.deepEqual(loadedB, {});
  assert.deepEqual(loadedGuest, {});
  assert.deepEqual(loadedInvalid, {});

  removeUserPracticeEntry('user_alpha_123', 'basic-m2-l0', mem);
  assert.deepEqual(loadUserPracticeMap('user_alpha_123', mem), {});
});
