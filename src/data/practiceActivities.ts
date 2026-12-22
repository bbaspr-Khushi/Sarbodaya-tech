import { COURSE_LEVELS, LevelId } from './platformContent';
import { PracticeFeedback, PracticeSubmissionPayload } from '../lib/practiceStorage';

export type PracticeActivityType =
  | 'prompt'
  | 'scenario'
  | 'short_answer'
  | 'document_task'
  | 'workflow'
  | 'reflection';

export const PRACTICE_TYPE_META: Record<
  PracticeActivityType,
  { nepaliLabel: string; englishLabel: string }
> = {
  prompt: { nepaliLabel: 'Prompt लेखन अभ्यास', englishLabel: 'Prompt Writing' },
  scenario: { nepaliLabel: 'परिस्थितिगत अभ्यास', englishLabel: 'Scenario Practice' },
  short_answer: { nepaliLabel: 'छोटो उत्तर अभ्यास', englishLabel: 'Short Answer' },
  document_task: { nepaliLabel: 'सामग्री निर्माण कार्य', englishLabel: 'Document & Content Task' },
  workflow: { nepaliLabel: 'कार्यप्रवाह क्रम अभ्यास', englishLabel: 'Workflow Ordering' },
  reflection: { nepaliLabel: 'निजी सिकाइ चिन्तन', englishLabel: 'Private Reflection' },
};

export interface PromptChecklistCriterion {
  id: string;
  label: string;
  keywords: string[];
}

export interface ScenarioOption {
  id: string;
  label: string;
  rationale: string;
  isRecommended: boolean;
}

export interface DocumentFieldDef {
  id: string;
  label: string;
  placeholder: string;
  minLength?: number;
}

export interface WorkflowStepDef {
  id: string;
  label: string;
  hint: string;
}

export interface PracticeActivity {
  id: string;
  levelId: LevelId;
  moduleIndex: number;
  lessonIndex: number;
  moduleTitle: string;
  lessonTitle: string;
  type: PracticeActivityType;
  title: string;
  objective: string;
  instructions: string;
  requiredTask: string;
  safetyReminder?: string;
  instructorResourcePlaceholder?: string;
  // Type-specific fields
  weakPromptExample?: string;
  starterHint?: string;
  structureChecklist?: PromptChecklistCriterion[];
  sampleStrongPrompt?: string;

  scenarioContext?: string;
  allowMultiple?: boolean;
  options?: ScenarioOption[];
  acceptableOptionIds?: string[];
  requireExplanation?: boolean;
  modelTakeaway?: string;

  referenceMaterial?: string;
  questionPrompt?: string;
  rubricChecklist?: string[];
  keyConcepts?: string[];
  modelAnswer?: string;

  sourceDataTitle?: string;
  sourceDataItems?: string[];
  fields?: DocumentFieldDef[];
  checklistItems?: string[];
  modelOutline?: string;

  steps?: WorkflowStepDef[];
  initialOrder?: string[];

  learnedPrompt?: string;
  applyPrompt?: string;
  privacyNote?: string;
  reflectionHints?: string[];
}

const DEFAULT_PROMPT_CHECKLIST: PromptChecklistCriterion[] = [
  {
    id: 'role',
    label: 'भूमिका (Role) स्पष्ट छ — जस्तै: म कक्षा ८ को शिक्षक हुँ वा विद्यार्थी हुँ',
    keywords: ['शिक्षक', 'विद्यार्थी', 'teacher', 'student', 'mentor', 'educator', 'प्रशिक्षक', 'भूमिका', 'role', 'act as', 'हुँ'],
  },
  {
    id: 'context',
    label: 'सन्दर्भ (Context) उल्लेख छ — विषय, कक्षा, तह वा उद्देश्य',
    keywords: ['कक्षा', 'विषय', 'grade', 'class', 'level', 'नेपाली', 'विज्ञान', 'गणित', 'अध्ययन', 'सन्दर्भ', 'विद्यालय', 'school', 'context'],
  },
  {
    id: 'task',
    label: 'मुख्य कार्य (Task) स्पष्ट छ — के तयार गर्ने वा बुझाउने',
    keywords: ['बनाउ', 'तयार', 'सारांश', 'व्याख्या', 'सूची', 'उदाहरण', 'योजना', 'summary', 'create', 'explain', 'write', 'list', 'plan', 'प्रश्न', 'लेख'],
  },
  {
    id: 'format',
    label: 'नतिजाको ढाँचा (Output Format) तोकिएको छ — बुँदा, तालिका, वा सरल भाषा',
    keywords: ['बुँदा', 'तालिका', 'चरण', 'सरल', 'छोटो', 'table', 'bullet', 'points', 'nepali', 'format', 'मिनेट', 'वाक्य'],
  },
];

function getLessonMeta(levelId: LevelId, moduleIndex: number, lessonIndex: number) {
  const level = COURSE_LEVELS.find((l) => l.id === levelId) ?? COURSE_LEVELS[0];
  const mod = level.modules[moduleIndex] ?? level.modules[0];
  const lessonTitle =
    mod.topics && mod.topics[lessonIndex] ? mod.topics[lessonIndex] : mod.title;
  return {
    moduleTitle: mod.title,
    moduleDetail: mod.detail,
    lessonTitle,
  };
}

function makeActivityBase(
  levelId: LevelId,
  moduleIndex: number,
  lessonIndex: number,
  type: PracticeActivityType
) {
  const meta = getLessonMeta(levelId, moduleIndex, lessonIndex);
  return {
    id: `${levelId}-m${moduleIndex}-l${lessonIndex}`,
    levelId,
    moduleIndex,
    lessonIndex,
    moduleTitle: meta.moduleTitle,
    lessonTitle: meta.lessonTitle,
    objective: `${meta.moduleDetail} (पाठ: ${meta.lessonTitle})`,
    type,
  };
}

// ---------------------------------------------------------------------------
// BASIC LEVEL ACTIVITIES (4 Modules)
// ---------------------------------------------------------------------------
const BASIC_ACTIVITIES: PracticeActivity[] = [
  {
    ...makeActivityBase('basic', 0, 0, 'scenario'),
    title: 'दैनिक जीवनमा AI प्रयोग पहिचान अभ्यास',
    instructions:
      'तल दिइएका दैनिक अवस्थाहरू पढ्नुहोस् र तीमध्ये कुन-कुन अवस्थामा वास्तविक रूपमा कृत्रिम बुद्धिमत्ता (AI) प्रयोग भइरहेको हुन्छ छान्नुहोस्।',
    requiredTask:
      'उपयुक्त विकल्प(हरू) छान्नुहोस् र छोटकरीमा किन ती AI का उदाहरण हुन् भनी लेख्नुहोस्।',
    safetyReminder:
      'अभ्यासमा काल्पनिक उदाहरण मात्र प्रयोग गरिएको छ। कुनै व्यक्तिगत खाता वा पासवर्ड प्रविष्ट नगर्नुहोस्।',
    scenarioContext:
      'रमेश र सीता आफ्नो विद्यालय र घरका दैनिक काममा विभिन्न डिजिटल उपकरण प्रयोग गर्छन्: (क) नेपाली आवाजबाट टाइप हुने मोबाइल Voice Typing, (ख) सामान्य डिजिटल घडीको Alarm, (ग) तस्बिरबाट बोटबिरुवाको नाम चिन्ने एप, र (घ) साधारण Pocket Calculator।',
    allowMultiple: true,
    requireExplanation: false,
    options: [
      {
        id: 'voice_typing',
        label: 'नेपाली आवाज सुनेर अक्षरमा बदल्ने Voice Typing सुविधा',
        rationale: 'सही हो — बोलीको ढाँचा बुझ्न र शब्दमा रूपान्तरण गर्न Speech Recognition AI प्रयोग हुन्छ।',
        isRecommended: true,
      },
      {
        id: 'plant_identifier',
        label: 'फोटो खिचेर बोटबिरुवाको नाम अनुमान गर्ने एप',
        rationale: 'सही हो — तस्बिरका आकृति र रङ विश्लेषण गर्न Computer Vision (AI) प्रयोग गरिन्छ।',
        isRecommended: true,
      },
      {
        id: 'simple_alarm',
        label: 'तोकिएको समयमा मात्र बज्ने साधारण घडीको Alarm',
        rationale: 'साधारण Alarm पूर्व-निर्धारित समय जाँच मात्र हो; यसमा डेटा सिक्ने AI हुँदैन।',
        isRecommended: false,
      },
      {
        id: 'basic_calculator',
        label: 'अङ्क जोड्ने र घटाउने साधारण Calculator',
        rationale: 'Calculator ले निश्चित गणितीय नियमअनुसार गणना गर्छ, अनुभवबाट सिक्ने AI प्रयोग गर्दैन।',
        isRecommended: false,
      },
    ],
    acceptableOptionIds: ['voice_typing', 'plant_identifier'],
    modelTakeaway:
      'आवाज चिन्ने, भाषा अनुवाद गर्ने, तस्बिर पहिचान गर्ने वा सिफारिस दिने प्रणालीहरूमा AI प्रयोग हुन्छ, जबकि साधारण Alarm र Calculator पूर्व-निर्धारित नियममा मात्र चल्छन्।',
  },
  {
    ...makeActivityBase('basic', 1, 0, 'short_answer'),
    title: 'AI उत्तर र आधिकारिक स्रोत तुलना अभ्यास',
    instructions:
      'तल दिइएको सन्दर्भ सामग्री र AI ले दिएको नमुना उत्तर तुलना गर्नुहोस्। त्यसपछि कुन कुरा सही छ र कुन कुरा जाँच्नुपर्छ भनी आफ्नै शब्दमा लेख्नुहोस्।',
    requiredTask:
      'कम्तीमा २–३ वाक्यमा AI उत्तरमा देखिएको समस्या वा जाँच्नुपर्ने मुख्य बुँदा लेख्नुहोस्।',
    safetyReminder:
      'AI ले आत्मविश्वासका साथ लेखेको उत्तर पनि कहिलेकाहीँ पुरानो वा अपूर्ण हुन सक्छ। प्रयोग गर्नुअघि सधैँ तथ्य जाँच (Fact-checking) गर्नुहोस्।',
    referenceMaterial:
      'सन्दर्भ सामग्री (काल्पनिक विद्यालय सूचना): "सगरमाथा माध्यमिक विद्यालयको वार्षिक विज्ञान प्रदर्शनी वैशाख १५ गते बिहान १०:०० बजे विद्यालय प्राङ्गणमा हुनेछ। सहभागी विद्यार्थीले वैशाख १२ भित्र नाम दर्ता गर्नुपर्छ।" | AI नमुना उत्तर: "विज्ञान प्रदर्शनी वैशाख १५ गते बिहान ९:०० बजे मुख्य हलमा हुनेछ र वैशाख १४ सम्म नाम दर्ता गर्न सकिन्छ।"',
    questionPrompt:
      'माथिको AI उत्तर र आधिकारिक सूचनाबीच के-के फरक देख्नुभयो? प्रयोग गर्नुअघि कुन जानकारी सच्याउनुपर्छ?',
    rubricChecklist: [
      'समय (१०:०० बजे vs ९:०० बजे) फरक परेको उल्लेख गरियो',
      'स्थान (प्राङ्गण vs मुख्य हल) वा दर्ता मिति (वैशाख १२ vs १४) जाँचियो',
      'आधिकारिक सूचनालाई आधार मान्नुपर्छ भन्ने निष्कर्ष निकालियो',
    ],
    keyConcepts: ['१०', '९', 'समय', 'स्थान', 'प्राङ्गण', 'हल', '१२', '१४', 'मिति', 'दर्ता', 'जाँच', 'फरक', 'सही'],
    modelAnswer:
      'AI उत्तरमा समय (९:०० को सट्टा १०:००), स्थान (मुख्य हलको सट्टा विद्यालय प्राङ्गण) र दर्ता म्याद (वैशाख १४ को सट्टा वैशाख १२) गलत देखियो। त्यसैले विद्यालयको आधिकारिक सूचनासँग तुलना गरेर तथ्य सच्याएपछि मात्र सूचना सेयर गर्नुपर्छ।',
  },
  {
    ...makeActivityBase('basic', 2, 0, 'prompt'),
    title: 'अस्पष्ट Prompt सुधार र सारांश Prompt लेखन अभ्यास',
    instructions:
      'तलको अस्पष्ट Prompt हेर्नुहोस् र तलका ४ बुँदा (भूमिका, सन्दर्भ, मुख्य कार्य, ढाँचा) समेटिने गरी स्पष्ट नेपाली वा अङ्ग्रेजी Prompt लेख्नुहोस्।',
    requiredTask:
      'सारांश वा विषय व्याख्याका लागि स्पष्ट र उपयोगी Prompt तयार गरी जाँच गर्नुहोस्।',
    safetyReminder:
      'Prompt मा कसैको निजी नाम, फोन नम्बर वा व्यक्तिगत विवरण नराख्नुहोस्।',
    weakPromptExample: 'अस्पष्ट Prompt: "जलवायु परिवर्तनबारे लेख।"',
    starterHint:
      'उदाहरणका लागि: कुन कक्षा वा पाठकका लागि हो, कति छोटो हुनुपर्छ, र बुँदागत वा सरल नेपालीमा चाहिन्छ भन्ने खुलाउनुहोस्।',
    structureChecklist: DEFAULT_PROMPT_CHECKLIST,
    sampleStrongPrompt:
      'म कक्षा ७ को विद्यार्थी हुँ। सरल नेपाली भाषामा जलवायु परिवर्तनका मुख्य कारण र विद्यार्थीले गर्न सक्ने ३ व्यावहारिक उपाय ५ वटा छोटा बुँदामा व्याख्या गरिदिनुहोस्।',
  },
  {
    ...makeActivityBase('basic', 3, 0, 'scenario'),
    title: 'गोपनीयता जोखिम पहिचान र सुरक्षित प्रयोग अभ्यास',
    instructions:
      'तल दिइएको परिस्थिति पढेर सार्वजनिक AI उपकरणमा कुन जानकारी राख्नु सुरक्षित हुन्छ र कुन राख्नु जोखिमपूर्ण हुन्छ निर्णय गर्नुहोस्।',
    requiredTask:
      'सबैभन्दा सुरक्षित र जिम्मेवार कदम(हरू) छान्नुहोस् र कारण विचार गर्नुहोस्।',
    safetyReminder:
      'कहिल्यै पनि पासवर्ड, नागरिकता नम्बर, बैंक विवरण वा विद्यार्थीको निजी सम्पर्क सार्वजनिक AI च्याटमा नराख्नुहोस्।',
    scenarioContext:
      'एउटी विद्यार्थीले भोलिको कक्षा प्रस्तुतीकरणका लागि निबन्धको रूपरेखा बनाउन सार्वजनिक AI उपकरण खोल्छिन्। उनको कापीमा विषय शीर्षक, कक्षाको नाम र घरको ठेगाना/आमाबुबाको फोन नम्बर पनि लेखिएको छ।',
    allowMultiple: true,
    requireExplanation: true,
    options: [
      {
        id: 'remove_pii',
        label: 'निजी ठेगाना, फोन नम्बर र नाम हटाएर विषय शीर्षक र कक्षा स्तर मात्र Prompt मा राख्ने',
        rationale: 'उत्कृष्ट अभ्यास — व्यक्तिगत पहिचान खुल्ने विवरण (PII) नराखी AI बाट सुरक्षित मद्दत लिन सकिन्छ।',
        isRecommended: true,
      },
      {
        id: 'verify_facts',
        label: 'AI ले दिएको रूपरेखा पढेपछि पाठ्यपुस्तकसँग मिलाएर आफ्नै शब्दमा लेख्ने',
        rationale: 'धेरै राम्रो बानी — AI बाट सहयोग लिएर मौलिकता र तथ्यको शुद्धता सुनिश्चित गरिन्छ।',
        isRecommended: true,
      },
      {
        id: 'paste_everything',
        label: 'कापीमा भएको फोन नम्बर र ठेगानासहित सबै फोटो वा पाठ सीधै पेस्ट गर्ने',
        rationale: 'यो जोखिमपूर्ण छ — निजी जानकारी सार्वजनिक AI प्रणालीमा पठाउनु गोपनीयता विपरीत हुन्छ।',
        isRecommended: false,
      },
    ],
    acceptableOptionIds: ['remove_pii', 'verify_facts'],
    modelTakeaway:
      'सार्वजनिक AI उपकरण प्रयोग गर्दा निजी जानकारी हटाउनुपर्छ (Data Minimization) र प्राप्त मस्यौदालाई आफ्नै अध्ययन र पाठ्यपुस्तकअनुसार जाँच्नुपर्छ।',
  },
];

// ---------------------------------------------------------------------------
// INTERMEDIATE LEVEL ACTIVITIES (5 Modules)
// ---------------------------------------------------------------------------
const INTERMEDIATE_ACTIVITIES: PracticeActivity[] = [
  {
    ...makeActivityBase('intermediate', 0, 0, 'prompt'),
    title: 'संरचित अनुसन्धान Prompt (Role + Context + Constraints) निर्माण',
    instructions:
      'आफ्नो काम वा अध्ययनसँग सम्बन्धित एउटा विषयमा भूमिका, सन्दर्भ, मुख्य कार्य र सीमा/ढाँचा समेटिएको संरचित Prompt लेख्नुहोस्।',
    requiredTask:
      'अभ्यासका लागि एउटा पेशागत वा अध्ययन-अनुसन्धान Prompt तयार गरी संरचना जाँच गर्नुहोस्।',
    safetyReminder:
      'कार्यालय वा व्यवसायका गोप्य वित्तीय विवरण वा ग्राहकको निजी डेटा Prompt मा नराख्नुहोस्।',
    weakPromptExample: 'अस्पष्ट Prompt: "साना व्यवसायको मार्केटिङ योजना बनाऊ।"',
    starterHint:
      'भूमिका (उदा. स्थानीय कृषि उद्यम सल्लाहकार), सन्दर्भ (नेपाली गाउँ/सहर), कार्य (३ बुँदे योजना), र ढाँचा (तालिका/बुँदा) तोक्नुहोस्।',
    structureChecklist: DEFAULT_PROMPT_CHECKLIST,
    sampleStrongPrompt:
      'तपाईँ एक साना व्यवसाय सल्लाहकार हुनुहुन्छ। स्थानीय मह उत्पादन गर्ने महिला उद्यमी समूहका लागि कम लागतमा डिजिटल प्रचार गर्ने ४ चरणको योजना नेपालीमा तालिका ढाँचामा तयार पार्नुहोस्। अपरिचित प्राविधिक शब्द प्रयोग नगर्नुहोस्।',
  },
  {
    ...makeActivityBase('intermediate', 1, 0, 'document_task'),
    title: 'छरिएका नमुना टिपोटबाट प्रतिवेदन रूपरेखा (Report Outline) निर्माण',
    instructions:
      'तल दिइएका काल्पनिक समुदाय कार्यशाला टिपोटहरू पढ्नुहोस् र तिनलाई स्पष्ट शीर्षक, मुख्य निष्कर्ष र आगामी कदमसहित व्यवस्थित प्रतिवेदन ढाँचामा सजाउनुहोस्।',
    requiredTask:
      'तलका तीनवटै खण्ड भरेर चेकलिस्ट पूरा गर्नुहोस्।',
    sourceDataTitle: 'सन्दर्भ टिपोट (काल्पनिक डिजिटल साक्षरता कार्यशाला)',
    sourceDataItems: [
      'सहभागी: ३२ जना स्थानीय साना उद्यमी र अभिभावक (२० महिला, १२ पुरुष)।',
      'मुख्य चुनौती: धेरैजसोलाई अनलाइन ठगी र फेक म्यासेज छुट्याउन गाह्रो भएको।',
      'सफल अभ्यास: नेपाली आवाजमा AI प्रयोग गरी उत्पादन विवरण लेख्ने अभ्यास सबैले मन पराएको।',
      'आगामी सुझाव: अर्को महिना १ घण्टे व्यावहारिक फलो-अप सत्र राख्ने।',
    ],
    fields: [
      {
        id: 'executive_summary',
        label: '१. प्रतिवेदनको संक्षिप्त सार (Executive Summary)',
        placeholder: 'कार्यशालाको उद्देश्य र कुल सहभागी सङ्ख्या सहित १–२ वाक्य लेख्नुहोस्...',
        minLength: 15,
      },
      {
        id: 'key_findings',
        label: '२. मुख्य अवलोकन र सिकाइ नतिजा (Key Findings)',
        placeholder: 'चुनौती र सफल अभ्यासलाई व्यवस्थित बुँदामा लेख्नुहोस्...',
        minLength: 15,
      },
      {
        id: 'next_actions',
        label: '३. आगामी कार्ययोजना (Recommendations)',
        placeholder: 'फलो-अप सत्र र सुरक्षा अभ्यासबारे सुझाव लेख्नुहोस्...',
        minLength: 10,
      },
    ],
    checklistItems: [
      'मैले सहभागी सङ्ख्या र तथ्य नमुना टिपोटबाट जस्ताको तस्तै समावेश गरेँ',
      'चुनौती (अनलाइन सुरक्षा) र सफलतालाई अलग-अलग शीर्षकमा राखेँ',
      'ठोस र व्यावहारिक आगामी कदम उल्लेख गरेँ',
    ],
    modelOutline:
      'शीर्षक: स्थानीय डिजिटल तथा AI साक्षरता कार्यशाला प्रतिवेदन | सार: ३२ सहभागीबीच सम्पन्न | मुख्य निष्कर्ष: नेपाली Prompt लेखनमा उच्च रुचि र अनलाइन ठगी पहिचानमा थप अभ्यास आवश्यक | आगामी कदम: १ घण्टे फलो-अप कार्यशाला।',
  },
  {
    ...makeActivityBase('intermediate', 2, 0, 'short_answer'),
    title: 'नमुना तालिका डेटा विश्लेषण र निर्णय व्याख्या अभ्यास',
    instructions:
      'तल दिइएको काल्पनिक मासिक तालिम डेटा पढेर मुख्य प्रवृत्ति (Trend) पहिचान गर्नुहोस् र एक महत्त्वपूर्ण जाँच गर्नुपर्ने प्रश्न लेख्नुहोस्।',
    requiredTask:
      'डेटाबाट देखिएको स्पष्ट निष्कर्ष र सुधारको सुझाव आफ्नै शब्दमा लेख्नुहोस्।',
    safetyReminder:
      'AI ले तालिका विश्लेषण गर्दा गणना वा कुल सङ्ख्यामा त्रुटि गर्न सक्छ; अन्तिम अङ्क सधैँ Spreadsheet बाट रुजु गर्नुहोस्।',
    referenceMaterial:
      'काल्पनिक साप्ताहिक अभ्यास सहभागिता: हप्ता १ — ४० सहभागी (अभ्यास पूरा: ३५), हप्ता २ — ३८ सहभागी (अभ्यास पूरा: ३०), हप्ता ३ — ३६ सहभागी (अभ्यास पूरा: २०, प्राविधिक कठिनाइ रिपोर्ट: १० जना)।',
    questionPrompt:
      'माथिको डेटामा हप्ता १ देखि ३ सम्म के परिवर्तन देखियो र आयोजकले कुन समस्या समाधानमा प्राथमिकता दिनुपर्छ?',
    rubricChecklist: [
      'अभ्यास पूरा गर्ने दर ३५ बाट २० मा घटेको उल्लेख गरियो',
      'हप्ता ३ मा प्राविधिक कठिनाइ (१० जना) मुख्य कारण हुन सक्ने पहिचान गरियो',
      'थप सहयोग वा सरल गाइड उपलब्ध गराउने सुझाव दिइयो',
    ],
    keyConcepts: ['घट', '२०', '३५', 'प्राविधिक', 'कठिनाइ', 'सहयोग', 'हप्ता ३', 'कम', 'समस्या', 'सुधार'],
    modelAnswer:
      'हप्ता १ देखि ३ सम्म कुल सहभागी सङ्ख्या लगभग स्थिर रहे पनि अभ्यास पूरा गर्नेको सङ्ख्या ३५ बाट घटेर २० मा झरेको छ र १० जनाले प्राविधिक कठिनाइ देखाएका छन्। त्यसैले हप्ता ३ को सामग्रीलाई सरल बनाउने र प्राविधिक सहयोग सत्र राख्नु आवश्यक छ।',
  },
  {
    ...makeActivityBase('intermediate', 3, 0, 'document_task'),
    title: 'Image, Audio वा Video निर्माण योजना (Creative Brief) तयारी',
    instructions:
      'आफ्नो विषय, व्यवसाय वा समुदायका लागि एउटा छोटा सचेतनामूलक अडियो/भिडियो वा चित्र तयार पार्ने योजना बनाउनुहोस्।',
    requiredTask:
      'लक्षित दर्शक, मुख्य सन्देश र प्रतिलिपि अधिकार/स्रोत जाँच बुँदा भर्नुहोस्।',
    safetyReminder:
      'अर्काको अनुहार, आवाज अनुमति बिना नक्कल नगर्नुहोस् र सार्वजनिक प्रयोगअघि प्रतिलिपि अधिकार जाँच्नुहोस्।',
    fields: [
      {
        id: 'media_goal',
        label: '१. मिडिया प्रकार र मुख्य सन्देश (Format & Message)',
        placeholder: 'उदा: समुदायका लागि अनलाइन ठगीबाट जोगिने ६० सेकेन्डको नेपाली भिडियो/पोस्टर...',
        minLength: 12,
      },
      {
        id: 'visual_audio_plan',
        label: '२. दृश्य वा आवाज योजना (Visual / Audio Prompt Idea)',
        placeholder: 'चित्रमा के देखिने वा आवाजमा कुन सरल संवाद हुने उल्लेख गर्नुहोस्...',
        minLength: 15,
      },
      {
        id: 'ethics_check',
        label: '३. नैतिक र शुद्धता जाँच (Ethics & Fact Check)',
        placeholder: 'कुन तथ्य वा स्रोत दोहोर्याएर जाँच्ने योजना छ लेख्नुहोस्...',
        minLength: 10,
      },
    ],
    checklistItems: [
      'सन्देश लक्षित दर्शकका लागि सरल र बुझिने भाषामा छ',
      'कुनै भ्रामक दाबी वा अनुमति बिनाको व्यक्तिगत तस्बिर/आवाज प्रयोग गरिएको छैन',
      'प्रकाशनअघि मानव समीक्षा समावेश गरिएको छ',
    ],
    modelOutline:
      'प्रारूप: ६० सेकेन्ड नेपाली जागरूकता भिडियो | दृश्य: सरल इन्फोग्राफिक र स्पष्ट नेपाली पाठ | आवाज: शान्त नेपाली वाचन | जाँच: प्रतिलिपि-मुक्त स्रोत र तथ्य प्रमाणिकरण।',
  },
  {
    ...makeActivityBase('intermediate', 4, 0, 'workflow'),
    title: 'दैनिक व्यावसायिक AI कार्यप्रवाह (Workflow) क्रमबद्ध अभ्यास',
    instructions:
      'कार्यालय वा व्यवसायमा AI प्रयोग गरी नियमित काम छिटो र गुणस्तरीय बनाउने चरणहरूलाई तार्किक क्रममा मिलाउनुहोस्।',
    requiredTask:
      'माथि/तल सार्ने बटन प्रयोग गरी १ देखि ५ सम्म सही क्रम मिलाई उत्तर जाँच गर्नुहोस्।',
    steps: [
      {
        id: 'define_goal',
        label: '१. कार्यको स्पष्ट लक्ष्य र लक्षित पाठक तय गर्ने',
        hint: 'सुरुमा के परिणाम चाहिने हो र कसका लागि हो भन्ने स्पष्ट हुनुपर्छ।',
      },
      {
        id: 'prepare_safe_inputs',
        label: '२. निजी वा गोप्य विवरण हटाई सन्दर्भ तथ्यहरू संकलन गर्ने',
        hint: 'AI लाई दिनुअघि डेटा गोपनीयता र सन्दर्भ बुँदा तयार पारिन्छ।',
      },
      {
        id: 'draft_with_prompt',
        label: '३. भूमिका र ढाँचासहितको संरचित Prompt बाट मस्यौदा तयार पार्ने',
        hint: 'तयार सन्दर्भका आधारमा पहिलो मस्यौदा निकालिन्छ।',
      },
      {
        id: 'human_verification',
        label: '४. तथ्य, भाषा र उपयुक्तता मानवीय रूपमा समीक्षा र सम्पादन गर्ने',
        hint: 'अन्तिम प्रयोगअघि मानवीय जाँच (Human Review) अनिवार्य हुन्छ।',
      },
      {
        id: 'deliver_and_iterate',
        label: '५. अन्तिम सामग्री प्रयोग गर्ने र उपयोगी Prompt टेम्प्लेट सुरक्षित राख्ने',
        hint: 'सफल Prompt लाई भविष्यका कार्यका लागि व्यवस्थित गरिन्छ।',
      },
    ],
    initialOrder: [
      'draft_with_prompt',
      'define_goal',
      'deliver_and_iterate',
      'prepare_safe_inputs',
      'human_verification',
    ],
  },
];

// ---------------------------------------------------------------------------
// ADVANCED LEVEL ACTIVITIES (8 Modules x 5 Topics = 40 Educator-Only Activities)
// ---------------------------------------------------------------------------
function buildAdvancedActivities(): PracticeActivity[] {
  const advancedSpecs: Array<{
    m: number;
    l: number;
    type: PracticeActivityType;
    title: string;
    instructions: string;
    requiredTask: string;
    safetyReminder?: string;
    config: Partial<PracticeActivity>;
  }> = [
    // Module 01: Critical Thinking in the AI Era
    {
      m: 0,
      l: 0,
      type: 'short_answer',
      title: 'शिक्षणमा AI को तर्क क्षमता र सीमा पहिचान',
      instructions:
        'तल दिइएको कक्षा शिक्षण परिस्थितिमा AI ले कहाँ सहयोग गर्न सक्छ र कहाँ शिक्षकको विवेक अनिवार्य हुन्छ लेख्नुहोस्।',
      requiredTask: 'AI को एउटा क्षमता र एउटा प्रमुख सीमा शैक्षिक उदाहरणसहित लेख्नुहोस्।',
      safetyReminder: 'AI ले शब्दहरूको सम्भाव्य ढाँचाबाट उत्तर बनाउँछ; यससँग वास्तविक कक्षाको अनुभव हुँदैन।',
      config: {
        referenceMaterial:
          'परिस्थिति: कक्षा ९ को सामाजिक अध्ययन शिक्षकले नेपालको स्थानीय भूगोलबारे अभ्यास प्रश्न र पाठ सारांश बनाउन AI प्रयोग गर्न चाहनुहुन्छ।',
        questionPrompt:
          'यस पाठमा AI ले के काम सजिलो बनाउँछ, र शिक्षकले कुन सीमाप्रति सचेत रहनुपर्छ?',
        rubricChecklist: [
          'सारांश वा प्रश्नको मस्यौदा बनाउन मद्दत गर्छ भन्ने उल्लेख गरियो',
          'स्थानीय तथ्य, पाठ्यक्रम वा कक्षाको स्तर नमिल्न सक्ने सीमा लेखियो',
        ],
        keyConcepts: ['मस्यौदा', 'सारांश', 'तथ्य', 'पाठ्यक्रम', 'गलत', 'सीमा', 'जाँच', 'कक्षा', 'शिक्षक'],
        modelAnswer:
          'AI ले पाठ सारांश र प्रश्नको प्रारूप छिटो तयार पार्न सक्छ, तर स्थानीय भूगोल वा नेपालको अद्यावधिक पाठ्यक्रमसँग नमिल्ने अनुमानित तथ्य (Hallucination) दिन सक्ने भएकाले शिक्षकले अनिवार्य रुजु गर्नुपर्छ।',
      },
    },
    {
      m: 0,
      l: 1,
      type: 'scenario',
      title: 'AI बाट प्राप्त शिक्षण सामग्रीको विश्वसनीयता मूल्याङ्कन',
      instructions:
        'AI ले तयार पारेको कक्षा ७ विज्ञानको अनुच्छेदमा विश्वसनीयता जाँच्ने उत्तम शिक्षक रणनीति छान्नुहोस्।',
      requiredTask: 'उपयुक्त मूल्याङ्कन कदम(हरू) छनोट गर्नुहोस्।',
      config: {
        scenarioContext:
          'AI बाट "नेपालका नवीकरणीय ऊर्जा स्रोतहरू" विषयमा प्राप्त नोटमा आकर्षक भाषा छ, तर त्यसमा कुनै स्रोत उद्धरण छैन र केही तथ्याङ्क वर्ष पुरानो देखिन्छ।',
        allowMultiple: true,
        requireExplanation: true,
        options: [
          {
            id: 'check_curriculum',
            label: 'पाठ्यपुस्तक र आधिकारिक शैक्षिक/सरकारी स्रोतसँग तथ्याङ्क मिलाएर हेर्ने',
            rationale: 'सही दृष्टिकोण — आधिकारिक पाठ्यक्रम र पाठ्यपुस्तक नै कक्षाका लागि प्राथमिक आधार हुन्।',
            isRecommended: true,
          },
          {
            id: 'ask_sources',
            label: 'स्रोत स्पष्ट नभएका दाबीहरू कक्षा नोटबाट हटाउने वा अद्यावधिक गर्ने',
            rationale: 'जिम्मेवार शिक्षण — अपुष्ट तथ्याङ्क विद्यार्थीमाझ नपुर्याउनु उपयुक्त हुन्छ।',
            isRecommended: true,
          },
          {
            id: 'print_as_is',
            label: 'भाषा राम्रो भएकाले जाँच नगरी सीधै विद्यार्थीलाई बाँड्ने',
            rationale: 'जोखिमपूर्ण — राम्रो भाषाले तथ्यको शुद्धता सुनिश्चित गर्दैन।',
            isRecommended: false,
          },
        ],
        acceptableOptionIds: ['check_curriculum', 'ask_sources'],
        modelTakeaway:
          'शिक्षण सामग्री जति नै आकर्षक लेखिएको भए पनि पाठ्यक्रम र आधिकारिक सन्दर्भसँग तुलना नगरी कक्षामा प्रयोग गर्नुहुँदैन।',
      },
    },
    {
      m: 0,
      l: 2,
      type: 'short_answer',
      title: 'शैक्षिक सामग्रीमा तथ्य जाँच र पूर्वाग्रह (Bias) पहिचान',
      instructions:
        'तल दिइएको काल्पनिक AI-उत्पादित कक्षा अभ्यासमा देखिएको एकतर्फी दृष्टिकोण वा तथ्यगत कमजोरी औँल्याउनुहोस्।',
      requiredTask: 'पूर्वाग्रह वा असन्तुलन कसरी सच्याउन सकिन्छ सुझाव लेख्नुहोस्।',
      config: {
        referenceMaterial:
          'नमुना AI अनुच्छेद: "आधुनिक सहरका विद्यालयमा मात्र प्रविधि र वैज्ञानिक सीपको विकास सम्भव छ; ग्रामीण विद्यालयका विद्यार्थीले डिजिटल अभ्यास गर्न सक्दैनन्।"',
        questionPrompt:
          'यो वाक्यमा कस्तो पूर्वाग्रह (Bias) देखिन्छ र शिक्षकले यसलाई कसरी समावेशी र यथार्थपरक बनाउन सक्नुहुन्छ?',
        rubricChecklist: [
          'ग्रामीण र शहरी विद्यार्थीबीच गलत सामान्यीकरण/पूर्वाग्रह रहेको पहिचान गरियो',
          'समावेशी र वास्तविक उदाहरण (Offline/कम स्रोतमा पनि सिकाइ) सुझाव दिइयो',
        ],
        keyConcepts: ['पूर्वाग्रह', 'bias', 'असमान', 'ग्रामीण', 'समावेशी', 'गलत', 'सच्याउ', 'सक्छन्', 'सबै'],
        modelAnswer:
          'यो कथनले ग्रामीण विद्यालयको क्षमताप्रति अनुचित पूर्वाग्रह राख्छ। शिक्षकले स्थानीय स्रोत, Offline गतिविधि र विविध समुदायका सफल उदाहरण समेटेर पाठलाई सन्तुलित र समावेशी बनाउनुपर्छ।',
      },
    },
    {
      m: 0,
      l: 3,
      type: 'scenario',
      title: 'विद्यालयमा जिम्मेवार र नैतिक AI प्रयोग निर्णय',
      instructions:
        'विद्यार्थीको गृहकार्य र शिक्षक तयारीमा नैतिक तथा गोपनीयता-मैत्री विकल्प छनोट गर्नुहोस्।',
      requiredTask: 'नैतिक रूपमा उपयुक्त अभ्यास(हरू) छान्नुहोस्।',
      safetyReminder: 'विद्यार्थीका व्यक्तिगत परीक्षा प्राप्ताङ्क, स्वास्थ्य वा पारिवारिक विवरण सार्वजनिक AI मा नहाल्नुहोस्।',
      config: {
        scenarioContext:
          'तपाईँको विद्यालयमा कक्षा १० का विद्यार्थीहरूले परियोजना कार्यमा AI प्रयोग गर्न थालेका छन् र शिक्षकहरू पनि मूल्याङ्कनमा सहयोग खोज्दै हुनुहुन्छ।',
        allowMultiple: true,
        options: [
          {
            id: 'transparent_citation',
            label: 'विद्यार्थीले विचार मन्थनका लागि AI प्रयोग गरेमा कहाँ कसरी मद्दत लियो भनी खुलाउन लगाउने',
            rationale: 'उत्कृष्ट शैक्षिक निष्ठा — पारदर्शिताले जिम्मेवार प्रयोग र मौलिक सोच सिकाउँछ।',
            isRecommended: true,
          },
          {
            id: 'anonymize_student_data',
            label: 'शिक्षकले नमुना उत्तर सुधार गर्दा विद्यार्थीको नाम र निजी पहिचान हटाएर मात्र प्रयोग गर्ने',
            rationale: 'गोपनीयता संरक्षणका लागि आवश्यक कदम।',
            isRecommended: true,
          },
          {
            id: 'upload_roster',
            label: 'पूरा कक्षाको नाम, ठेगाना र अङ्क तालिका सीधै सार्वजनिक च्याटमा अपलोड गर्ने',
            rationale: 'विद्यार्थी डेटा गोपनीयता विपरीत कार्य हो।',
            isRecommended: false,
          },
        ],
        acceptableOptionIds: ['transparent_citation', 'anonymize_student_data'],
        modelTakeaway:
          'पारदर्शिता (Disclosure) र विद्यार्थी गोपनीयता संरक्षण शैक्षिक AI प्रयोगका आधारस्तम्भ हुन्।',
      },
    },
    {
      m: 0,
      l: 4,
      type: 'reflection',
      title: 'मानवीय विवेक र AI-सहयोगी शिक्षण निर्णय चिन्तन',
      instructions:
        'शिक्षणमा कुन निर्णय मानवीय संवेदनशीलता र विवेकमा आधारित रहनुपर्छ भनी निजी रूपमा लेख्नुहोस्।',
      requiredTask: 'आफ्नो कक्षा सन्दर्भअनुसार सिकाइ र प्रयोग योजना लेख्नुहोस्।',
      config: {
        learnedPrompt: 'AI उपयोग गर्दा शिक्षकको मानवीय विवेक किन अपरिहार्य रहन्छ? मैले सिकेको मुख्य कुरा:',
        applyPrompt: 'आगामी हप्ता मेरो कक्षा वा शिक्षण तयारीमा AI र मानवीय जाँचबीच कसरी सन्तुलन मिलाउनेछु?',
        privacyNote: 'यो चिन्तन तपाईँको खातामा मात्र निजी रहन्छ।',
        reflectionHints: [
          'विद्यार्थीको मनोभावना र सिकाइ आवश्यकता बुझ्ने कार्य शिक्षककै भूमिका हो।',
          'AI ले मस्यौदा दिन्छ, अन्तिम निर्णय शिक्षकको हुन्छ।',
        ],
      },
    },

    // Module 02: NotebookLM for Teachers
    {
      m: 1,
      l: 0,
      type: 'workflow',
      title: 'शिक्षकका लागि Google NotebookLM कार्यप्रणाली क्रम',
      instructions:
        'पाठ्यक्रम र सन्दर्भ सामग्रीमा आधारित उत्तर पाउन NotebookLM प्रयोग गर्ने चरणहरू सही क्रममा मिलाउनुहोस्।',
      requiredTask: '१ देखि ५ सम्म चरणहरू क्रमबद्ध गरी जाँच गर्नुहोस्।',
      config: {
        steps: [
          { id: 'gather_pdfs', label: '१. आधिकारिक पाठ्यक्रम, पाठ र विश्वसनीय लेख PDF संकलन गर्ने', hint: 'पहिले गुणस्तरीय स्रोत छान्नुपर्छ।' },
          { id: 'create_notebook', label: '२. विषय र एकाइअनुसार छुट्टै Notebook सिर्जना गरी स्रोत अपलोड गर्ने', hint: 'विषयगत Notebook बनाउँदा विषय मिसिँदैन।' },
          { id: 'ask_grounded', label: '३. अपलोड गरिएका स्रोतमा आधारित प्रश्न र सारांश सोध्ने', hint: 'स्रोत-केन्द्रित प्रश्नले अनावश्यक अनुमान घटाउँछ।' },
          { id: 'inspect_citations', label: '४. उत्तरसँगै देखाइएको स्रोत उद्धरण (Citation) क्लिक गरी पृष्ठ जाँच्ने', hint: 'उद्धरण प्रमाणिकरण मुख्य फाइदा हो।' },
          { id: 'adapt_for_class', label: '५. कक्षाको स्तरअनुसार शिक्षकले सम्पादन गरी अध्ययन सामग्री तयार पार्ने', hint: 'अन्तिम रूप शिक्षकले कक्षाअनुसार परिमार्जन गर्नुपर्छ।' },
        ],
        initialOrder: ['ask_grounded', 'gather_pdfs', 'adapt_for_class', 'create_notebook', 'inspect_citations'],
      },
    },
    {
      m: 1,
      l: 1,
      type: 'document_task',
      title: 'शिक्षण स्रोत र सन्दर्भ सामग्री वर्गीकरण योजना',
      instructions:
        'आफूले पढाउने कुनै एक विषयका लागि NotebookLM मा स्रोत कसरी व्यवस्थित गर्ने योजना तयार पार्नुहोस्।',
      requiredTask: 'स्रोत सूची, सफाइ जाँच र कक्षा प्रयोजन भर्नुहोस्।',
      safetyReminder: 'विद्यार्थीका व्यक्तिगत कागजात होइन, पाठ्यपुस्तक वा खुला शैक्षिक सामग्री मात्र स्रोतमा राख्नुहोस्।',
      config: {
        fields: [
          { id: 'subject_unit', label: '१. विषय, कक्षा र एकाइ नाम', placeholder: 'उदा: कक्षा ८ विज्ञान — एकाइ ४: अम्ल, क्षार र लवण', minLength: 8 },
          { id: 'source_list', label: '२. अपलोड गर्ने ३ स्रोत सामग्री', placeholder: 'उदा: पाठ्यक्रम PDF, पाठ्यपुस्तक अध्याय, शिक्षक निर्देशिका...', minLength: 12 },
          { id: 'cleanup_check', label: '३. स्रोत शुद्धता तथा प्रतिलिपि जाँच', placeholder: 'स्रोत आधिकारिक र स्पष्ट छ कि छैन कसरी जाँच्ने?', minLength: 10 },
        ],
        checklistItems: [
          'स्रोतहरू एउटै विषय/एकाइमा केन्द्रित छन्',
          'गोप्य विद्यार्थी विवरण वा अपुष्ट ब्लग समावेश छैनन्',
        ],
        modelOutline: 'विषय: कक्षा ८ विज्ञान | स्रोत: CDC पाठ्यपुस्तक एकाइ, शिक्षक निर्देशिका, प्रयोगशाला सुरक्षा गाइड | व्यवस्थापन: एक एकाइ = एक Notebook।',
      },
    },
    {
      m: 1,
      l: 2,
      type: 'prompt',
      title: 'NotebookLM मा Learning Guide Prompt लेखन अभ्यास',
      instructions:
        'अपलोड गरिएका शिक्षण स्रोतबाट मात्र विद्यार्थीका लागि सरल Learning Guide बनाउन उपयुक्त Prompt लेख्नुहोस्।',
      requiredTask: 'स्रोत-सीमित (Source-grounded) र कक्षा स्तरअनुसारको Prompt तयार पार्नुहोस्।',
      config: {
        weakPromptExample: 'अस्पष्ट Prompt: "यसको गाइड बनाऊ।"',
        starterHint: 'उदाहरण: "अपलोड गरिएका स्रोतमा मात्र आधारित भई कक्षा ८ का विद्यार्थीका लागि..."',
        structureChecklist: DEFAULT_PROMPT_CHECKLIST,
        sampleStrongPrompt:
          'म कक्षा ८ को विज्ञान शिक्षक हुँ। अपलोड गरिएका पाठ्यक्रम स्रोतमा मात्र आधारित भई विद्यार्थीका लागि मुख्य अवधारणा, ५ कठिन शब्दको अर्थ र ३ अभ्यास प्रश्नसहितको सिकाइ मार्गदर्शिका (Learning Guide) सरल नेपालीमा तयार पार्नुहोस्।',
      },
    },
    {
      m: 1,
      l: 3,
      type: 'document_task',
      title: 'विद्यार्थी अध्ययन नोट्स र सारांश ढाँचा तयारी',
      instructions:
        'NotebookLM बाट निकालिएको पाठ सारांशलाई विद्यार्थीको कक्षा नोटका रूपमा कसरी व्यवस्थित गर्ने ढाँचा बनाउनुहोस्।',
      requiredTask: 'मुख्य बुँदा, शब्दावली र अभ्यास प्रश्न खण्ड भर्नुहोस्।',
      config: {
        fields: [
          { id: 'core_concepts', label: '१. पाठका मुख्य ३ सिकाइ बुँदा (Core Summary)', placeholder: 'विद्यार्थीले कण्ठ होइन बुझ्नुपर्ने ३ मूल अवधारणा...', minLength: 15 },
          { id: 'key_terms', label: '२. सरल शब्दार्थ / शब्दावली (Glossary)', placeholder: 'कठिन अङ्ग्रेजी/नेपाली शब्द र तिनको सरल अर्थ...', minLength: 10 },
          { id: 'recap_questions', label: '३. गृह-अभ्यासका २ प्रश्न', placeholder: 'पाठ बुझे/नबुझेको जाँच्ने २ छोटा प्रश्न...', minLength: 10 },
        ],
        checklistItems: [
          'भाषा कक्षाको उमेर र स्तर सुहाउँदो छ',
          'सारांश पाठ्यपुस्तकका मुख्य उद्देश्यसँग मिल्छ',
        ],
        modelOutline: 'खण्ड १: एक वाक्यमा पाठको सार | खण्ड २: ५ मुख्य शब्दार्थ | खण्ड ३: दैनिक जीवनको उदाहरण | खण्ड ४: २ स्व-जाँच प्रश्न।',
      },
    },
    {
      m: 1,
      l: 4,
      type: 'scenario',
      title: 'Source-Grounded उत्तर र उद्धरण प्रमाणिकरण अभ्यास',
      instructions:
        'NotebookLM ले स्रोतमा नभएको प्रश्नमा उत्तर नदिएमा वा अनौठो उद्धरण देखाएमा शिक्षकले के गर्नुपर्छ?',
      requiredTask: 'स्रोत-आधारित शिक्षणका लागि सही कदम छान्नुहोस्।',
      config: {
        scenarioContext:
          'तपाईँले कक्षा ६ को इतिहास पाठ अपलोड गरी एउटा बाहिरी मितिका बारेमा सोध्दा प्रणालीले "यो जानकारी अपलोड गरिएका स्रोतमा फेला परेन" भनी जवाफ दियो।',
        allowMultiple: true,
        options: [
          {
            id: 'add_verified_source',
            label: 'आधिकारिक सन्दर्भ सामग्री थपेर सोही स्रोतभित्रबाट उत्तर जाँच गर्ने',
            rationale: 'सही हो — अभाव भएको विश्वसनीय स्रोत थप्नु नै Source-grounded प्रणालीको सही उपयोग हो।',
            isRecommended: true,
          },
          {
            id: 'value_honest_refusal',
            label: 'अनुमानित गलत उत्तर नदिनु प्रणालीको सकारात्मक सुरक्षा गुण हो भनी बुझ्ने',
            rationale: 'बिल्कुल सही — "थाहा छैन/स्रोतमा छैन" भन्नु Hallucination बाट बचाउने संकेत हो।',
            isRecommended: true,
          },
          {
            id: 'invent_answer',
            label: 'उत्तर नभए पनि अनुमान लगाएर विद्यार्थीलाई लेखिदिने',
            rationale: 'अपुष्ट अनुमान शिक्षणमा उपयुक्त हुँदैन।',
            isRecommended: false,
          },
        ],
        acceptableOptionIds: ['add_verified_source', 'value_honest_refusal'],
        modelTakeaway:
          'स्रोतमा नभएको कुरा अनुमान नगर्नु नै Source-grounded AI को सबैभन्दा सुरक्षित पक्ष हो; आवश्यक परे प्रमाणित स्रोत थप्नुपर्छ।',
      },
    },

    // Module 03: RAG and Educational Knowledge Systems
    {
      m: 2,
      l: 0,
      type: 'short_answer',
      title: 'शिक्षकका लागि RAG को सरल अवधारणा व्याख्या',
      instructions:
        'सहकर्मी शिक्षकलाई RAG (Retrieval-Augmented Generation) भनेको के हो र यो किन सामान्य च्याटबटभन्दा विद्यालयका लागि सुरक्षित छ भनी बुझाउनुहोस्।',
      requiredTask: '२–४ वाक्यमा सरल उदाहरणसहित व्याख्या लेख्नुहोस्।',
      config: {
        questionPrompt:
          'Retrieval-Augmented Generation (RAG) ले स्कूलको पाठ्यपुस्तक वा नियम पुस्तिकाबाट उत्तर दिँदा कसरी शुद्धता बढाउँछ?',
        rubricChecklist: [
          'पहिले आफ्नै स्रोत/दस्तावेज खोज्ने (Retrieval) प्रक्रिया उल्लेख गरियो',
          'त्यही खोजिएको प्रमाणका आधारमा उत्तर तयार पार्ने (Generation) कुरा खुलाइयो',
        ],
        keyConcepts: ['स्रोत', 'खोज', 'retrieval', 'पुस्तक', 'पाठ्यपुस्तक', 'कागजात', 'आधार', 'शुद्ध', 'अनुमान'],
        modelAnswer:
          'RAG ले पहिले विद्यालयले राखेको आधिकारिक पाठ्यपुस्तक वा दस्तावेजबाट सान्दर्भिक भाग खोज्छ (Retrieve) र त्यसैको आधारमा मात्र उत्तर तयार पार्छ (Generate)। यसले अनुमान कम गरी पाठ्यक्रमअनुसार सही उत्तर दिन मद्दत गर्छ।',
      },
    },
    {
      m: 2,
      l: 1,
      type: 'workflow',
      title: 'Knowledge Base र Retrieval प्रणाली कार्यचरण क्रम',
      instructions:
        'शैक्षिक Knowledge Base र Retrieval प्रणालीले विद्यार्थी वा शिक्षकको प्रश्नको उत्तर दिँदा अपनाउने क्रम मिलाउनुहोस्।',
      requiredTask: '१ देखि ४ सम्म सही क्रम मिलाउनुहोस्।',
      config: {
        steps: [
          { id: 'index_docs', label: '१. शैक्षिक दस्तावेजहरूलाई साना सन्दर्भ खण्ड (Chunks) मा व्यवस्थित गरी संग्रह गर्ने', hint: 'पहिले दस्तावेजहरू खोज्न मिल्ने गरी तयार राखिन्छ।' },
          { id: 'retrieve_match', label: '२. शिक्षक वा विद्यार्थीको प्रश्नसँग मिल्ने सान्दर्भिक खण्डहरू खोजेर तान्ने (Retrieve)', hint: 'प्रश्न आएपछि मिल्दो खण्ड निकालिन्छ।' },
          { id: 'generate_with_context', label: '३. तानिएका सन्दर्भ खण्ड र उद्धरण जोडेर AI बाट सरल उत्तर तयार पार्ने', hint: 'खोजिएको प्रमाणसँगै उत्तर बनाइन्छ।' },
          { id: 'teacher_verify', label: '४. उद्धरण लिंक जाँचेर कक्षामा प्रयोग गर्न स्वीकृत गर्ने', hint: 'अन्तिम शैक्षिक जाँच शिक्षकबाट हुन्छ।' },
        ],
        initialOrder: ['retrieve_match', 'index_docs', 'teacher_verify', 'generate_with_context'],
      },
    },
    {
      m: 2,
      l: 2,
      type: 'document_task',
      title: 'पाठ्यपुस्तक र विद्यालय कागजात Knowledge Index योजना',
      instructions:
        'शैक्षिक Knowledge Assistant का लागि कुन-कुन विद्यालय दस्तावेज राख्ने र प्रत्येकमा कस्तो Metadata राख्ने योजना बनाउनुहोस्।',
      requiredTask: 'दस्तावेज प्रकार, वर्गीकरण र अद्यावधिक योजना भर्नुहोस्।',
      config: {
        fields: [
          { id: 'doc_types', label: '१. समावेश गरिने शैक्षिक दस्तावेजहरू', placeholder: 'उदा: कक्षा ७–८ पाठ्यपुस्तक, विज्ञान प्रयोगशाला निर्देशिका, विद्यालय शैक्षिक पात्रो...', minLength: 12 },
          { id: 'metadata_tags', label: '२. खोज सजिलो बनाउने विवरण (Metadata)', placeholder: 'उदा: कक्षा, विषय, एकाइ नम्बर, प्रकाशन वर्ष...', minLength: 10 },
          { id: 'exclusion_rule', label: '३. नराखिने संवेदनशील सामग्रीको सीमा', placeholder: 'उदा: विद्यार्थीको निजी नम्बर, ग्रेडसिट वा गोप्य प्रशासनिक कागजात नराख्ने...', minLength: 10 },
        ],
        checklistItems: [
          'प्रत्येक दस्तावेजमा कक्षा र विषय स्पष्ट छ',
          'व्यक्तिगत वा संवेदनशील विद्यार्थी डेटा बाहिर राखिएको छ',
        ],
        modelOutline: 'संग्रह: CDC पाठ्यपुस्तक + शैक्षिक पात्रो | Metadata: कक्षा, विषय, एकाइ, वर्ष | नियम: व्यक्तिगत छात्र डेटा शून्य।',
      },
    },
    {
      m: 2,
      l: 3,
      type: 'prompt',
      title: 'शैक्षिक Knowledge Assistant प्रोटोटाइप Prompt डिजाइन',
      instructions:
        'कुनै शिक्षकले बनाउने शैक्षिक Knowledge Assistant का लागि System Instruction (Prompt) लेख्नुहोस्, जसमा स्रोत बाहिरका अनुमानित उत्तर रोक्ने नियम होस्।',
      requiredTask: 'शिक्षण भूमिका, स्रोत सीमा र उत्तर ढाँचासहितको Prompt तयार पार्नुहोस्।',
      config: {
        weakPromptExample: 'कमजोर निर्देशन: "विद्यार्थीका सबै प्रश्नको उत्तर देऊ।"',
        starterHint: 'उदाहरण: "दिइएको पाठ्यपुस्तक सन्दर्भबाट मात्र उत्तर दिनुहोस्; सन्दर्भ नभए स्पष्ट भन्नुहोस्..."',
        structureChecklist: DEFAULT_PROMPT_CHECKLIST,
        sampleStrongPrompt:
          'तपाईँ कक्षा ९ विज्ञानको शैक्षिक सहायक हुनुहुन्छ। दिइएको पाठ्यपुस्तक सन्दर्भ खण्डबाट मात्र सरल नेपालीमा ३ बुँदाभित्र उत्तर दिनुहोस् र एकाइ/पृष्ठ उल्लेख गर्नुहोस्। यदि सन्दर्भमा उत्तर छैन भने अनुमान नगरी "यो जानकारी उपलब्ध सन्दर्भमा छैन" भन्नुहोस्।',
      },
    },
    {
      m: 2,
      l: 4,
      type: 'scenario',
      title: 'उद्धरणसहित उत्तर र Verification निर्णय अभ्यास',
      instructions:
        'Knowledge Assistant ले दिएको उत्तरमा उद्धरण (Citation) र मुख्य पाठ फरक देखिएमा शिक्षकले के गर्नुपर्छ?',
      requiredTask: 'उचित प्रमाणिकरण कदम छान्नुहोस्।',
      config: {
        scenarioContext:
          'तपाईँको शैक्षिक सहायकले "प्रकाश संश्लेषण" को समीकरण लेख्दै गर्दा उद्धरणमा एकाइ ३ देखायो तर सूत्रमा एउटा अङ्क छुटाएको पाइयो।',
        allowMultiple: false,
        options: [
          {
            id: 'open_source_fix',
            label: 'उद्धरण गरिएको एकाइ ३ को मूल पाठ्यपुस्तक पृष्ठ खोलेर सूत्र सच्याई विद्यार्थीलाई दिने',
            rationale: 'बिल्कुल सही — उद्धरणले मूल पृष्ठमा छिटो पुग्न मद्दत गर्छ र शिक्षकले त्रुटि सच्याउँछन्।',
            isRecommended: true,
          },
          {
            id: 'trust_citation_blindly',
            label: 'उद्धरण देखिएको छ भन्दै मूल पृष्ठ नहेरी प्रयोग गर्ने',
            rationale: 'उद्धरण हुँदैमा सारांश वा सूत्रमा त्रुटि नहुने ग्यारेन्टी हुँदैन।',
            isRecommended: false,
          },
        ],
        acceptableOptionIds: ['open_source_fix'],
        modelTakeaway:
          'Citation हुनुको वास्तविक उद्देश्य उत्तर छिटो प्रमाणित (Verify) गर्नु हो, आँखा चिम्लेर विश्वास गर्नु होइन।',
      },
    },

    // Module 04: AI-Powered Lesson Planning
    {
      m: 3,
      l: 0,
      type: 'workflow',
      title: 'आधुनिक पाठ योजना (Lesson Plan) संरचना क्रम',
      instructions:
        'प्रभावकारी कक्षा पाठ योजनाका मुख्य भागहरूलाई शिक्षण क्रमअनुसार मिलाउनुहोस्।',
      requiredTask: 'पाठ योजनाका ५ चरण क्रमबद्ध गर्नुहोस्।',
      config: {
        steps: [
          { id: 'objectives', label: '१. स्पष्ट सिकाइ उद्देश्य (Learning Objectives) तय गर्ने', hint: 'कक्षाको अन्त्यमा विद्यार्थीले के सिक्छन् भन्ने पहिले तय हुन्छ।' },
          { id: 'warmup', label: '२. पूर्वज्ञान जाँच र कक्षाको सुरुवाती चासो जगाउने गतिविधि (Warm-up)', hint: 'नयाँ पाठलाई विद्यार्थीको पूर्वज्ञानसँग जोडिन्छ।' },
          { id: 'core_activity', label: '३. मुख्य अवधारणा व्याख्या र सहभागी कक्षा गतिविधि', hint: 'विषयवस्तुको मुख्य शिक्षण र अभ्यास यहीँ हुन्छ।' },
          { id: 'assessment', label: '४. छोटो निर्माणात्मक मूल्याङ्कन (Formative Check / Quiz)', hint: 'विद्यार्थीले कति बुझे भनी जाँचिन्छ।' },
          { id: 'reflection_hw', label: '५. पाठ सारांश, गृहकार्य र शिक्षक पुनरावलोकन', hint: 'कक्षा समापन र आगामी तयारी हुन्छ।' },
        ],
        initialOrder: ['core_activity', 'objectives', 'assessment', 'warmup', 'reflection_hw'],
      },
    },
    {
      m: 3,
      l: 1,
      type: 'prompt',
      title: '४५-मिनेटे पाठ योजना निर्माण Prompt लेखन',
      instructions:
        'कुनै एक विषय र कक्षाका लागि ४५ मिनेटको समय विभाजनसहित पाठ योजना बनाउने स्पष्ट Prompt लेख्नुहोस्।',
      requiredTask: 'कक्षा, विषय, समय र कक्षा गतिविधि समेटिने Prompt तयार पार्नुहोस्।',
      config: {
        weakPromptExample: 'कमजोर Prompt: "गणितको पाठ योजना देऊ।"',
        starterHint: 'उदाहरण: कक्षा, विषय/शीर्षक, ४५ मिनेट समय र स्थानीय सामग्री प्रयोग हुने गतिविधि उल्लेख गर्नुहोस्।',
        structureChecklist: DEFAULT_PROMPT_CHECKLIST,
        sampleStrongPrompt:
          'म कक्षा ६ को गणित शिक्षक हुँ। "भिन्न (Fractions)" विषयमा ४५ मिनेटको पाठ योजना तालिका ढाँचामा तयार पार्नुहोस्। यसमा सिकाइ उद्देश्य, ५ मिनेटको पूर्वज्ञान गतिविधि, स्थानीय कागज/चोक प्रयोग हुने समूह कार्य र अन्त्यमा ३ मूल्याङ्कन प्रश्न समावेश गर्नुहोस्।',
      },
    },
    {
      m: 3,
      l: 2,
      type: 'document_task',
      title: 'उद्देश्य, गतिविधि र मूल्याङ्कन तालमेल (Alignment) कार्यपत्र',
      instructions:
        'आफूले पढाउने कुनै पाठका लागि सिकाइ उद्देश्य, कक्षा गतिविधि र मूल्याङ्कन एउटै लक्ष्यमा कसरी जोड्ने तालिका भर्नुहोस्।',
      requiredTask: 'तीनै खण्ड आपसमा मेल खाने गरी भर्नुहोस्।',
      config: {
        fields: [
          { id: 'lesson_objective', label: '१. सिकाइ उद्देश्य (विद्यार्थीले के गर्न सक्नेछन्?)', placeholder: 'उदा: कक्षाको अन्त्यमा विद्यार्थीले शुद्ध र अशुद्ध वाक्य छुट्याउन सक्नेछन्...', minLength: 12 },
          { id: 'aligned_activity', label: '२. मिल्दो कक्षा गतिविधि (Practice Activity)', placeholder: 'उदा: जोडीमा ५ वटा नमुना वाक्य जाँचेर सच्याउने खेल...', minLength: 12 },
          { id: 'aligned_assessment', label: '३. मिल्दो मूल्याङ्कन (Exit Check)', placeholder: 'उदा: ३ वटा वाक्य शुद्ध पार्ने २-मिनेटे अभ्यास...', minLength: 10 },
        ],
        checklistItems: [
          'मूल्याङ्कनले ठीक त्यही सीप जाँच्छ जुन सिकाइ उद्देश्यमा लेखिएको छ',
          'कक्षा गतिविधिले मूल्याङ्कनका लागि विद्यार्थीलाई तयार पार्छ',
        ],
        modelOutline: 'उद्देश्य: प्रतिशत निकाल्न सक्ने -> गतिविधि: नमुना पसल छुट हिसाब -> मूल्याङ्कन: २ छुट समस्या समाधान।',
      },
    },
    {
      m: 3,
      l: 3,
      type: 'scenario',
      title: 'विविध सिकाइ स्तर (Differentiation) कक्षा गतिविधि छनोट',
      instructions:
        'कक्षामा छिटो बुझ्ने र थप सहयोग चाहिने दुवै प्रकारका विद्यार्थी हुँदा AI बाट कस्तो गतिविधि तयार पार्नु उपयुक्त हुन्छ?',
      requiredTask: 'समावेशी शिक्षण दृष्टिकोण छान्नुहोस्।',
      config: {
        scenarioContext:
          'कक्षा ७ को अङ्ग्रेजी लेखन कक्षामा केही विद्यार्थी अझै वाक्य संरचनामा अभ्यास गर्दैछन् भने केही अनुच्छेद लेख्न तयार छन्।',
        allowMultiple: true,
        options: [
          {
            id: 'tiered_tasks',
            label: 'मूल उद्देश्य एउटै राखेर आधारभूत, मध्यम र विस्तारित गरी ३ तहका अभ्यास सेट तयार पार्ने',
            rationale: 'उत्कृष्ट विविधीकरण (Differentiation) — हरेक विद्यार्थीले आफ्नो स्तरबाट प्रगति गर्न पाउँछन्।',
            isRecommended: true,
          },
          {
            id: 'visual_scaffolds',
            label: 'थप सहयोग चाहिने विद्यार्थीका लागि वाक्य सुरुवात संकेत (Sentence Starters) थप्ने',
            rationale: 'प्रभावकारी सिकाइ सहयोग (Scaffolding) हो।',
            isRecommended: true,
          },
          {
            id: 'single_hard_task',
            label: 'सबैलाई एउटै कठिन निबन्ध लेख्न लगाएर कमजोर विद्यार्थीलाई अलग राख्ने',
            rationale: 'यसले सिकाइ खाडल बढाउँछ र समावेशी शिक्षणसँग मेल खाँदैन।',
            isRecommended: false,
          },
        ],
        acceptableOptionIds: ['tiered_tasks', 'visual_scaffolds'],
        modelTakeaway:
          'AI को सहायताले शिक्षकले कम समयमै एउटै पाठका लागि तहगत र सहयोगी (Scaffolded) अभ्यास सामग्री तयार पार्न सक्नुहुन्छ।',
      },
    },
    {
      m: 3,
      l: 4,
      type: 'short_answer',
      title: 'AI पाठ योजना समीक्षा र सुधार अभ्यास',
      instructions:
        'तल दिइएको AI-निर्मित पाठ योजनाको अंशमा व्यावहारिक कक्षा समस्या पत्ता लगाउनुहोस् र कसरी सुधार गर्ने लेख्नुहोस्।',
      requiredTask: 'कम्तीमा २ सुधार बुँदा लेख्नुहोस्।',
      config: {
        referenceMaterial:
          'AI नमुना पाठ योजना: "४० मिनेटको कक्षामा शिक्षकले २५ मिनेट लगातार लेक्चर दिने, प्रत्येक विद्यार्थीलाई छुट्टाछुट्टै ल्यापटपमा ३D सिमुलेशन चलाउन लगाउने, र बाँकी समयमा ५० प्रश्नको लिखित परीक्षा लिने।"',
        questionPrompt:
          'नेपाली विद्यालयको सामान्य कक्षा परिवेश र समयलाई ध्यानमा राख्दा यो पाठ योजनामा के-के सुधार आवश्यक छ?',
        rubricChecklist: [
          '४० मिनेटमा ५० प्रश्न र २५ मिनेट लेक्चर समयका हिसाबले अव्यावहारिक भएको औँल्याइयो',
          'प्रत्येक विद्यार्थीसँग ल्यापटप नहुन सक्ने वास्तविक पूर्वाधार विचार गरियो',
        ],
        keyConcepts: ['समय', '४०', '५०', 'धेरै', 'ल्यापटप', 'समूह', 'छोटो', 'व्यावहारिक', 'सुधार', 'लेक्चर'],
        modelAnswer:
          '४० मिनेटभित्र २५ मिनेट लेक्चर र ५० प्रश्नको परीक्षा सम्भव छैन, र सबै विद्यार्थीसँग व्यक्तिगत ल्यापटप नहुन सक्छ। लेक्चर १०–१२ मिनेटमा छोट्याई समूह गतिविधि र ३–५ प्रश्नको छोटो मूल्याङ्कन राख्नु व्यावहारिक हुन्छ।',
      },
    },

    // Module 05: AI for Slides and Presentations
    {
      m: 4,
      l: 0,
      type: 'document_task',
      title: 'शैक्षिक प्रस्तुतीकरण (Presentation) रूपरेखा निर्माण',
      instructions:
        'कक्षा शिक्षणका लागि ६–८ स्लाइडको स्पष्ट र व्यवस्थित Presentation Outline तयार पार्नुहोस्।',
      requiredTask: 'प्रारम्भिक, मुख्य र समापन स्लाइड योजना भर्नुहोस्।',
      config: {
        fields: [
          { id: 'slide_hook', label: '१. स्लाइड १–२: शीर्षक र कक्षा जिज्ञासा प्रश्न (Hook)', placeholder: 'विद्यार्थीको ध्यान तान्ने सुरुवाती प्रश्न र सिकाइ उद्देश्य...', minLength: 12 },
          { id: 'slide_core', label: '२. स्लाइड ३–५: मुख्य अवधारणा र दृश्य उदाहरण', placeholder: 'प्रत्येक स्लाइडमा कति बुँदा राख्ने र के चित्र देखाउने...', minLength: 12 },
          { id: 'slide_recap', label: '३. स्लाइड ६: कक्षा छलफल / मूल्याङ्कन प्रश्न', placeholder: 'पाठ समापनमा सोधिने २ समीक्षा प्रश्न...', minLength: 10 },
        ],
        checklistItems: [
          'प्रति स्लाइड ३–५ छोटा बुँदा मात्र राख्ने नियम पालना भयो',
          'विद्यार्थी सहभागिताका लागि प्रश्न स्लाइड समावेश छ',
        ],
        modelOutline: 'स्लाइड १: शीर्षक/उद्देश्य -> स्लाइड २: दैनिक उदाहरण -> स्लाइड ३–४: चित्रसहित व्याख्या -> स्लाइड ५: समूह गतिविधि -> स्लाइड ६: सारांश क्विज।',
      },
    },
    {
      m: 4,
      l: 1,
      type: 'prompt',
      title: 'कक्षा सुहाउँदो Slides Prompt लेखन अभ्यास',
      instructions:
        'धेरै अक्षरले भरिएको स्लाइड होइन, बरु सफा र बुँदागत शैक्षिक स्लाइड बनाउने AI Prompt लेख्नुहोस्।',
      requiredTask: 'स्लाइड सङ्ख्या, शब्द सीमा र कक्षा स्तर सहितको Prompt तयार पार्नुहोस्।',
      config: {
        weakPromptExample: 'कमजोर Prompt: "सौर्यमण्डलको स्लाइड बनाऊ।"',
        starterHint: 'उदाहरण: "६ स्लाइड, प्रति स्लाइड अधिकतम ४ बुँदा र प्रत्येक स्लाइडका लागि दृश्य सुझाव..."',
        structureChecklist: DEFAULT_PROMPT_CHECKLIST,
        sampleStrongPrompt:
          'म कक्षा ५ को विज्ञान शिक्षक हुँ। "सौर्यमण्डल" विषयमा ६ स्लाइडको प्रस्तुतीकरण रूपरेखा तालिका ढाँचामा तयार पार्नुहोस्। प्रति स्लाइड ३–४ छोटा बुँदा मात्र, सरल नेपाली भाषा, र शिक्षक बोल्ने २ वाक्यको नोट (Speaker Note) सहित दिनुहोस्।',
      },
    },
    {
      m: 4,
      l: 2,
      type: 'scenario',
      title: 'विद्यार्थी-मैत्री दृश्य स्लाइड डिजाइन छनोट',
      instructions:
        'प्रोजेक्टर वा स्मार्ट बोर्डमा पछाडि बस्ने विद्यार्थीले समेत सजिलै पढ्न सक्ने स्लाइड नियम छान्नुहोस्।',
      requiredTask: 'उत्तम कक्षा प्रस्तुति डिजाइन विकल्प छान्नुहोस्।',
      config: {
        scenarioContext:
          'AI ले तपाईँको स्लाइडका लागि लामो २ अनुच्छेद पाठ भएको डिजाइन दियो र सानो फन्टमा रङ्गीचङ्गी पृष्ठभूमि सुझायो।',
        allowMultiple: true,
        options: [
          {
            id: 'trim_bullets',
            label: 'स्लाइडमा ३–५ छोटा मुख्य बुँदा मात्र राखी विस्तृत व्याख्या शिक्षक नोटमा सार्ने',
            rationale: 'सही हो — कम शब्द र स्पष्ट बुँदाले विद्यार्थीको ध्यान स्लाइड पढ्दै अल्मलिन दिँदैन।',
            isRecommended: true,
          },
          {
            id: 'high_contrast_font',
            label: 'ठूलो पठनीय फन्ट र पृष्ठभूमिसँग स्पष्ट देखिने रङ (High Contrast) राख्ने',
            rationale: 'कक्षाको पछाडिको बेन्चबाट पनि पढ्न सजिलो हुन्छ।',
            isRecommended: true,
          },
          {
            id: 'keep_dense_text',
            label: 'सबै जानकारी एउटै स्लाइडमा अटाउन सानो फन्टमा पूरै अनुच्छेद राख्ने',
            rationale: 'भीडभाड भएको स्लाइडले विद्यार्थीको सिकाइमा अवरोध पुर्याउँछ।',
            isRecommended: false,
          },
        ],
        acceptableOptionIds: ['trim_bullets', 'high_contrast_font'],
        modelTakeaway:
          'स्लाइड शिक्षकका लागि बोल्ने संकेत र विद्यार्थीका लागि दृश्य सहयोग हो, पाठ्यपुस्तकको अनुच्छेद सार्ने ठाउँ होइन।',
      },
    },
    {
      m: 4,
      l: 3,
      type: 'document_task',
      title: 'स्लाइडका लागि Speaker Notes र कक्षा छलफल स्रोत तयारी',
      instructions:
        'कुनै एक शैक्षिक स्लाइडका लागि शिक्षकले कक्षामा बोल्ने सरल व्याख्या र विद्यार्थीलाई सोध्ने १ प्रश्न तयार पार्नुहोस्।',
      requiredTask: 'दुवै खण्ड स्पष्ट र छोटो रूपमा लेख्नुहोस्।',
      config: {
        fields: [
          { id: 'speaker_note', label: '१. शिक्षक Speaker Note (२–३ सरल वाक्य)', placeholder: 'स्लाइड देखाउँदै कक्षामा बुझाउने सरल उदाहरण र व्याख्या...', minLength: 15 },
          { id: 'discussion_q', label: '२. विद्यार्थी सहभागिता प्रश्न (Think-Pair-Share)', placeholder: 'विद्यार्थीलाई जोडीमा सोच्न लगाउने खुला प्रश्न...', minLength: 10 },
        ],
        checklistItems: [
          'Speaker Note ले स्लाइडको बुँदालाई दोहोर्याउनुको सट्टा उदाहरण थप्छ',
          'प्रश्नले विद्यार्थीलाई सोच्न र बोल्न प्रेरित गर्छ',
        ],
        modelOutline: 'Speaker Note: दैनिक भान्सा वा बगैँचाको उदाहरण जोड्ने | प्रश्न: तपाईँको घरवरिपरि यो प्रक्रिया कहाँ देख्नुहुन्छ?',
      },
    },
    {
      m: 4,
      l: 4,
      type: 'short_answer',
      title: 'प्रस्तुतीकरण शुद्धता र कक्षा उपयुक्तता जाँच अभ्यास',
      instructions:
        'कक्षामा स्लाइड प्रस्तुत गर्नुअघि शिक्षकले जाँच्नुपर्ने ३ मुख्य कुरा के-के हुन् आफ्नै शब्दमा लेख्नुहोस्।',
      requiredTask: 'शुद्धता, भाषा र समय/कक्षा स्तरबारे ३ बुँदा लेख्नुहोस्।',
      config: {
        questionPrompt:
          'AI ले बनाएको प्रस्तुतीकरण कक्षामा लैजानुअघि शिक्षकले कुन-कुन पक्ष अनिवार्य जाँच गर्नुपर्छ?',
        rubricChecklist: [
          'विषयवस्तु र तथ्य/चित्रको शुद्धता',
          'नेपाली/अङ्ग्रेजी भाषा र विद्यार्थी उमेर उपयुक्तता',
          'पठनीयता र कक्षा समयसँगको तालमेल',
        ],
        keyConcepts: ['शुद्ध', 'तथ्य', 'भाषा', 'स्तर', 'चित्र', 'फन्ट', 'समय', 'जाँच', 'पाठ्यक्रम'],
        modelAnswer:
          '१) सबै तथ्य, सूत्र र चित्र पाठ्यक्रमअनुसार शुद्ध छन् कि छैनन्, २) भाषा र उदाहरण विद्यार्थीको उमेर र स्थानीय परिवेश सुहाउँदो छ कि छैन, र ३) स्लाइड पठनीय र निर्धारित कक्षा समयभित्र सकिने खालको छ कि छैन भनी जाँच्नुपर्छ।',
      },
    },

    // Module 06: AI Video and Multimedia Creation
    {
      m: 5,
      l: 0,
      type: 'document_task',
      title: '३-मिनेटे शैक्षिक भिडियो स्क्रिप्ट (Scripting) तयारी',
      instructions:
        'कक्षा वा विद्यार्थी पुनरावलोकनका लागि एउटा सानो २–३ मिनेटको शैक्षिक भिडियो स्क्रिप्ट ढाँचा तयार पार्नुहोस्।',
      requiredTask: 'परिचय, मुख्य दृश्य व्याख्या र समापन खण्ड भर्नुहोस्।',
      config: {
        fields: [
          { id: 'intro_hook', label: '१. सुरुवात (०:००–०:३०): परिचय र प्रश्न', placeholder: 'विद्यार्थीको ध्यान तान्ने सुरुवाती प्रश्न र आजको पाठ परिचय...', minLength: 12 },
          { id: 'main_visual_script', label: '२. मुख्य खण्ड (०:३०–२:१५): आवाज र देखाइने दृश्य', placeholder: 'वाचकले के भन्ने र स्क्रिनमा कुन चित्र/उदाहरण देखिने...', minLength: 15 },
          { id: 'outro_task', label: '३. समापन (२:१५–३:००): सारांश र गृह अभ्यास', placeholder: 'मुख्य बुँदा दोहोर्याएर १ अभ्यास कार्य दिने...', minLength: 10 },
        ],
        checklistItems: [
          'वाक्यहरू छोटो र कानले सुन्दा सजिलै बुझिने छन्',
          'प्रत्येक खण्डमा दृश्य (Visual) र आवाज (Narration) स्पष्ट छ',
        ],
        modelOutline: 'सुरुवात: १ जिज्ञासा -> मध्य: २ सरल उदाहरण र लेबल गरिएको चित्र -> अन्त्य: १ गृह-अभ्यास प्रश्न।',
      },
    },
    {
      m: 5,
      l: 1,
      type: 'prompt',
      title: 'शैक्षिक चित्र र Diagram का लागि सुरक्षित Image Prompt लेखन',
      instructions:
        'पाठ्यपुस्तकमा प्रयोग गर्न मिल्ने सफा शैक्षिक चित्र (Educational Diagram / Illustration) का लागि स्पष्ट Prompt लेख्नुहोस्।',
      requiredTask: 'विषय, सफा पृष्ठभूमि र शैक्षिक शैली उल्लेख गरी Prompt लेख्नुहोस्।',
      safetyReminder: 'चित्रमा देखिने अक्षर वा वैज्ञानिक भागहरू AI ले गलत लेख्न सक्छ; कक्षा प्रयोगअघि अनिवार्य जाँच्नुहोस्।',
      config: {
        weakPromptExample: 'कमजोर Prompt: "बिरुवाको फोटो।"',
        starterHint: 'उदाहरण: कक्षा स्तर, सफा शैक्षिक चित्र शैली, स्पष्ट भाग र अनावश्यक सजावट नभएको उल्लेख गर्नुहोस्।',
        structureChecklist: DEFAULT_PROMPT_CHECKLIST,
        sampleStrongPrompt:
          'कक्षा ६ विज्ञानका विद्यार्थीका लागि सरल र सफा शैक्षिक चित्र शैलीमा बिरुवाको जरा, डाँठ, पात र फूल स्पष्ट छुट्टिने चित्र (Educational Illustration) तयार पार्ने विवरण लेख्नुहोस्। पृष्ठभूमि सफा होस् र शिक्षकले नेपाली लेबल थप्न मिल्ने ठाउँ होस्।',
      },
    },
    {
      m: 5,
      l: 2,
      type: 'workflow',
      title: 'AI Voice र अडियो स्पष्टता निर्माण कार्यप्रवाह',
      instructions:
        'शैक्षिक भिडियो वा सुन्ने सामग्रीका लागि अडियो स्पष्ट र त्रुटिरहित बनाउन क्रम मिलाउनुहोस्।',
      requiredTask: '१ देखि ४ सम्म चरणहरू क्रमबद्ध गर्नुहोस्।',
      config: {
        steps: [
          { id: 'clean_script', label: '१. उच्चारण स्पष्ट हुने गरी छोटा र विरामचिन्ह मिलेका वाक्यमा स्क्रिप्ट लेख्ने', hint: 'राम्रो विरामचिन्हले आवाजको लय ठीक राख्छ।' },
          { id: 'generate_preview', label: '२. उपयुक्त गति र सरल स्वर छानी अडियो नमुना तयार पार्ने', hint: 'विद्यार्थीले सजिलै पछ्याउन सक्ने गति चाहिन्छ।' },
          { id: 'listen_pronunciation', label: '३. नेपाली र प्राविधिक शब्दको उच्चारण सुरुदेखि अन्त्यसम्म सुनेर जाँच्ने', hint: 'AI आवाजले स्थानीय वा प्राविधिक शब्द गलत उच्चारण गर्न सक्छ।' },
          { id: 'add_captions', label: '४. समावेशी सिकाइका लागि Subtitle / Transcript सँगै तयार पार्ने', hint: 'लेखिएको पाठले सुन्न कठिन हुने विद्यार्थीलाई मद्दत गर्छ।' },
        ],
        initialOrder: ['generate_preview', 'clean_script', 'add_captions', 'listen_pronunciation'],
      },
    },
    {
      m: 5,
      l: 3,
      type: 'document_task',
      title: 'शैक्षिक भिडियो प्रोटोटाइप निर्माण कार्यतालिका',
      instructions:
        'कुनै एक कठिन विषय पढाउन २-मिनेटे भिडियो प्रोटोटाइप बनाउने व्यावहारिक योजना लेख्नुहोस्।',
      requiredTask: 'विषय, आवश्यक उपकरण र परीक्षण तरिका भर्नुहोस्।',
      config: {
        fields: [
          { id: 'topic_choice', label: '१. कठिन विषय र लक्षित कक्षा', placeholder: 'उदा: कक्षा ७ — जलचक्र (Water Cycle) वा नेपाली व्याकरण...', minLength: 10 },
          { id: 'tools_plan', label: '२. प्रयोग गरिने सरल साधन (Slides + Screen Record / Voice)', placeholder: 'उदा: ३ स्लाइड + मोबाइल/कम्प्युटर स्क्रिन रेकर्डिङ...', minLength: 10 },
          { id: 'pilot_check', label: '३. कक्षामा देखाउनुअघिको समीक्षा जाँच', placeholder: 'आवाज स्पष्टता, समय र तथ्य कसरी जाँच्ने?', minLength: 10 },
        ],
        checklistItems: [
          'साधारण साधनबाटै तयार गर्न सकिने व्यावहारिक योजना छ',
          'भिडियो ३ मिनेटभन्दा कम र एउटै अवधारणामा केन्द्रित छ',
        ],
        modelOutline: 'विषय: जलचक्र | विधि: ३ सफा स्लाइड + शिक्षकको सरल नेपाली आवाज | जाँच: सहकर्मी शिक्षक वा २ विद्यार्थीबाट स्पष्टता जाँच।',
      },
    },
    {
      m: 5,
      l: 4,
      type: 'scenario',
      title: 'शैक्षिक मिडियामा प्रतिलिपि अधिकार (Copyright) र जिम्मेवार प्रयोग',
      instructions:
        'विद्यालयको YouTube वा कक्षा ग्रुपमा भिडियो राख्नुअघि प्रतिलिपि अधिकार र नैतिक नियमअनुसार के ध्यान दिनुपर्छ?',
      requiredTask: 'जिम्मेवार मिडिया प्रयोग विकल्प(हरू) छान्नुहोस्।',
      config: {
        scenarioContext:
          'एक शिक्षकले पाठ पढाउने भिडियोमा चर्चित चलचित्रको संगीत र इन्टरनेटबाट भेटिएको अरूकै चित्र बिना अनुमति प्रयोग गर्न लाग्नुभएको छ।',
        allowMultiple: true,
        options: [
          {
            id: 'use_open_license',
            label: 'Creative Commons वा Royalty-Free शैक्षिक संगीत/चित्र मात्र प्रयोग गरी स्रोत श्रेय (Credit) दिने',
            rationale: 'सही र कानुनी रूपमा सुरक्षित शैक्षिक अभ्यास हो।',
            isRecommended: true,
          },
          {
            id: 'no_student_faces',
            label: 'अभिभावक र विद्यालयको अनुमति बिना विद्यार्थीको तस्बिर वा आवाज सार्वजनिक भिडियोमा नराख्ने',
            rationale: 'बाल सुरक्षा र गोपनीयताको लागि अनिवार्य नियम हो।',
            isRecommended: true,
          },
          {
            id: 'ignore_copyright',
            label: '"शैक्षिक कामका लागि हो" भन्दै सबै अरूका सामग्री बिना अनुमति अपलोड गर्ने',
            rationale: 'यसले प्रतिलिपि अधिकार उल्लङ्घन र भिडियो हटाइने समस्या निम्त्याउन सक्छ।',
            isRecommended: false,
          },
        ],
        acceptableOptionIds: ['use_open_license', 'no_student_faces'],
        modelTakeaway:
          'खुला इजाजत (Open License) भएका सामग्री, स्पष्ट स्रोत उल्लेख, र विद्यार्थी गोपनीयताको सम्मान डिजिटल शिक्षणका अनिवार्य आधार हुन्।',
      },
    },

    // Module 07: AI Question Banks and Assessment
    {
      m: 6,
      l: 0,
      type: 'prompt',
      title: 'Bloom तहअनुसार MCQs र प्रश्न निर्माण Prompt लेखन',
      instructions:
        'केवल कण्ठ गर्ने प्रश्न मात्र नभई बुझाइ र प्रयोग जाँच्ने बहुवैकल्पिक प्रश्न (MCQ) तयार पार्ने Prompt लेख्नुहोस्।',
      requiredTask: 'कक्षा, पाठ उद्देश्य, प्रश्न प्रकार र उत्तर कुञ्जिका मागसहित Prompt लेख्नुहोस्।',
      config: {
        weakPromptExample: 'कमजोर Prompt: "५ वटा प्रश्न बनाऊ।"',
        starterHint: 'उदाहरण: २ स्मरण, २ बुझाइ र १ व्यावहारिक प्रयोगमा आधारित प्रश्न र प्रत्येकको स्पष्ट व्याख्या...',
        structureChecklist: DEFAULT_PROMPT_CHECKLIST,
        sampleStrongPrompt:
          'म कक्षा ८ को सामाजिक अध्ययन शिक्षक हुँ। "नागरिक अधिकार र कर्तव्य" पाठका लागि ५ वटा बहुवैकल्पिक प्रश्न (MCQ) तालिकामा तयार पार्नुहोस्: २ समझदारी जाँच्ने र ३ दैनिक जीवनको परिस्थितिमा आधारित प्रश्न। प्रत्येक प्रश्नको सही उत्तर र १ वाक्यको व्याख्या सहित सरल नेपालीमा लेख्नुहोस्।',
      },
    },
    {
      m: 6,
      l: 1,
      type: 'document_task',
      title: 'सिकाइ उद्देश्य-आधारित Question Bank Blueprint तयारी',
      instructions:
        'आफ्नो विषयको एउटा एकाइका लागि १००% सन्तुलित प्रश्न बैंक नक्सा (Specification Grid / Blueprint) तयार पार्नुहोस्।',
      requiredTask: 'एकाइ, कठिनाइ सन्तुलन र प्रश्न प्रकार विवरण भर्नुहोस्।',
      config: {
        fields: [
          { id: 'unit_scope', label: '१. विषय र एकाइ / पाठ क्षेत्र', placeholder: 'उदा: कक्षा ९ नेपाली — व्याकरण र बोध अभ्यास...', minLength: 10 },
          { id: 'mix_ratio', label: '२. प्रश्न सन्तुलन (सजिलो / मध्यम / विश्लेषणात्मक)', placeholder: 'उदा: ४०% आधारभूत बुझाइ, ४०% प्रयोग, २०% विश्लेषण...', minLength: 12 },
          { id: 'question_formats', label: '३. प्रश्न प्रकार (MCQ, छोटो उत्तर, परिस्थितिगत)', placeholder: 'कति वटा कुन प्रकारको प्रश्न र प्रत्येकको अङ्कभार...', minLength: 10 },
        ],
        checklistItems: [
          'सिकाइ उद्देश्यबाहिरका प्रश्न राखिएको छैन',
          'सजिलोदेखि विश्लेषणात्मक तहसम्म सन्तुलन छ',
        ],
        modelOutline: 'कुल १० प्रश्न: ४ आधारभूत (MCQ), ४ मध्यम (छोटो उत्तर), २ परिस्थितिगत विश्लेषण | समय: २५ मिनेट।',
      },
    },
    {
      m: 6,
      l: 2,
      type: 'scenario',
      title: 'निष्पक्ष र गुणस्तरीय कक्षा क्विज छनोट अभ्यास',
      instructions:
        'AI ले बनाएका दुई नमुना प्रश्नमध्ये कक्षा मूल्याङ्कनका लागि कुन प्रश्न स्पष्ट र निष्पक्ष छ छान्नुहोस्।',
      requiredTask: 'सबैभन्दा उपयुक्त मूल्याङ्कन निर्णय छान्नुहोस्।',
      config: {
        scenarioContext:
          'प्रश्न क: "कम्प्युटर राम्रो कि नराम्रो? (क) राम्रो (ख) नराम्रो" | प्रश्न ख: "विद्यार्थीले अनलाइन जानकारी पढ्दा तथ्य जाँच गर्ने सबैभन्दा भरपर्दो उपाय कुन हो? (क) शीर्षक मात्र हेर्ने (ख) आधिकारिक स्रोत र मिति तुलना गर्ने (ग) धेरै लाइक हेर्ने (घ) तुरुन्त सेयर गर्ने"',
        allowMultiple: false,
        options: [
          {
            id: 'choose_q_b',
            label: 'प्रश्न ख छान्ने — किनकि यसमा स्पष्ट सन्दर्भ, एउटै स्पष्ट उत्तर र अर्थपूर्ण विकल्प छन्',
            rationale: 'बिल्कुल सही — प्रश्न ख ले वास्तविक समालोचनात्मक बुझाइ मापन गर्छ।',
            isRecommended: true,
          },
          {
            id: 'choose_q_a',
            label: 'प्रश्न क छान्ने — किनकि यो धेरै छोटो छ',
            rationale: 'प्रश्न क अस्पष्ट र विषयनिष्ठ छ; यसले सिकाइ उद्देश्य मापन गर्दैन।',
            isRecommended: false,
          },
        ],
        acceptableOptionIds: ['choose_q_b'],
        modelTakeaway:
          'राम्रो मूल्याङ्कन प्रश्नमा स्पष्ट सन्दर्भ र विचारशील गलत विकल्प (Plausible Distractors) हुनुपर्छ।',
      },
    },
    {
      m: 6,
      l: 3,
      type: 'document_task',
      title: 'उत्तर कुञ्जिका (Answer Key) र Rubric लेखन अभ्यास',
      instructions:
        'विद्यार्थीको छोटो उत्तर जाँच्न र पृष्ठपोषण दिनका लागि स्पष्ट Answer Key र अङ्क वितरण Rubric बनाउनुहोस्।',
      requiredTask: 'नमुना प्रश्न, मुख्य अङ्क बुँदा र पृष्ठपोषण टिप्पणी भर्नुहोस्।',
      config: {
        fields: [
          { id: 'sample_q', label: '१. नमुना प्रश्न (४ अङ्क)', placeholder: 'उदा: कक्षामा AI प्रयोग गर्दा शिक्षकले ध्यान दिनुपर्ने २ मुख्य नियम लेख्नुहोस्।', minLength: 12 },
          { id: 'marking_rubric', label: '२. अङ्क वितरण (Marking Criteria)', placeholder: 'उदा: प्रत्येक सही नियम १.५ अङ्क + उदाहरण १ अङ्क...', minLength: 12 },
          { id: 'student_feedback', label: '३. सुधार पृष्ठपोषण नमुना (Constructive Note)', placeholder: 'अपुरो उत्तर लेख्ने विद्यार्थीलाई दिइने सकारात्मक सल्लाह...', minLength: 10 },
        ],
        checklistItems: [
          'अङ्क वितरण पारदर्शी र वस्तुनिष्ठ छ',
          'वैकल्पिक सही शब्दमा लेखिएका उत्तरलाई पनि अङ्क दिने व्यवस्था छ',
        ],
        modelOutline: '४ अङ्क = २ स्पष्ट नियम (३ अङ्क) + व्यावहारिक उदाहरण (१ अङ्क); अन्य सही व्याख्या स्वीकार्य।',
      },
    },
    {
      m: 6,
      l: 4,
      type: 'short_answer',
      title: 'AI प्रश्नपत्रमा अस्पष्टता र शुद्धता समीक्षा अभ्यास',
      instructions:
        'तल दिइएको AI-निर्मित नमुना MCQ मा के त्रुटि छ पत्ता लगाउनुहोस् र सच्याउनुहोस्।',
      requiredTask: 'प्रश्नमा रहेको समस्या र सुधारको तरिका लेख्नुहोस्।',
      config: {
        referenceMaterial:
          'नमुना प्रश्न: "नेपालको राजधानी सहर कुन हो? (क) काठमाडौँ (ख) पाटन (ग) पोखरा (घ) माथिका कुनै पनि होइन / काठमाडौँ उपत्यका"',
        questionPrompt:
          'यो प्रश्न र विकल्पमा के समस्या देखिन्छ र परीक्षामा प्रयोग गर्नुअघि कसरी सच्याउनुपर्छ?',
        rubricChecklist: [
          'विकल्प (क) र (घ) दुवैले भ्रम वा दोहोरो उत्तर सिर्जना गर्ने समस्या पहिचान गरियो',
          'स्पष्ट एउटै सही उत्तर हुने गरी विकल्प (घ) बदल्नुपर्ने सुझाव दिइयो',
        ],
        keyConcepts: ['भ्रम', 'दोहोरो', 'क', 'घ', 'विकल्प', 'गलत', 'सच्याउ', 'स्पष्ट', 'उपत्यका'],
        modelAnswer:
          'विकल्प (क) मा काठमाडौँ हुँदाहुँदै विकल्प (घ) मा "माथिका कुनै पनि होइन / काठमाडौँ उपत्यका" राख्नाले विद्यार्थीलाई अन्योल र दोहोरो उत्तरको विवाद आउँछ। विकल्प (घ) लाई स्पष्ट भिन्न सहर (जस्तै: विराटनगर) राखेर प्रश्न शुद्ध पार्नुपर्छ।',
      },
    },

    // Module 08: AI Automation and Educational Innovation
    {
      m: 7,
      l: 0,
      type: 'short_answer',
      title: 'शिक्षण कार्यमा Automation उपयुक्त र अनुपयुक्त क्षेत्र पहिचान',
      instructions:
        'शिक्षकका दैनिक काममध्ये कुन दोहोरिने प्रशासनिक काम Automation गर्न उपयुक्त छ र कुन काम शिक्षक आफैँले गर्नुपर्छ लेख्नुहोस्।',
      requiredTask: '१ उपयुक्त र १ अनुपयुक्त कार्य उदाहरणसहित लेख्नुहोस्।',
      config: {
        questionPrompt:
          'शिक्षकको कार्यबोझ घटाउन कुन काममा Automation उपयोगी हुन्छ, र कुन निर्णय कहिल्यै पूर्ण स्वचालित छोड्नुहुँदैन?',
        rubricChecklist: [
          'साप्ताहिक पाठ ढाँचा, सूचना प्रारूप वा प्रश्न क्रमबद्ध गर्ने जस्ता दोहोरिने काम छानियो',
          'अन्तिम ग्रेड निर्णय, अनुशासन वा विद्यार्थी परामर्श मानव शिक्षककै रहने उल्लेख गरियो',
        ],
        keyConcepts: ['दोहोरि', 'ढाँचा', 'प्रशासन', 'ग्रेड', 'मूल्याङ्कन', 'परामर्श', 'निर्णय', 'मानव', 'शिक्षक'],
        modelAnswer:
          'अभिभावक सूचना टेम्प्लेट, साप्ताहिक पाठ योजना तालिका र अभ्यास क्विज प्रारूप तयार पार्ने दोहोरिने कार्यमा Automation उपयोगी हुन्छ; तर विद्यार्थीको अन्तिम अङ्क निर्धारण, मनोवैज्ञानिक परामर्श र कक्षा न्यायसम्बन्धी निर्णय मानव शिक्षकबाटै हुनुपर्छ।',
      },
    },
    {
      m: 7,
      l: 1,
      type: 'workflow',
      title: 'शिक्षक उत्पादकत्व कार्यप्रवाह (Teacher Workflow) क्रम अभ्यास',
      instructions:
        'हप्ताको शिक्षण तयारी र मूल्याङ्कनलाई व्यवस्थित बनाउने शिक्षक कार्यप्रवाह क्रम मिलाउनुहोस्।',
      requiredTask: '१ देखि ५ सम्म चरणहरू क्रमबद्ध गर्नुहोस्।',
      config: {
        steps: [
          { id: 'curriculum_map', label: '१. साप्ताहिक पाठ्यक्रम लक्ष्य र पाठ्यपुस्तक पृष्ठ एकै ठाउँमा राख्ने', hint: 'पहिले साप्ताहिक शैक्षिक लक्ष्य तय हुन्छ।' },
          { id: 'generate_drafts', label: '२. पाठ योजना, स्लाइड रूपरेखा र अभ्यास प्रश्नको मस्यौदा टेम्प्लेटबाट तयार पार्ने', hint: 'दोहोरिने ढाँचा एकैसाथ तयार गरिन्छ।' },
          { id: 'educator_review', label: '३. शिक्षकले विषय शुद्धता, भाषा र कक्षाको स्तर जाँची स्वीकृत गर्ने', hint: 'कक्षाअघि मानवीय स्वीकृति अनिवार्य छ।' },
          { id: 'teach_collect', label: '४. कक्षामा शिक्षण गर्ने र विद्यार्थीको बुझाइ तथा प्रश्न टिपोट गर्ने', hint: 'प्रत्यक्ष शिक्षण र अवलोकन गरिन्छ।' },
          { id: 'refine_bank', label: '५. विद्यार्थीलाई कठिन लागेका बुँदा समेटेर अर्को हप्ताका लागि सामग्री सुधार गर्ने', hint: 'पृष्ठपोषणबाट अर्को चक्र सुध्रिन्छ।' },
        ],
        initialOrder: ['generate_drafts', 'curriculum_map', 'teach_collect', 'educator_review', 'refine_bank'],
      },
    },
    {
      m: 7,
      l: 2,
      type: 'document_task',
      title: 'दोहोरिने शैक्षिक कार्य स्वचालन तथा सुरक्षा सीमा योजना',
      instructions:
        'आफूले प्रत्येक हप्ता दोहोर्याउनुपर्ने एउटा शिक्षण वा प्रशासनिक काम छानी त्यसको सहज टेम्प्लेट र सुरक्षा नियम बनाउनुहोस्।',
      requiredTask: 'कार्य, समय बचत र सुरक्षा जाँच खण्ड भर्नुहोस्।',
      config: {
        fields: [
          { id: 'repetitive_task', label: '१. दोहोरिने शैक्षिक कार्य', placeholder: 'उदा: साप्ताहिक गृहकार्य सूचना वा प्रयोगात्मक मूल्याङ्कन Rubric निर्माण...', minLength: 10 },
          { id: 'template_input', label: '२. मानकीकृत Input विवरण (Template)', placeholder: 'उदा: विषय, कक्षा, पाठ उद्देश्य र म्याद मात्र फेर्ने ढाँचा...', minLength: 12 },
          { id: 'human_gate', label: '३. मानवीय अनुमोदन बिन्दु (Human Approval Gate)', placeholder: 'पठाउनु वा प्रिन्ट गर्नुअघि शिक्षकले के-के जाँच्ने?', minLength: 10 },
        ],
        checklistItems: [
          'विद्यार्थीको निजी व्यक्तिगत जानकारी स्वचालित बाह्य प्रणालीमा पठाइएको छैन',
          'अन्तिम प्रकाशनअघि शिक्षक स्वीकृति (Approval) अनिवार्य राखिएको छ',
        ],
        modelOutline: 'कार्य: साप्ताहिक अभ्यास पत्र | Input: पाठ उद्देश्य + ३ मुख्य शब्द | Gate: प्रिन्टअघि शिक्षकले प्रश्न र उत्तर कुञ्जिका जाँच्ने।',
      },
    },
    {
      m: 7,
      l: 3,
      type: 'scenario',
      title: 'शैक्षिक AI Agents मा मानवीय निगरानी (Human Oversight)',
      instructions:
        'भविष्यमा विद्यालय प्रणालीमा स्वचालित AI Agent ले अभिभावक सन्देश वा सिकाइ योजना ड्राफ्ट बनाउँदा कुन नियम अनिवार्य हुनुपर्छ?',
      requiredTask: 'सुरक्षित मानवीय निगरानी अभ्यास छान्नुहोस्।',
      config: {
        scenarioContext:
          'एक विद्यालयमा स्वचालित प्रणालीले हरेक शुक्रबार विद्यार्थीको साप्ताहिक पाठ सारांश मस्यौदा तयार पारेर शिक्षकको खातामा राख्छ।',
        allowMultiple: true,
        options: [
          {
            id: 'draft_then_approve',
            label: 'प्रणालीले मस्यौदा (Draft) मात्र बनाउने र शिक्षकले पढी "Send/Approve" थिचेपछि मात्र पठाउने',
            rationale: 'बिल्कुल सही — "Human-in-the-loop" अनुमोदनले गलत सूचना बाहिर जानबाट रोक्छ।',
            isRecommended: true,
          },
          {
            id: 'audit_logs',
            label: 'गलत जानकारी सुधार्न सहज होस् भनी स्रोत र मस्यौदा परिवर्तन हेर्न मिल्ने राख्ने',
            rationale: 'उत्तरदायित्व र शैक्षिक गुणस्तर कायम राख्न मद्दत गर्छ।',
            isRecommended: true,
          },
          {
            id: 'auto_send_unreviewed',
            label: 'शिक्षकले नहेरी सीधै सबै अभिभावकलाई स्वचालित रूपमा पठाउन दिने',
            rationale: 'समीक्षा बिनाको स्वचालित पठाइले गलत शैक्षिक वा व्यक्तिगत सूचना जाने गम्भीर जोखिम निम्त्याउँछ।',
            isRecommended: false,
          },
        ],
        acceptableOptionIds: ['draft_then_approve', 'audit_logs'],
        modelTakeaway:
          'शैक्षिक AI Agent को काम मस्यौदा तयार गरी समय बचाउनु हो; पठाउने वा लागू गर्ने अन्तिम अधिकार सधैँ शिक्षक/विद्यालयसँग रहनुपर्छ।',
      },
    },
    {
      m: 7,
      l: 4,
      type: 'reflection',
      title: 'शैक्षिक AI प्रोटोटाइप तथा Capstone शिक्षण चिन्तन',
      instructions:
        'Advanced तहको "AI Teaching Assistant for Teachers" Capstone अवधारणा तपाईँको आफ्नै विद्यालय/कक्षामा कसरी लागू गर्नुहुन्छ लेख्नुहोस्।',
      requiredTask: 'आफ्नो विषयको सिकाइ निष्कर्ष र सुरक्षित कक्षा प्रयोग योजना लेख्नुहोस्।',
      config: {
        learnedPrompt:
          'Advanced तहका मोड्युल (NotebookLM, RAG, Lesson Plan, Slides, Question Bank र Oversight) बाट मैले सिकेको मुख्य शिक्षक सीप:',
        applyPrompt:
          'मेरो विद्यालय वा कक्षामा म "AI Teaching Assistant" कसरी बनाउनेछु र कक्षाअघि कसरी समीक्षा गर्नेछु?',
        privacyNote: 'तपाईँको Capstone चिन्तन निजी रहन्छ र चाहनुभएमा अध्ययन नोट्समा सुरक्षित गर्न सक्नुहुन्छ।',
        reflectionHints: [
          'सिकाइ सामग्री तयार भएपछि कक्षाअघि शिक्षकको समीक्षा अनिवार्य रहनेछ।',
          'विद्यार्थीको निजी डेटा सुरक्षित राख्दै सिकाइ गुणस्तर बढाइनेछ।',
        ],
      },
    },
  ];

  return advancedSpecs.map((spec) => {
    const base = makeActivityBase('advanced', spec.m, spec.l, spec.type);
    return {
      ...base,
      title: spec.title,
      instructions: spec.instructions,
      requiredTask: spec.requiredTask,
      safetyReminder:
        spec.safetyReminder ??
        'शिक्षण सामग्री कक्षामा प्रयोग गर्नुअघि शिक्षकले अनिवार्य रूपमा समीक्षा (Review) र स्वीकृत (Approve) गर्नुहोस्।',
      instructorResourcePlaceholder:
        'प्रशिक्षक कार्यपत्र वा विद्यालय नमुना सन्दर्भ (उपलब्ध भएपछि यहाँ संलग्न गरिनेछ)।',
      ...spec.config,
    };
  });
}

export const PRACTICE_ACTIVITIES: PracticeActivity[] = [
  ...BASIC_ACTIVITIES,
  ...INTERMEDIATE_ACTIVITIES,
  ...buildAdvancedActivities(),
];

export function getPracticeActivitiesForLevel(levelId: LevelId): PracticeActivity[] {
  return PRACTICE_ACTIVITIES.filter((act) => act.levelId === levelId);
}

export function getPracticeActivityById(activityId: string): PracticeActivity | undefined {
  return PRACTICE_ACTIVITIES.find((act) => act.id === activityId);
}

export function evaluatePracticeActivity(
  activity: PracticeActivity,
  payload: PracticeSubmissionPayload
): PracticeFeedback {
  switch (activity.type) {
    case 'prompt': {
      const text = (payload.promptText ?? '').trim();
      const lower = text.toLowerCase();
      const criteria = activity.structureChecklist ?? DEFAULT_PROMPT_CHECKLIST;
      const matched: string[] = [];
      const missing: string[] = [];

      criteria.forEach((crit) => {
        const hit = crit.keywords.some((kw) => lower.includes(kw.toLowerCase()));
        if (hit) {
          matched.push(crit.label);
        } else {
          missing.push(crit.label);
        }
      });

      const wordCount = text.split(/\s+/).filter(Boolean).length;
      const hasLength = wordCount >= 8;

      const strengths: string[] = [];
      if (hasLength) {
        strengths.push(`तपाईँले ${wordCount} शब्दको स्पष्ट निर्देशन लेख्नुभएको छ।`);
      }
      if (matched.length > 0) {
        strengths.push(`समेटिएका संरचना तत्व (${matched.length}/${criteria.length}): ${matched.map((m) => m.split('—')[0].trim()).join(', ')}।`);
      }
      if (strengths.length === 0) {
        strengths.push('तपाईँले अभ्यास सुरु गर्नुभएकोमा धन्यवाद!');
      }

      const improvements: string[] = [];
      if (!hasLength) {
        improvements.push('Prompt लाई अझ स्पष्ट बनाउन कम्तीमा ८–१० शब्दमा सन्दर्भ र अपेक्षा थप्नुहोस्।');
      }
      missing.forEach((m) => {
        improvements.push(`थप सुधार सुझाव: ${m}।`);
      });

      const isStrong = hasLength && matched.length >= 3;
      return {
        status: isStrong ? 'strong' : 'needs_polish',
        headline: isStrong
          ? 'धेरै राम्रो Prompt संरचना तयार भयो!'
          : 'तपाईँको Prompt राम्रो सुरुवात हो — अझ स्पष्ट बनाउन सकिन्छ।',
        strengths,
        improvements:
          improvements.length > 0
            ? improvements
            : ['तथ्य जाँच र निजी जानकारी नराख्ने नियम सधैँ पालना गर्नुहोस्।'],
        nextStep: isStrong
          ? 'चाहनुभएमा माथिको सुधारिएको Prompt पुनः परिष्कृत गर्नुहोस् वा अर्को अभ्यासमा जानुहोस्।'
          : 'माथिका छुटेका बुँदा थपेर "पुनः जाँच गर्नुहोस्" थिच्नुहोस्।',
        modelGuidance: activity.sampleStrongPrompt,
      };
    }

    case 'scenario': {
      const selected = payload.selectedOptionIds ?? [];
      const acceptable = new Set(activity.acceptableOptionIds ?? []);
      const options = activity.options ?? [];

      const validSelected = selected.filter((id) => acceptable.has(id));
      const cautionSelected = selected.filter((id) => !acceptable.has(id));

      const strengths: string[] = [];
      const improvements: string[] = [];

      validSelected.forEach((id) => {
        const opt = options.find((o) => o.id === id);
        if (opt) strengths.push(`${opt.label}: ${opt.rationale}`);
      });

      cautionSelected.forEach((id) => {
        const opt = options.find((o) => o.id === id);
        if (opt) improvements.push(`पुनर्विचार सुझाव (${opt.label}): ${opt.rationale}`);
      });

      const missedRecommended = options.filter(
        (o) => o.isRecommended && !selected.includes(o.id)
      );
      if (activity.allowMultiple && missedRecommended.length > 0) {
        improvements.push(
          `अर्को उपयुक्त विकल्प पनि विचार गर्न सकिन्छ: ${missedRecommended[0].label}।`
        );
      }

      if ((payload.explanationText ?? '').trim().length >= 8) {
        strengths.push('तपाईँले आफ्नै तर्क र कारण पनि स्पष्ट रूपमा उल्लेख गर्नुभएको छ।');
      }

      const isStrong = validSelected.length >= 1 && cautionSelected.length === 0;
      return {
        status: isStrong ? 'strong' : 'needs_polish',
        headline: isStrong
          ? 'तपाईँको परिस्थितिगत निर्णय उपयुक्त र जिम्मेवार छ!'
          : 'राम्रो प्रयास — तलको व्याख्या हेरेर विकल्प परिष्कृत गर्न सक्नुहुन्छ।',
        strengths:
          strengths.length > 0
            ? strengths
            : ['परिस्थिति विश्लेषण गर्ने प्रयास गर्नुभएको छ।'],
        improvements:
          improvements.length > 0
            ? improvements
            : ['यस परिस्थितिमा एकभन्दा बढी सुरक्षित दृष्टिकोण हुन सक्छन्, जुन तपाईँले सही पहिचान गर्नुभयो।'],
        nextStep: isStrong
          ? 'तलको मुख्य सिकाइ सार पढेर अर्को अभ्यासमा अघि बढ्न सक्नुहुन्छ।'
          : 'विकल्प समायोजन गरी पुनः जाँच गर्नुहोस् वा मुख्य सार हेर्नुहोस्।',
        modelGuidance: activity.modelTakeaway,
      };
    }

    case 'short_answer': {
      const answer = (payload.explanationText ?? '').trim();
      const lower = answer.toLowerCase();
      const wordCount = answer.split(/\s+/).filter(Boolean).length;
      const concepts = activity.keyConcepts ?? [];
      const matchedConcepts = concepts.filter((kw) => lower.includes(kw.toLowerCase()));
      const checkedCount = (payload.checkedChecklistIds ?? []).length;

      const strengths: string[] = [];
      if (wordCount >= 6) {
        strengths.push(`तपाईँले ${wordCount} शब्दमा आफ्नै बुझाइ स्पष्ट पार्नुभएको छ।`);
      }
      if (matchedConcepts.length >= 2) {
        strengths.push('तपाईँको व्याख्यामा मुख्य सन्दर्भ र सिकाइ अवधारणाहरू समेटिएका छन्।');
      }
      if (checkedCount > 0) {
        strengths.push(`स्व-समीक्षा चेकलिस्टका ${checkedCount} बुँदा जाँच गर्नुभएको छ।`);
      }
      if (strengths.length === 0) {
        strengths.push('आफ्नै शब्दमा उत्तर लेख्ने सुरुवात राम्रो छ।');
      }

      const improvements: string[] = [];
      if (wordCount < 6) {
        improvements.push('उत्तरलाई कम्तीमा २ पूर्ण वाक्यमा विस्तार गरी उदाहरण वा कारण जोड्नुहोस्।');
      }
      improvements.push(
        'फरक शब्दमा लेखिएको सही उत्तर पनि मान्य हुन्छ — तलको नमुना उत्तरसँग मुख्य विचार मात्र तुलना गर्नुहोस्।'
      );

      const isStrong = wordCount >= 6 && (matchedConcepts.length >= 1 || checkedCount >= 1);
      return {
        status: isStrong ? 'strong' : 'needs_polish',
        headline: isStrong
          ? 'तपाईँको व्याख्या सन्दर्भअनुसार सार्थक छ!'
          : 'राम्रो सुरुवात — अझ विस्तृत व्याख्या थप्नुहोस्।',
        strengths,
        improvements,
        nextStep: 'नमुना उत्तर (Model Guidance) सँग तुलना गरी आवश्यकताअनुसार उत्तर सुधार गर्नुहोस्।',
        modelGuidance: activity.modelAnswer,
      };
    }

    case 'document_task': {
      const fields = activity.fields ?? [];
      const docValues = payload.documentFields ?? {};
      const filledFields = fields.filter(
        (f) => (docValues[f.id] ?? '').trim().length >= (f.minLength ?? 8)
      );
      const checkedCount = (payload.checkedChecklistIds ?? []).length;
      const totalChecklist = (activity.checklistItems ?? []).length;

      const strengths: string[] = [];
      if (filledFields.length > 0) {
        strengths.push(
          `${filledFields.length}/${fields.length} मुख्य खण्डहरू स्पष्ट सामग्रीसहित तयार पार्नुभएको छ।`
        );
      }
      if (checkedCount > 0) {
        strengths.push(`गुणस्तर चेकलिस्टका ${checkedCount}/${totalChecklist} बुँदा जाँच गर्नुभयो।`);
      }

      const improvements: string[] = [];
      const missingFields = fields.filter(
        (f) => (docValues[f.id] ?? '').trim().length < (f.minLength ?? 8)
      );
      missingFields.forEach((f) => {
        improvements.push(`"${f.label}" खण्डमा अझ विस्तृत विवरण थप्नुहोस्।`);
      });
      if (checkedCount < totalChecklist) {
        improvements.push('काम सुरक्षित गर्नुअघि तलका सबै गुणस्तर जाँच बुँदा पनि मिलाएर हेर्नुहोस्।');
      }

      const isStrong = filledFields.length === fields.length;
      return {
        status: isStrong ? 'strong' : 'needs_polish',
        headline: isStrong
          ? 'सामग्री निर्माण कार्य व्यवस्थित रूपमा तयार भयो!'
          : 'प्रारम्भिक मस्यौदा राम्रो छ — छुटेका खण्ड पूरा गर्नुहोस्।',
        strengths:
          strengths.length > 0 ? strengths : ['सामग्री ढाँचामा कार्य सुरु गर्नुभएको छ।'],
        improvements:
          improvements.length > 0
            ? improvements
            : ['सबै खण्ड पूरा छन्। वास्तविक प्रयोगअघि भाषा र तथ्य पुनः पढ्नुहोस्।'],
        nextStep: 'तलको नमुना रूपरेखा हेरी सुधार गर्न वा अर्को अभ्यासमा जान सक्नुहुन्छ।',
        modelGuidance: activity.modelOutline,
      };
    }

    case 'workflow': {
      const canonical = (activity.steps ?? []).map((s) => s.id);
      const current = payload.workflowOrder ?? activity.initialOrder ?? canonical;
      let matchingPositions = 0;
      canonical.forEach((id, idx) => {
        if (current[idx] === id) matchingPositions += 1;
      });

      const isExact = matchingPositions === canonical.length && canonical.length > 0;
      const strengths: string[] = [];
      const improvements: string[] = [];

      if (matchingPositions > 0) {
        strengths.push(
          `${canonical.length} मध्ये ${matchingPositions} चरण सही स्थानमा मिलिसकेका छन्।`
        );
      }

      if (!isExact) {
        const firstMismatchIdx = canonical.findIndex((id, idx) => current[idx] !== id);
        if (firstMismatchIdx >= 0) {
          const expectedStep = (activity.steps ?? []).find(
            (s) => s.id === canonical[firstMismatchIdx]
          );
          if (expectedStep) {
            improvements.push(
              `स्थान ${firstMismatchIdx + 1} का लागि सुझाव: ${expectedStep.hint}`
            );
          }
        }
      } else {
        strengths.push('सुरुवातदेखि मानवीय समीक्षा र अन्तिम प्रयोगसम्मको तार्किक क्रम पूर्ण मिल्यो।');
      }

      return {
        status: isExact ? 'strong' : 'needs_polish',
        headline: isExact
          ? 'कार्यप्रवाह क्रम पूर्ण रूपमा मिल्यो!'
          : 'प्रयास राम्रो छ — केही चरणको क्रम मिलाउन बाँकी छ।',
        strengths:
          strengths.length > 0 ? strengths : ['चरणहरू क्रमबद्ध गर्ने प्रयास गर्नुभएको छ।'],
        improvements:
          improvements.length > 0
            ? improvements
            : ['अब यो कार्यप्रवाहलाई वास्तविक कक्षा वा कार्यमा लागू गर्न सकिन्छ।'],
        nextStep: isExact
          ? 'तपाईँ अर्को अभ्यासमा जान वा Practice चरण पुष्टि गर्न सक्नुहुन्छ।'
          : 'संकेत पढेर चरणहरू माथि/तल सार्नुहोस् र पुनः जाँच गर्नुहोस्।',
      };
    }

    case 'reflection': {
      const learned = (payload.reflectionLearned ?? '').trim();
      const applyPlan = (payload.reflectionApply ?? '').trim();
      const hasLearned = learned.length >= 10;
      const hasApply = applyPlan.length >= 10;

      const strengths: string[] = [];
      if (hasLearned) {
        strengths.push('तपाईँले आजको पाठबाट सिकेको मुख्य कुरा स्पष्ट शब्दमा टिप्नुभएको छ।');
      }
      if (hasApply) {
        strengths.push('आफ्नै अध्ययन वा कक्षामा लागू गर्ने व्यावहारिक योजना लेख्नुभएको छ।');
      }

      const improvements: string[] = [];
      if (!hasLearned) {
        improvements.push('पहिलो खण्डमा कम्तीमा १–२ वाक्यमा आफूले बुझेको मुख्य बुँदा लेख्नुहोस्।');
      }
      if (!hasApply) {
        improvements.push('दोस्रो खण्डमा आगामी हप्ता कसरी प्रयोग गर्ने ठोस योजना थप्नुहोस्।');
      }

      const isStrong = hasLearned && hasApply;
      return {
        status: isStrong ? 'strong' : 'needs_polish',
        headline: isStrong
          ? 'तपाईँको सिकाइ चिन्तन सुरक्षित गरियो!'
          : 'चिन्तन सुरु भयो — दुवै खण्ड अलिकति विस्तार गर्नुहोस्।',
        strengths:
          strengths.length > 0 ? strengths : ['निजी सिकाइ चिन्तन सुरु गर्नुभएको छ।'],
        improvements:
          improvements.length > 0
            ? improvements
            : ['चाहनुभएमा तलको बटनबाट यसको सार अध्ययन नोट्समा थप्न सक्नुहुन्छ।'],
        nextStep:
          activity.privacyNote ??
          'तपाईँको चिन्तन तपाईँको खातामा मात्र निजी रहन्छ।',
      };
    }
  }
}
