import { CourseLevel, LevelId, COURSE_LEVELS } from './platformContent';
import { ENRICHED_LESSONS } from './enrichedLessonContent';
import { ADVANCED_MODULE_ASSESSMENTS } from './advancedModuleAssessments';

export type PrototypeQuestionType = 'mcq' | 'true_false';
export type PrototypeDifficulty = 'easy' | 'medium' | 'challenging';
export type DraftReviewStatus = 'draft' | 'approved' | 'rejected';
export type QuizUxSimulationMode =
  | 'normal'
  | 'loading'
  | 'empty'
  | 'error'
  | 'offline_local'
  | 'pending_sync';

export interface PrototypeQuizQuestion {
  id: string;
  levelId: LevelId;
  moduleIndex: number;
  moduleTitle: string;
  lessonRef: string;
  type: PrototypeQuestionType;
  difficulty: PrototypeDifficulty;
  prompt: string;
  options: string[];
  correctOptionIndex: number;
  explanation: string;
  explanationEn?: string;
}

export interface PrototypeAttemptHistoryItem {
  id: string;
  levelId: LevelId;
  moduleTitle: string;
  dateLabel: string;
  attemptNumber: number;
  totalQuestions: number;
  correctCount: number;
  scorePercent: number;
  status: 'completed' | 'in_progress';
  syncPreview: 'local_only' | 'pending_sync' | 'future_cloud';
}

export interface PrototypeReviewerDraftItem {
  id: string;
  status: DraftReviewStatus;
  levelId: LevelId;
  moduleTitle: string;
  lessonTitle: string;
  type: PrototypeQuestionType;
  difficulty: PrototypeDifficulty;
  createdDate: string;
  sourceSummary: string;
  prompt: string;
  options: string[];
  correctOptionIndex: number;
  explanation: string;
  reviewerNote?: string;
}

export const QUIZ_PROTOTYPE_MAX_RETRIES = 3;

export const QUIZ_LEVEL_META: Record<
  LevelId,
  {
    quizTitle: string;
    subtitle: string;
    instructions: string[];
  }
> = {
  basic: {
    quizTitle: 'तह ०१ मूल्याङ्कन — AI साक्षरता र सुरक्षित प्रयोग',
    subtitle: 'Basic – AI Literacy & Practical Use · Test Stage Assessment (70% Pass)',
    instructions: [
      'MCQ र True/False प्रश्नहरू एक-एक गरी देखा पर्छन्; अघिल्लो/अर्को वा प्रश्न नम्बरबाट उत्तर परिवर्तन गर्न सकिन्छ।',
      'सही उत्तर = १ अङ्क, गलत वा छुटेको उत्तर = ० अङ्क। उत्तीर्ण (Pass) हुन कम्तीमा ७०% अङ्क आवश्यक छ।',
      'अधिकतम ३ कुल प्रयास (Attempt 1 + २ Retry) उपलब्ध छन्। हाल प्रयास अभिलेख सत्र मेमोरी (Session Memory) मा मात्र राखिन्छ।',
    ],
  },
  intermediate: {
    quizTitle: 'तह ०२ मूल्याङ्कन — AI उत्पादकत्व र कार्यप्रवाह',
    subtitle: 'Intermediate – AI Productivity & Professional Skills · Test Stage Assessment (70% Pass)',
    instructions: [
      'प्रत्येक प्रश्नमा MCQ वा True/False विकल्प छान्नुहोस्; अन्तिम बुझाइ पुष्टि गर्नुअघि सही उत्तर देखाइँदैन।',
      'सही उत्तर = १ अङ्क, गलत/छुटेको = ० अङ्क। उत्तीर्ण हुन न्यूनतम ७०% प्रतिशत आवश्यक पर्छ।',
      'अधिकतम ३ कुल प्रयास सीमित छन्। उत्तीर्ण भएपछि "Test चरण पूरा पुष्टि" थिचेर प्रगति अद्यावधिक गर्न सकिन्छ।',
    ],
  },
  advanced: {
    quizTitle: 'तह ०३ मूल्याङ्कन — शिक्षकका लागि AI तर्क, RAG र मूल्याङ्कन',
    subtitle: 'Advanced – AI Reasoning, Concept Automation & Innovation (Teachers & Educators)',
    instructions: [
      'यो तह विशेष गरी शिक्षक, प्रशिक्षक र शिक्षाकर्मीका लागि तयार पारिएको मूल्याङ्कन हो।',
      'NotebookLM, RAG स्रोत-उद्धरण, पाठ योजना र नैतिक कक्षा प्रयोगसम्बन्धी प्रश्नहरूमा कम्तीमा ७०% अङ्क आवश्यक छ।',
      'यस तहका मोड्युलहरूमा स्वीकृत १५ प्रश्नहरूको सेटबाट मूल्याङ्कन चल्छ।',
    ],
  },
};

function buildPrototypeQuizQuestions(): Record<LevelId, PrototypeQuizQuestion[]> {
  const result: Record<LevelId, PrototypeQuizQuestion[]> = {
    basic: [],
    intermediate: [],
    advanced: [],
  };

  const allAssessmentSources = [
    ...Object.values(ENRICHED_LESSONS),
    ...Object.values(ADVANCED_MODULE_ASSESSMENTS),
  ];

  for (const lesson of allAssessmentSources) {
    const lessonId = lesson.lessonId;
    const levelId = lesson.levelId;
    const moduleIndex = lesson.moduleIndex;
    const mod = COURSE_LEVELS.find((l) => l.id === levelId)?.modules[moduleIndex];
    const moduleTitle = mod?.title ?? lesson.title;

    lesson.assessmentQuestions.forEach((aq, idx) => {
      let qType: 'mcq' | 'true_false' = 'mcq';
      let options = aq.options ?? [];
      let correctIndex = typeof aq.correctIndexOrAnswer === 'number' ? aq.correctIndexOrAnswer : 0;

      if (aq.type === 'true_false') {
        qType = 'true_false';
        if (options.length !== 2) {
          options = ['सही (True)', 'गलत (False)'];
        }
      } else if (aq.type === 'short_answer' || aq.type === 'scenario') {
        qType = 'mcq';
        if (
          aq.quizOptions &&
          aq.quizOptions.length >= 2 &&
          typeof aq.quizCorrectIndex === 'number'
        ) {
          options = aq.quizOptions;
          correctIndex = aq.quizCorrectIndex;
        } else if (!options || options.length < 2) {
          const ansText =
            typeof aq.correctIndexOrAnswer === 'string'
              ? aq.correctIndexOrAnswer
              : 'मानवीय समीक्षा र तथ्य जाँच';
          options = [
            ansText,
            'अन्य वैकल्पिक दृष्टिकोण वा सामान्य अनुमान',
            'माथिका कुनै पनि होइनन्',
            'अपूर्ण वा अप्रमाणित विवरण',
          ];
          correctIndex = 0;
        }
      }

      result[levelId].push({
        id: `${lessonId}-${aq.id}`,
        levelId,
        moduleIndex,
        moduleTitle,
        lessonRef: `${lesson.title} · प्रश्न ${idx + 1}`,
        type: qType,
        difficulty: idx < 4 ? 'easy' : idx < 10 ? 'medium' : 'challenging',
        prompt: aq.prompt,
        options,
        correctOptionIndex: correctIndex,
        explanation: aq.explanation,
        explanationEn: `Explanation for assessment question ${aq.id}`,
      });
    });
  }

  return result;
}

export const PROTOTYPE_QUIZ_QUESTIONS: Record<LevelId, PrototypeQuizQuestion[]> = buildPrototypeQuizQuestions();

export const PROTOTYPE_ATTEMPT_HISTORY: PrototypeAttemptHistoryItem[] = [
  {
    id: 'att-preview-1',
    levelId: 'basic',
    moduleTitle: 'तह ०१ समग्र नमुना क्विज',
    dateLabel: '२०८३ पुस २ · नमुना अभिलेख',
    attemptNumber: 1,
    totalQuestions: 15,
    correctCount: 12,
    scorePercent: 80,
    status: 'completed',
    syncPreview: 'pending_sync',
  },
  {
    id: 'att-preview-2',
    levelId: 'intermediate',
    moduleTitle: 'तह ०२ समग्र नमुना क्विज',
    dateLabel: '२०८३ पुस १ · नमुना अभिलेख',
    attemptNumber: 1,
    totalQuestions: 15,
    correctCount: 10,
    scorePercent: 67,
    status: 'completed',
    syncPreview: 'local_only',
  },
  {
    id: 'att-preview-3',
    levelId: 'advanced',
    moduleTitle: 'तह ०३ शिक्षक मूल्याङ्कन नमुना',
    dateLabel: '२०८३ मङ्सिर २९ · नमुना अभिलेख',
    attemptNumber: 2,
    totalQuestions: 15,
    correctCount: 15,
    scorePercent: 100,
    status: 'completed',
    syncPreview: 'future_cloud',
  },
];

export const INITIAL_REVIEWER_DRAFTS: PrototypeReviewerDraftItem[] = [
  {
    id: 'draft-adv-01',
    status: 'draft',
    levelId: 'advanced',
    moduleTitle: 'Module 02: NotebookLM for Teachers',
    lessonTitle: 'शिक्षण तयारीका लागि स्रोत-आधारित (Source-grounded) उत्तरको प्रयोग',
    type: 'mcq',
    difficulty: 'medium',
    createdDate: '२०८३ पुस २',
    sourceSummary: 'Advanced Module 02 पाठ सारांशबाट प्रस्तावित नमुना मस्यौदा',
    prompt:
      'शिक्षकले कक्षाको लागि पाठ्यक्रम PDF अपलोड गरेपछि NotebookLM बाट उत्तर लिँदा कुन सुविधा तथ्य जाँचका लागि उपयोगी हुन्छ?',
    options: [
      'प्रत्येक दाबीसँगै मूल पृष्ठ वा खण्डको उद्धरण (Citation) देखिनु',
      'इन्टरनेटका अप्रमाणित ब्लगहरू स्वतः मिश्रण हुनु',
      'स्रोत नदेखाई अनियमित अङ्क दिनु',
      'विद्यार्थीको व्यक्तिगत इमेल स्वतः सार्वजनिक गर्नु',
    ],
    correctOptionIndex: 0,
    explanation:
      'Source-grounded प्रणालीमा उद्धरण क्लिक गरी मूल पाठ्यसामग्री तुरुन्तै प्रमाणित गर्न सकिन्छ।',
    reviewerNote: 'शिक्षक तालिमका लागि स्पष्ट र सान्दर्भिक छ; अन्तिम भाषा जाँच बाँकी।',
  },
  {
    id: 'draft-adv-02',
    status: 'draft',
    levelId: 'advanced',
    moduleTitle: 'Module 03: RAG and Educational Knowledge Systems',
    lessonTitle: 'स्रोत उद्धरणसहितको उत्तर र प्रमाणिकरण (Verification) अभ्यास',
    type: 'true_false',
    difficulty: 'challenging',
    createdDate: '२०८३ पुस २',
    sourceSummary: 'Advanced Module 03 पाठबाट प्रस्तावित True/False मस्यौदा',
    prompt:
      'सही वा गलत: RAG प्रणाली जडान गरिएको शैक्षिक सहायकले कहिल्यै गल्ती नगर्ने भएकाले शिक्षकले स्रोत उद्धरण जाँच्नुपर्दैन।',
    options: ['सही (True)', 'गलत (False)'],
    correctOptionIndex: 1,
    explanation:
      'गलत हो। RAG ले सटीकता बढाए पनि गलत खण्ड छनोट वा व्याख्या त्रुटि हुन सक्ने भएकाले मानवीय प्रमाणिकरण आवश्यक छ।',
    reviewerNote: 'भ्रामक धारणा हटाउन उपयोगी True/False प्रश्न।',
  },
  {
    id: 'approved-basic-01',
    status: 'approved',
    levelId: 'basic',
    moduleTitle: 'Module 04: AI Safety, Privacy & Fact-Checking',
    lessonTitle: 'गोपनीयता (Privacy), गलत सूचना पहिचान र सुरक्षित अभ्यास',
    type: 'mcq',
    difficulty: 'easy',
    createdDate: '२०८३ पुस २',
    sourceSummary: 'Basic Module 04 सुरक्षा र गोपनीयता पाठबाट स्वीकृत प्रश्न',
    prompt:
      'सार्वजनिक AI उपकरणमा विद्यार्थी वा ग्राहकको विवरण विश्लेषण गर्नुपर्दा सबैभन्दा सुरक्षित अभ्यास कुन हो?',
    options: [
      'नागरिकता नम्बर र पूरा नाम हटाएर गुप्त कोड वा सामान्य उदाहरण प्रयोग गर्नु',
      'सबैको वास्तविक फोन नम्बर र ठेगाना सीधै च्याटमा पेस्ट गर्नु',
      'संस्थाको पासवर्डसहितको एक्सेल फाइल अपलोड गर्नु',
      'अपरिचित वेबसाइटमा व्यक्तिगत कागजात सेयर गर्नु',
    ],
    correctOptionIndex: 0,
    explanation:
      'संवेदनशील व्यक्तिगत पहिचान (PII) हटाएर वा गुप्तीकरण (Anonymization) गरेर मात्र सार्वजनिक AI मा विवरण राख्नु सुरक्षित अभ्यास हो।',
    reviewerNote: 'गोपनीयता मापदण्ड र सरल नेपाली भाषा दुवै स्पष्ट भएकाले प्रश्न बैंकमा स्वीकृत।',
  },
  {
    id: 'rejected-int-01',
    status: 'rejected',
    levelId: 'intermediate',
    moduleTitle: 'Module 01: Prompt Engineering for Work',
    lessonTitle: 'उन्नत Prompting र भूमिका-आधारित संरचना',
    type: 'true_false',
    difficulty: 'medium',
    createdDate: '२०८३ पुस २',
    sourceSummary: 'Intermediate Module 01 बाट परीक्षण मस्यौदा (अस्पष्ट शब्द र दोहोरिएको अर्थ)',
    prompt:
      'सही वा गलत: AI लाई जहिले पनि छोटो एक शब्द मात्र लेखेर छोड्दा सबैभन्दा उत्तम प्रतिवेदन बन्छ र समीक्षा गर्नै पर्दैन।',
    options: ['सही (True)', 'गलत (False)'],
    correctOptionIndex: 1,
    explanation:
      'गलत हो। व्यावसायिक प्रतिवेदनका लागि स्पष्ट भूमिका, सन्दर्भ र सीमा आवश्यक हुन्छ तथा मानवीय समीक्षा अनिवार्य हुन्छ।',
    reviewerNote: 'दुई फरक अवधारणा (छोटो Prompt र मानवीय समीक्षा) एउटै वाक्यमा मिसाएकाले अस्वीकृत; अलग-अलग स्पष्ट प्रश्न बनाउनुपर्ने।',
  },
];
