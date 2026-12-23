import type { PrototypeQuizQuestion } from './quizPrototypeData';

/**
 * Curated Multiple Select (3 per module = 18 active) and Scenario (3 per module = 18 active)
 * questions across the 6 active Advanced modules (01–06).
 * Hidden modules (old Module 03: RAG and old Module 08: AI Automation) are excluded
 * from the exported active array and remaining modules are sequentially remapped.
 */
const RAW_ADVANCED_CURATED_MULTI_AND_SCENARIO: PrototypeQuizQuestion[] = [
  // ===========================================================================
  // MODULE 0: Critical Thinking in the AI Era
  // ===========================================================================
  {
    id: 'adv-m0-mix-ms1',
    levelId: 'advanced',
    moduleIndex: 0,
    moduleTitle: 'Module 01: Critical Thinking in the AI Era',
    lessonRef: 'तथ्य जाँच, पूर्वाग्रह र समालोचनात्मक सोच',
    type: 'multiple_select',
    difficulty: 'medium',
    prompt:
      'AI ले तयार पारेको शैक्षिक सामग्री कक्षामा प्रयोग गर्नुअघि शिक्षकले कुन-कुन पक्ष अनिवार्य जाँच गर्नुपर्छ? (उपयुक्त सबै विकल्प छान्नुहोस्)',
    options: [
      'तथ्य र मितिहरू आधिकारिक पाठ्यपुस्तक वा विश्वसनीय स्रोतसँग मिल्छन् कि मिल्दैनन्',
      'सामग्रीमा लैङ्गिक, क्षेत्रीय वा भाषिक पूर्वाग्रह (Bias) छ कि छैन',
      'AI ले उत्तर कति छिटो टाइप गर्‍यो भन्ने समय रेकर्ड',
      'नेपाली सन्दर्भ र विद्यार्थीको उमेर/कक्षा स्तरअनुसार भाषा उपयुक्त छ कि छैन',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 3],
    explanation:
      'AI उत्तरको गतिले शुद्धताको ग्यारेन्टी गर्दैन; शिक्षकले तथ्य सटीकता, पूर्वाग्रह र स्थानीय कक्षा स्तरको उपयुक्तता जाँच्नुपर्छ।',
    explanationEn:
      'Teachers must verify factual accuracy against trusted sources, inspect for bias, and confirm local curriculum/grade appropriateness rather than judging by generation speed.',
  },
  {
    id: 'adv-m0-mix-ms2',
    levelId: 'advanced',
    moduleIndex: 0,
    moduleTitle: 'Module 01: Critical Thinking in the AI Era',
    lessonRef: 'AI को सीमा र Hallucination पहिचान',
    type: 'multiple_select',
    difficulty: 'challenging',
    prompt:
      'AI उपकरणमा देखिने "Hallucination" (कल्पनात्मक त्रुटि) का कुन-कुन लक्षण सही हुन्? (सही विकल्पहरू छान्नुहोस्)',
    options: [
      'अस्तित्वमै नभएका पुस्तक, लेख वा अनुसन्धान उद्धरण (Citation) बनाइदिनु',
      'अनिश्चित हुँदा पनि अत्यन्त आत्मविश्वासपूर्ण शैलीमा गलत तथ्य प्रस्तुत गर्नु',
      'कुनै पनि प्रश्न सोध्दा सधैँ खाली स्क्रिन देखाउनु',
      'स्थानीय नेपालका कानुन वा पाठ्यक्रम मिति अनुमान गरेर गलत लेख्नु',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 3],
    explanation:
      'AI ले भाषाको ढाँचा मिलाएर नभएको सन्दर्भ वा गलत तथ्य आत्मविश्वासका साथ दिन सक्छ, त्यसैले उद्धरण र मिति सधैँ प्रमाणित गर्नुपर्छ।',
    explanationEn:
      'Hallucinations appear as fabricated citations, confident-sounding inaccuracies, and guessed local dates/facts rather than blank screens.',
  },
  {
    id: 'adv-m0-mix-ms3',
    levelId: 'advanced',
    moduleIndex: 0,
    moduleTitle: 'Module 01: Critical Thinking in the AI Era',
    lessonRef: 'जिम्मेवार र नैतिक AI प्रयोग',
    type: 'multiple_select',
    difficulty: 'easy',
    prompt:
      'विद्यालयमा AI प्रयोग गर्दा गोपनीयता र नैतिकता जोगाउन कुन-कुन अभ्यास अपनाउनुपर्छ?',
    options: [
      'विद्यार्थीको वास्तविक नाम, ठेगाना वा परीक्षा अङ्क सार्वजनिक AI च्याटमा नराख्नु',
      'कुन सामग्री AI को सहयोगमा तयार पारिएको हो भन्ने पारदर्शी जानकारी दिनु',
      'संवेदनशील प्रशासनिक निर्णय पूर्णतः AI लाई नै सुम्पिनु',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1],
    explanation:
      'विद्यार्थीको व्यक्तिगत विवरण (PII) गोप्य राख्ने र AI सहायता पारदर्शी रूपमा खुलाउने अभ्यास नै नैतिक शैक्षिक प्रयोग हो।',
    explanationEn:
      'Protecting student PII and maintaining transparency about AI assistance are essential ethical practices; high-stakes decisions always remain human-led.',
  },
  {
    id: 'adv-m0-mix-sc1',
    levelId: 'advanced',
    moduleIndex: 0,
    moduleTitle: 'Module 01: Critical Thinking in the AI Era',
    lessonRef: 'परिस्थिति आधारित निर्णय · तथ्य जाँच',
    type: 'scenario',
    difficulty: 'medium',
    scenarioContext:
      'कक्षा ९ को सामाजिक अध्ययन पढाउन AI ले बनाएको नोटमा नेपालको एक ऐतिहासिक घटनाको मिति पाठ्यपुस्तकभन्दा फरक देखियो र एउटा अनलाइन जर्नलको नाम पनि उद्धृत गरिएको छ।',
    prompt: 'शिक्षकका रूपमा तपाईँको पहिलो र सबैभन्दा उपयुक्त कदम कुन हुन्छ?',
    options: [
      'AI ले जर्नलको नाम दिएकाले नोट जस्ताको तस्तै कक्षामा बाँड्नु',
      'नोटमा भएका अन्य अनुच्छेद पनि नपढी पूरै AI उपकरण प्रयोग बन्द गर्नु',
      'आधिकारिक पाठ्यक्रम विकास केन्द्र (CDC) को पाठ्यपुस्तक वा प्रमाणित स्रोतबाट मिति र जर्नल जाँची सच्याएर मात्र प्रयोग गर्नु',
      'विद्यार्थीलाई नै कुन सही होला भनी अनुमान गर्न लगाउनु',
    ],
    correctOptionIndex: 2,
    explanation:
      'AI ले कहिलेकाहीँ नक्कली उद्धरण र गलत मिति दिन सक्छ; आधिकारिक पाठ्यपुस्तक र प्रमाणित स्रोतबाट जाँचेर सच्याएपछि मात्र कक्षामा प्रयोग गर्नुपर्छ।',
    explanationEn:
      'Cross-checking dates and citations against the official CDC textbook or verified primary sources catches AI hallucinations safely.',
  },
  {
    id: 'adv-m0-mix-sc2',
    levelId: 'advanced',
    moduleIndex: 0,
    moduleTitle: 'Module 01: Critical Thinking in the AI Era',
    lessonRef: 'परिस्थिति आधारित निर्णय · मानवीय विवेक',
    type: 'scenario',
    difficulty: 'challenging',
    scenarioContext:
      'तपाईँले तयार पारेको निबन्ध मूल्याङ्कनमा एउटा AI Detector टुलले एक मेहनती विद्यार्थीको हस्तलिखित निबन्धको टाइपिङ प्रतिलिपिमा "८५% AI-generated" देखायो।',
    prompt: 'यस अवस्थामा निष्पक्ष शिक्षकले के गर्नु सबैभन्दा उचित हुन्छ?',
    options: [
      'AI Detector को रिपोर्टकै आधारमा तुरुन्तै शून्य अङ्क दिनु',
      'कक्षाका सबै विद्यार्थीसामु गाली गरी अनुशासन कारबाही गर्नु',
      'AI Detector हरूमा False Positive हुन सक्ने बुझी विद्यार्थीको मस्यौदा प्रक्रिया र विषयगत बुझाइ प्रत्यक्ष संवादमार्फत जाँच्नु',
      'त्यस विद्यार्थीको सबै अघिल्ला परीक्षा रद्द गर्नु',
    ],
    correctOptionIndex: 2,
    explanation:
      'AI Detector शतप्रतिशत सटीक हुँदैनन् (False Positive आउन सक्छ); मानवीय विवेक र विद्यार्थीसँगको रचनात्मक संवादबाट मात्र निष्पक्ष मूल्याङ्कन हुन्छ।',
    explanationEn:
      'AI detectors frequently produce false positives; teachers should review drafts and hold a supportive conversation instead of penalizing automatically.',
  },
  {
    id: 'adv-m0-mix-sc3',
    levelId: 'advanced',
    moduleIndex: 0,
    moduleTitle: 'Module 01: Critical Thinking in the AI Era',
    lessonRef: 'परिस्थिति आधारित निर्णय · समालोचनात्मक शिक्षण',
    type: 'scenario',
    difficulty: 'easy',
    scenarioContext:
      'कक्षा १० का विद्यार्थीहरू गृहकार्यमा AI बाट सीधै उत्तर कपी गरेर ल्याइरहेका छन्, जसले गर्दा तिनको आफ्नै विश्लेषण क्षमता घटिरहेको छ।',
    prompt: 'विद्यार्थीमा समालोचनात्मक सोच (Critical Thinking) विकास गर्न कुन रणनीति प्रभावकारी हुन्छ?',
    options: [
      'गृहकार्यमा प्रश्नका साथसाथै आफ्नो तर्क, स्थानीय उदाहरण र स्रोत प्रमाणिकरण अनिवार्य राख्ने',
      'विद्यार्थीलाई कम्प्युटर र इन्टरनेट पूर्णतः निषेध गर्ने',
      'AI ले लेखेको उत्तरलाई नै सधैँ पूर्ण अङ्क दिने',
      'गृहकार्य दिनै छोड्ने',
    ],
    correctOptionIndex: 0,
    explanation:
      'स्थानीय उदाहरण, व्यक्तिगत तर्क र स्रोत प्रमाणिकरण माग्ने कार्यले विद्यार्थीलाई AI बाट कपी नगरी सोच्न प्रेरित गर्छ।',
    explanationEn:
      'Requiring personal reasoning, local context examples, and source verification promotes genuine critical thinking over blind copy-pasting.',
  },

  // ===========================================================================
  // MODULE 1: NotebookLM for Teachers
  // ===========================================================================
  {
    id: 'adv-m1-mix-ms1',
    levelId: 'advanced',
    moduleIndex: 1,
    moduleTitle: 'Module 02: NotebookLM for Teachers',
    lessonRef: 'NotebookLM स्रोत व्यवस्थापन र कार्यप्रणाली',
    type: 'multiple_select',
    difficulty: 'easy',
    prompt:
      'Google NotebookLM मा शिक्षकले कुन-कुन शैक्षिक सामग्री स्रोत (Source) का रूपमा अपलोड गरी व्यवस्थित गर्न सक्छन्?',
    options: [
      'पाठ्यक्रम तथा पाठ्यपुस्तकका PDF फाइलहरू',
      'शिक्षकले Google Docs मा बनाएका पाठ नोट्स',
      'विद्यालयको वाइफाइ राउटरको पासवर्ड र विद्यार्थीको बैंक खाता',
      'शैक्षिक वेब लेख वा YouTube व्याख्यान लिङ्कहरू',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 3],
    explanation:
      'NotebookLM मा PDF, Google Docs र शैक्षिक वेब/भिडियो स्रोतहरू राखेर सिकाइ मार्गदर्शिका बनाउन सकिन्छ; गोप्य पासवर्ड वा वित्तीय डेटा कहिल्यै अपलोड गर्नु हुँदैन।',
    explanationEn:
      'NotebookLM works best with curriculum PDFs, Google Docs, and educational web/video sources—never private passwords or banking details.',
  },
  {
    id: 'adv-m1-mix-ms2',
    levelId: 'advanced',
    moduleIndex: 1,
    moduleTitle: 'Module 02: NotebookLM for Teachers',
    lessonRef: 'Source-grounded उत्तर र उद्धरण',
    type: 'multiple_select',
    difficulty: 'medium',
    prompt:
      'NotebookLM प्रयोग गर्दा "Source-grounded" (स्रोतमा आधारित) उत्तरको मुख्य फाइदा के-के हुन्?',
    options: [
      'उत्तरसँगै कुन स्रोतको कुन भागबाट लिइएको हो भन्ने क्लिक गर्न मिल्ने उद्धरण (Citation) देखिन्छ',
      'शिक्षकले अपलोड गरेको आधिकारिक पाठ्यक्रमभन्दा बाहिरको भ्रामक अनुमान घट्छ',
      'शिक्षकले स्रोत सामग्री कहिल्यै पढ्नु नपर्ने गरी सबै परीक्षा स्वतः जाँचिन्छ',
      'विभिन्न एकाइ र सन्दर्भ फाइलबीचको तुलना र सारांश तुरुन्तै निकाल्न सकिन्छ',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 3],
    explanation:
      'Source-grounded उत्तरले उद्धरणसहित पाठ्यक्रममा सीमित उत्तर दिन्छ र बहु-स्रोत सारांश बनाउँछ, तर शिक्षकको समीक्षा आवश्यक नै रहन्छ।',
    explanationEn:
      'Source-grounded responses provide inline citations, reduce out-of-syllabus hallucinations, and synthesize across uploaded files.',
  },
  {
    id: 'adv-m1-mix-ms3',
    levelId: 'advanced',
    moduleIndex: 1,
    moduleTitle: 'Module 02: NotebookLM for Teachers',
    lessonRef: 'Learning Guides र अध्ययन नोट्स',
    type: 'multiple_select',
    difficulty: 'medium',
    prompt:
      'अपलोड गरिएका पाठहरूबाट NotebookLM को सहायताले शिक्षकले कक्षाको लागि के-के तयार गर्न सक्छन्?',
    options: [
      'मुख्य शब्दकोश (Glossary) र पाठ सारांश नोट्स',
      'अभ्यास प्रश्नहरू र Study Guide मार्गदर्शिका',
      'Audio Overview मार्फत सुन्न मिल्ने पाठ पुनरावलोकन सारांश',
      'विद्यार्थीको शारीरिक स्वास्थ्य प्रमाणपत्र',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 2],
    explanation:
      'NotebookLM ले अपलोड गरिएका पाठबाट Study Guide, शब्दावली, अभ्यास प्रश्न र Audio Overview तयार गर्न मद्दत गर्छ।',
    explanationEn:
      'NotebookLM generates glossaries, study guides, practice questions, and Audio Overviews grounded in teacher-provided materials.',
  },
  {
    id: 'adv-m1-mix-sc1',
    levelId: 'advanced',
    moduleIndex: 1,
    moduleTitle: 'Module 02: NotebookLM for Teachers',
    lessonRef: 'परिस्थिति आधारित निर्णय · NotebookLM उद्धरण',
    type: 'scenario',
    difficulty: 'medium',
    scenarioContext:
      'तपाईँले विज्ञानको ३ वटा अध्यायको PDF NotebookLM मा अपलोड गरी सारांश निकाल्नुभयो। एउटा बुँदामा "यो प्रक्रिया केवल उच्च तापक्रममा मात्र हुन्छ" लेखिएको छ, तर तपाईँलाई शंका लाग्यो।',
    prompt: 'NotebookLM भित्र त्यो बुँदा तुरुन्तै प्रमाणित गर्ने सबैभन्दा सही तरिका कुन हो?',
    options: [
      'त्यो बुँदालाई बिना जाँच मेटाइदिने',
      'वाक्यसँगै देखिएको सङ्ख्यात्मक उद्धरण (Citation chip) मा क्लिक गरी मूल PDF खण्ड प्रत्यक्ष पढ्ने',
      'अर्को छुट्टै मनोरञ्जन वेबसाइटमा खोज्ने',
      'स्रोत नै नहेरी त्यो वाक्य कण्ठ गर्न लगाउने',
    ],
    correctOptionIndex: 1,
    explanation:
      'NotebookLM को Citation मा क्लिक गर्दा मूल अपलोड गरिएको पृष्ठको ठीक खण्ड खुल्छ, जसबाट तुरुन्तै तथ्य प्रमाणित गर्न सकिन्छ।',
    explanationEn:
      'Clicking the inline citation jumps directly to the exact passage inside the uploaded PDF so you can verify context immediately.',
  },
  {
    id: 'adv-m1-mix-sc2',
    levelId: 'advanced',
    moduleIndex: 1,
    moduleTitle: 'Module 02: NotebookLM for Teachers',
    lessonRef: 'परिस्थिति आधारित निर्णय · सन्दर्भ संगठन',
    type: 'scenario',
    difficulty: 'easy',
    scenarioContext:
      'एक विद्यालयमा विज्ञान, नेपाली र गणित तीनै विषय पढाउने शिक्षकले एउटै NotebookLM नोटबुकमा सबै विषयका २० वटा फाइल मिसाएर राखेका छन्, जसले उत्तरहरू आपसमा मिसिन थाले।',
    prompt: 'स्रोत र उत्तर सफा र विषय-केन्द्रित राख्न के गर्नुपर्छ?',
    options: [
      'प्रत्येक विषय वा एकाइका लागि छुट्टाछुट्टै Notebook बनाएर सम्बन्धित स्रोत मात्र राख्ने',
      'सबै फाइल मेटाएर एउटै वाक्य मात्र राख्ने',
      'स्रोत नै नराखी प्रश्न सोध्ने',
      'उत्तरमा आएका विषय आफैँ हातले काट्ने',
    ],
    correctOptionIndex: 0,
    explanation:
      'विषय वा एकाइअनुसार छुट्टाछुट्टै Notebook बनाउँदा सन्दर्भ स्पष्ट रहन्छ र उत्तरहरू अन्य विषयसँग मिसिँदैनन्।',
    explanationEn:
      'Organizing separate notebooks per subject or unit keeps retrieval focused and avoids cross-topic mixing.',
  },
  {
    id: 'adv-m1-mix-sc3',
    levelId: 'advanced',
    moduleIndex: 1,
    moduleTitle: 'Module 02: NotebookLM for Teachers',
    lessonRef: 'परिस्थिति आधारित निर्णय · विद्यार्थी नोट्स',
    type: 'scenario',
    difficulty: 'challenging',
    scenarioContext:
      'परीक्षा नजिकिँदै गर्दा कक्षा १० का कमजोर र मध्यम विद्यार्थीहरूलाई ४ वटा लामा अध्याय सहज रूपमा दोहोर्‍याउन सघाउनुपर्नेछ।',
    prompt: 'NotebookLM को उपयोग गरी सबैभन्दा प्रभावकारी पुनरावलोकन सामग्री कसरी तयार पार्नुहुन्छ?',
    options: [
      'स्रोतका मूल PDF का पाना जस्ताको तस्तै ५० पाना प्रिन्ट गरेर दिने',
      '४ वटै अध्यायका मुख्य अवधारणा, सजिलो नेपाली सारांश र स्व-जाँच प्रश्न समेटिएको Study Guide तयार गरी शिक्षकले समीक्षा गरेर वितरण गर्ने',
      'केवल शीर्षक मात्र लेखेर दिने',
      'अभ्यास प्रश्नबिनै कठिन प्राविधिक शब्दहरूको सूची मात्र दिने',
    ],
    correctOptionIndex: 1,
    explanation:
      'स्रोतमा आधारित सारांश, मुख्य बुँदा र स्व-जाँच प्रश्नसहितको Study Guide लाई शिक्षकले जाँचेर दिँदा विद्यार्थीको पुनरावलोकन सहज हुन्छ।',
    explanationEn:
      'Generating a teacher-reviewed study guide with plain summaries, key terms, and self-check questions helps learners revise effectively.',
  },

  // ===========================================================================
  // MODULE 2: RAG and Educational Knowledge Systems
  // ===========================================================================
  {
    id: 'adv-m2-mix-ms1',
    levelId: 'advanced',
    moduleIndex: 2,
    moduleTitle: 'Module 03: RAG and Educational Knowledge Systems',
    lessonRef: 'RAG को संरचना र कार्यप्रणाली',
    type: 'multiple_select',
    difficulty: 'medium',
    prompt:
      'RAG (Retrieval-Augmented Generation) प्रणालीका मुख्य चरणहरू कुन-कुन हुन्? (क्रमशः संलग्न सही चरणहरू छान्नुहोस्)',
    options: [
      'पाठ्यपुस्तक वा कागजातलाई साना खण्ड (Chunks) मा विभाजन गरी Knowledge Base मा सङ्ग्रह गर्नु',
      'प्रयोगकर्ताको प्रश्नसँग मिल्दो सान्दर्भिक खण्ड खोजेर (Retrieve) निकाल्नु',
      'खोजिएका सान्दर्भिक खण्डको सन्दर्भ (Context) का आधारमा AI बाट उत्तर तयार (Generate) गर्नु',
      'इन्टरनेटका सबै सामाजिक सञ्जाल पोस्ट बिना छानबिन उत्तरमा जोड्नु',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 2],
    explanation:
      'RAG ले कागजात अनुक्रमण (Indexing/Chunking), सान्दर्भिक खण्ड खोजी (Retrieval) र त्यसै सन्दर्भमा उत्तर निर्माण (Generation) गरी ३ मुख्य चरणमा काम गर्छ।',
    explanationEn:
      'RAG combines chunk indexing in a knowledge base, retrieving relevant passages, and generating grounded answers from that context.',
  },
  {
    id: 'adv-m2-mix-ms2',
    levelId: 'advanced',
    moduleIndex: 2,
    moduleTitle: 'Module 03: RAG and Educational Knowledge Systems',
    lessonRef: 'शैक्षिक Knowledge Base गुणस्तर',
    type: 'multiple_select',
    difficulty: 'challenging',
    prompt:
      'विद्यालयको शैक्षिक Knowledge Assistant भरपर्दो बनाउन Knowledge Base मा कस्ता सुधार आवश्यक हुन्छन्?',
    options: [
      'पुराना र खारेज भएका पाठ्यक्रम फाइल हटाई अद्यावधिक संस्करण मात्र राख्नु',
      'प्रत्येक दस्तावेजमा कक्षा, विषय र अध्यायको स्पष्ट नाम/मेटाडेटा राख्नु',
      'उत्तरमा स्रोत दस्तावेजको नाम र पृष्ठ नम्बर अनिवार्य देखाउनु',
      'स्क्यान गरिएका नबुझिने धमिलो फोटो बिना OCR अपलोड गर्नु',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 2],
    explanation:
      'अद्यावधिक स्रोत, स्पष्ट मेटाडेटा र पृष्ठ उद्धरणले Retrieval गुणस्तर बढाउँछ; नपढिने धमिलो स्क्यान फाइलले खोजी असफल बनाउँछ।',
    explanationEn:
      'Keeping documents up to date, adding clear metadata, and showing page citations improve RAG reliability; unreadable scans hurt retrieval.',
  },
  {
    id: 'adv-m2-mix-ms3',
    levelId: 'advanced',
    moduleIndex: 2,
    moduleTitle: 'Module 03: RAG and Educational Knowledge Systems',
    lessonRef: 'RAG उद्धरण प्रमाणिकरण',
    type: 'multiple_select',
    difficulty: 'easy',
    prompt:
      'शिक्षकले RAG सहायकले दिएको उत्तर प्रमाणिकरण गर्दा कुन-कुन कुरा जाँच्नुपर्छ?',
    options: [
      'उत्तरले देखाएको उद्धृत खण्ड र उत्पन्न उत्तरको अर्थ एउटै छ कि छैन',
      'स्रोतमा नभएको कुरा AI ले बाहिरबाट थपेको त छैन',
      'सिस्टमको रङ निलो छ कि हरियो छ',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1],
    explanation:
      'Retrieval सही भए पनि Generation चरणमा अर्थ मोडियो कि वा स्रोतबाहिरको कुरा थपियो कि भनेर जाँच्नु आवश्यक हुन्छ।',
    explanationEn:
      'Verification ensures the generated answer accurately reflects the retrieved passages without inventing unsupported claims.',
  },
  {
    id: 'adv-m2-mix-sc1',
    levelId: 'advanced',
    moduleIndex: 2,
    moduleTitle: 'Module 03: RAG and Educational Knowledge Systems',
    lessonRef: 'परिस्थिति आधारित निर्णय · RAG खोजी त्रुटि',
    type: 'scenario',
    difficulty: 'challenging',
    scenarioContext:
      'विद्यालयले बनाएको Knowledge Assistant मा विद्यार्थीले "कक्षा ८ को परीक्षा पास हुने नियम के छ?" भनी सोध्दा प्रणालीले २ वर्ष पुरानो निलम्बित नियमावलीबाट उत्तर देखायो।',
    prompt: 'यो समस्याको मूल कारण र सही समाधान के हो?',
    options: [
      'AI मोडेलको फन्ट साइज परिवर्तन गर्ने',
      'Knowledge Base मा पुरानो नियमावली फाइल बाँकी रहेकाले गलत खण्ड Retrieve भयो; पुरानो फाइल हटाई नयाँ लागू नियमावली मात्र राख्ने',
      'विद्यार्थीलाई नियम नै नसोध्न भन्ने',
      'उत्तरमा उद्धरण देखाउन बन्द गर्ने',
    ],
    correctOptionIndex: 1,
    explanation:
      'RAG प्रणालीले Knowledge Base मा जे उपलब्ध छ त्यही खोजेर उत्तर दिन्छ ("Garbage in, garbage out"); पुरानो दस्तावेज हटाई अद्यावधिक फाइल राख्दा समस्या समाधान हुन्छ।',
    explanationEn:
      'RAG retrieves directly from the stored index; removing superseded policy documents and indexing only the current policy resolves stale answers.',
  },
  {
    id: 'adv-m2-mix-sc2',
    levelId: 'advanced',
    moduleIndex: 2,
    moduleTitle: 'Module 03: RAG and Educational Knowledge Systems',
    lessonRef: 'परिस्थिति आधारित निर्णय · उद्धरण नदेखिनु',
    type: 'scenario',
    difficulty: 'medium',
    scenarioContext:
      'प्रधानाध्यापकले विद्यालयको छात्रवृत्ति नियमबारे सोध्दा RAG सहायकले "उपलब्ध दस्तावेजमा यो जानकारी भेटिएन" भनी उत्तर दियो, जबकि प्रधानाध्यापकलाई नियम छ जस्तो लाग्छ।',
    prompt: 'सहायकले अनुमान नगरी "जानकारी भेटिएन" भन्नुको अर्थ र अर्को कदम के हो?',
    options: [
      'अनुमानित गलत उत्तर नदिनु राम्रो सुरक्षा हो; अब छात्रवृत्ति नियमको PDF Knowledge Base मा अपलोड वा OCR भएको छ कि भनी जाँच्ने',
      'प्रणाली बिग्रिएकाले तुरुन्तै डिलिट गर्ने',
      'AI लाई "जे मन लाग्छ उत्तर देऊ" भनी आदेश दिने',
      'प्रयोगकर्ताको खाता बन्द गर्ने',
    ],
    correctOptionIndex: 0,
    explanation:
      'स्रोतमा नभेटिँदा इमानदारीपूर्वक "भेटिएन" भन्नु सुरक्षित RAG डिजाइन हो; त्यसपछि सम्बन्धित फाइल अपलोड र पठनीय छ कि भनी जाँच्नुपर्छ।',
    explanationEn:
      'Refusing to guess when context is missing prevents hallucinations; check whether the scholarship document is indexed and readable.',
  },
  {
    id: 'adv-m2-mix-sc3',
    levelId: 'advanced',
    moduleIndex: 2,
    moduleTitle: 'Module 03: RAG and Educational Knowledge Systems',
    lessonRef: 'परिस्थिति आधारित निर्णय · सरल Knowledge Assistant',
    type: 'scenario',
    difficulty: 'easy',
    scenarioContext:
      'एउटा ग्रामीण विद्यालयले विद्यार्थीलाई स्थानीय कृषि र विज्ञान परियोजनामा सघाउन विद्यालयकै पुस्तकालयका २० वटा पठनीय PDF मा आधारित सहायक बनाउन चाहन्छ।',
    prompt: 'कुन दृष्टिकोण सबैभन्दा कम खर्चिलो, छिटो र सुरक्षित हुन्छ?',
    options: [
      'शून्यबाट करोडौँ खर्च गरी आफ्नै विशाल AI मोडेल (LLM) तालिम गर्ने',
      'NotebookLM वा स्रोत-आधारित RAG कार्यप्रवाहमा ती २० वटा प्रमाणित PDF जोडी उद्धरणसहितको Knowledge Assistant बनाउने',
      'पुस्तकालयका सबै किताब अनलाइनमा खुला पोस्ट गर्ने',
      'प्रत्येक प्रश्नको उत्तर शिक्षकले फोनबाट टाइप गरी पठाउने',
    ],
    correctOptionIndex: 1,
    explanation:
      'आफ्नै LLM बनाउनुभन्दा प्रमाणित PDF हरूलाई RAG / NotebookLM मा जोड्दा छिटो, किफायती र उद्धरणसहितको सुरक्षित सहायक बन्छ।',
    explanationEn:
      'Connecting verified PDFs to a RAG/NotebookLM workflow is far faster, more affordable, and citation-grounded than training a custom LLM.',
  },

  // ===========================================================================
  // MODULE 3: AI-Powered Lesson Planning
  // ===========================================================================
  {
    id: 'adv-m3-mix-ms1',
    levelId: 'advanced',
    moduleIndex: 3,
    moduleTitle: 'Module 04: AI-Powered Lesson Planning',
    lessonRef: 'पाठ योजनाका मुख्य अङ्ग र तालमेल',
    type: 'multiple_select',
    difficulty: 'easy',
    prompt:
      'प्रभावकारी पाठ योजना (Lesson Plan) मा कुन-कुन मुख्य घटकबीच स्पष्ट तालमेल (Alignment) हुनुपर्छ?',
    options: [
      'मापनयोग्य सिकाइ उद्देश्य (Learning Objectives)',
      'कक्षा शिक्षण तथा विद्यार्थी सहभागिता गतिविधि (Activities)',
      'उद्देश्य पूरा भयो कि भएन जाँच्ने मूल्याङ्कन (Assessment)',
      'विद्यालय भवनको रङ र खेलकुद पोसाकको मूल्य',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 2],
    explanation:
      'प्रभावकारी पाठ योजनामा सिकाइ उद्देश्य, शिक्षण-सिकाइ गतिविधि र मूल्याङ्कन एउटै लक्ष्यमा सिधा जोडिएका हुन्छन्।',
    explanationEn:
      'Backward/aligned lesson planning connects measurable learning objectives, classroom activities, and formative/summative assessment.',
  },
  {
    id: 'adv-m3-mix-ms2',
    levelId: 'advanced',
    moduleIndex: 3,
    moduleTitle: 'Module 04: AI-Powered Lesson Planning',
    lessonRef: 'विभेदित सिकाइ (Differentiated Instruction)',
    type: 'multiple_select',
    difficulty: 'medium',
    prompt:
      'एउटै कक्षामा फरक-फरक सिकाइ गति भएका विद्यार्थीका लागि AI मार्फत पाठ योजना बनाउँदा के-के समावेश गर्न सकिन्छ?',
    options: [
      'कमजोर विद्यार्थीका लागि सरल उदाहरण र चरणबद्ध सहारा (Scaffolding)',
      'मध्यम स्तरका लागि समूह छलफल र निर्देशित अभ्यास',
      'छिटो सिक्ने विद्यार्थीका लागि अतिरिक्त चुनौतीपूर्ण खोज कार्य (Extension Task)',
      'सबै विद्यार्थीलाई एउटै कठिन गृहकार्य दिएर कमजोरलाई कक्षाबाहिर राख्ने योजना',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 2],
    explanation:
      'विभेदित सिकाइ (Differentiation) ले एउटै उद्देश्यअन्तर्गत विभिन्न स्तरका विद्यार्थीलाई उपयुक्त सहारा र चुनौती प्रदान गर्छ।',
    explanationEn:
      'Differentiated instruction supports learners at every level through scaffolding, guided practice, and extension challenges.',
  },
  {
    id: 'adv-m3-mix-ms3',
    levelId: 'advanced',
    moduleIndex: 3,
    moduleTitle: 'Module 04: AI-Powered Lesson Planning',
    lessonRef: 'AI पाठ योजना समीक्षा र सुधार',
    type: 'multiple_select',
    difficulty: 'medium',
    prompt:
      'AI ले बनाएको ४५ मिनेटको पाठ योजना समीक्षा गर्दा शिक्षकले के-के परिमार्जन गर्नुपर्छ?',
    options: [
      'समय विभाजन (Time budgeting) वास्तविक ४५ मिनेटको घण्टीभित्र अटाउँछ कि अटाउँदैन जाँच्ने',
      'कक्षामा उपलब्ध स्थानीय सामग्री (चक, बोर्ड, पात, ढुङ्गा आदि) अनुसार गतिविधि ढाल्ने',
      'नेपाली विद्यार्थीका लागि अपरिचित विदेशी उदाहरणलाई स्थानीय उदाहरणले प्रतिस्थापन गर्ने',
      'सबै प्रश्न अङ्ग्रेजीमा मात्र राखेर कक्षाको स्तर बेवास्ता गर्ने',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 2],
    explanation:
      'समय सीमा, स्थानीय सामग्री उपलब्धता र सांस्कृतिक सन्दर्भअनुसार पाठ योजना परिमार्जन गर्नु शिक्षकको प्रमुख भूमिका हो।',
    explanationEn:
      'Teachers should adjust timing to fit class periods, adapt activities to available classroom resources, and localize examples.',
  },
  {
    id: 'adv-m3-mix-sc1',
    levelId: 'advanced',
    moduleIndex: 3,
    moduleTitle: 'Module 04: AI-Powered Lesson Planning',
    lessonRef: 'परिस्थिति आधारित निर्णय · स्रोत अनुकूलन',
    type: 'scenario',
    difficulty: 'medium',
    scenarioContext:
      'AI ले कक्षा ७ को विज्ञान पाठ योजनामा "प्रत्येक विद्यार्थीलाई ट्याब्लेट र VR हेडसेट दिएर प्रयोग गराउने" गतिविधि सुझायो, तर तपाईँको विद्यालयमा केवल कालोपाटी, चक र साधारण प्रयोग सामग्री मात्र छन्।',
    prompt: 'तपाईँले AI सँग पाठ योजना कसरी सुधार (Iterate) गर्नुहुन्छ?',
    options: [
      'पाठ योजना नै नबनाई किताब मात्र पढाएर छोड्ने',
      'AI लाई "बिना ट्याब्लेट र कम खर्चमा कालोपाटी, कागज वा स्थानीय सामग्रीबाट गर्न मिल्ने व्यावहारिक ४५-मिनेट गतिविधि बनाऊ" भनी पुनः Prompt दिने',
      'प्रत्येक विद्यार्थीलाई घरबाट महंगा उपकरण किनेर ल्याउन अनिवार्य गर्ने',
      'कुनै गतिविधि नराखी पूरै ४५ मिनेट व्याख्यान मात्र दिने',
    ],
    correctOptionIndex: 1,
    explanation:
      'Prompt मा कक्षाको वास्तविक स्रोत-साधन र समयसीमा स्पष्ट उल्लेख गरी पुनः अनुरोध गर्दा स्थानीय स्तरमा लागू गर्न मिल्ने व्यावहारिक गतिविधि प्राप्त हुन्छ।',
    explanationEn:
      'Refining the prompt with local classroom constraints (chalkboard, low-cost materials, 45 minutes) produces realistic, actionable activities.',
  },
  {
    id: 'adv-m3-mix-sc2',
    levelId: 'advanced',
    moduleIndex: 3,
    moduleTitle: 'Module 04: AI-Powered Lesson Planning',
    lessonRef: 'परिस्थिति आधारित निर्णय · उद्देश्य-मूल्याङ्कन तालमेल',
    type: 'scenario',
    difficulty: 'challenging',
    scenarioContext:
      'एउटा पाठको सिकाइ उद्देश्य "विद्यार्थीले भिन्न संख्याको जोड दैनिक किनमेलमा प्रयोग गर्न सक्नेछन्" छ, तर AI ले अन्त्यमा केवल "भिन्नको परिभाषा कण्ठ लेख" भन्ने मूल्याङ्कन प्रश्न राख्यो।',
    prompt: 'पाठ योजनामा रहेको यो त्रुटि सच्याउन के गर्नुपर्छ?',
    options: [
      'परिभाषा कण्ठ नै पर्याप्त भएकाले यत्तिकै राख्ने',
      'मूल्याङ्कन खण्डलाई सिकाइ उद्देश्यसँग जोडेर तरकारी वा पसलको हिसाबसम्बन्धी व्यावहारिक समस्या समाधान प्रश्नमा बदल्ने',
      'सिकाइ उद्देश्य नै हटाउने',
      'अर्को पाठको प्रश्न कपी गरेर राख्ने',
    ],
    correctOptionIndex: 1,
    explanation:
      'मूल्याङ्कन सधैँ सिकाइ उद्देश्यको स्तरसँग मिल्नुपर्छ; व्यावहारिक प्रयोगको उद्देश्य जाँच्न वास्तविक जीवनको हिसाब नै सोध्नुपर्छ।',
    explanationEn:
      'Assessments must align with the stated objective; testing practical application requires a real-world shopping problem rather than rote definition.',
  },
  {
    id: 'adv-m3-mix-sc3',
    levelId: 'advanced',
    moduleIndex: 3,
    moduleTitle: 'Module 04: AI-Powered Lesson Planning',
    lessonRef: 'परिस्थिति आधारित निर्णय · विभेदित अभ्यास',
    type: 'scenario',
    difficulty: 'easy',
    scenarioContext:
      'नेपाली व्याकरणको "समास" पढाउँदा कक्षाका १० जना विद्यार्थी छिटो बुझ्छन् भने ८ जनालाई आधारभूत उदाहरणमै कठिनाइ भइरहेको छ।',
    prompt: 'पाठ योजनामा सबै विद्यार्थी समेट्न AI को सहयोगमा कुन व्यवस्था राख्नु उपयुक्त हुन्छ?',
    options: [
      'आधारभूत समूहका लागि चित्रसहितका सरल जोडी अभ्यास र छिटो सिक्ने समूहका लागि अनुच्छेदबाट समास पहिचान गर्ने चुनौती कार्य बनाउने',
      'केवल छिटो बुझ्ने विद्यार्थीलाई मात्र पढाउने',
      'कक्षाको गति शून्यमा झारेर अगाडि नबढ्ने',
      'कठिन स्तरको मात्र जाँच लिने',
    ],
    correctOptionIndex: 0,
    explanation:
      'तीन/दुई तहका विभेदित अभ्यास तयार पार्दा कमजोर विद्यार्थीले आधारभूत सहारा पाउँछन् र छिटो सिक्ने विद्यार्थी पनि सक्रिय रहन्छन्।',
    explanationEn:
      'Providing tiered exercises (guided visual pairs plus paragraph-level challenges) keeps both struggling and advanced learners engaged.',
  },

  // ===========================================================================
  // MODULE 4: AI for Slides and Presentations
  // ===========================================================================
  {
    id: 'adv-m4-mix-ms1',
    levelId: 'advanced',
    moduleIndex: 4,
    moduleTitle: 'Module 05: AI for Slides and Presentations',
    lessonRef: 'प्रभावकारी शैक्षिक स्लाइड डिजाइन',
    type: 'multiple_select',
    difficulty: 'easy',
    prompt:
      'कक्षाकोठामा प्रयोग गरिने प्रभावकारी शैक्षिक स्लाइड (Slides) का गुणहरू कुन-कुन हुन्?',
    options: [
      'प्रति स्लाइड १ मुख्य अवधारणा र ३–५ छोटा बुँदा (Bullet points) मात्र राख्नु',
      'टाढा पछाडि बस्ने विद्यार्थीले पनि पढ्न सक्ने ठूलो फन्ट र उच्च कन्ट्रास्ट प्रयोग गर्नु',
      'प्रत्येक स्लाइडमा पाठ बुझाउने सान्दर्भिक चित्र, तालिका वा आरेख जोड्नु',
      'पुस्तकको पूरै २ पाना सानो अक्षरमा कपी-पेस्ट गर्नु',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 2],
    explanation:
      'स्लाइडमा थोरै शब्द, ठूलो अक्षर, उच्च कन्ट्रास्ट र सान्दर्भिक दृश्य सामग्री राख्दा विद्यार्थीको ध्यान केन्द्रित हुन्छ।',
    explanationEn:
      'Effective teaching slides keep one key idea per slide, use large high-contrast type, and pair concepts with relevant visuals rather than dense walls of text.',
  },
  {
    id: 'adv-m4-mix-ms2',
    levelId: 'advanced',
    moduleIndex: 4,
    moduleTitle: 'Module 05: AI for Slides and Presentations',
    lessonRef: 'AI बाट Presentation रूपरेखा र Notes',
    type: 'multiple_select',
    difficulty: 'medium',
    prompt:
      'AI मार्फत शैक्षिक Presentation तयार गर्दा स्लाइडबाहेक अरू कुन उपयोगी सामग्री माग्न सकिन्छ?',
    options: [
      'शिक्षकले कक्षामा बोल्नका लागि विस्तृत Speaker Notes',
      'प्रत्येक प्रमुख खण्डपछि विद्यार्थीलाई सोध्ने १–२ अन्तरक्रियात्मक प्रश्न',
      'जटिल विषय बुझाउन मिल्ने दृश्य आरेख (Diagram) वा तुलना तालिकाको सुझाव',
      'अन्य विद्यालयको गोप्य परीक्षा प्रश्नपत्र',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 2],
    explanation:
      'Speaker Notes, कक्षा संवाद प्रश्न र दृश्य तुलना तालिका माग्दा स्लाइड मात्र होइन सम्पूर्ण कक्षा प्रस्तुति प्रभावकारी बन्छ।',
    explanationEn:
      'Asking AI for speaker notes, quick check-in questions, and visual/table ideas makes slides interactive while keeping slide text concise.',
  },
  {
    id: 'adv-m4-mix-ms3',
    levelId: 'advanced',
    moduleIndex: 4,
    moduleTitle: 'Module 05: AI for Slides and Presentations',
    lessonRef: 'प्रस्तुतीकरणको शुद्धता र कक्षा उपयुक्तता',
    type: 'multiple_select',
    difficulty: 'medium',
    prompt:
      'AI स्लाइड जेनेरेटरले बनाएको डेक कक्षामा देखाउनुअघि शिक्षकले के-के जाँच गर्नुपर्छ?',
    options: [
      'AI ले स्वतः राखेका चित्रहरू विषयवस्तु र तथ्यसँग मिल्छन् कि मिल्दैनन्',
      'देवनागरी/नेपाली युनिकोड शब्दहरू स्लाइडमा बिग्रिएका वा काटिएका त छैनन्',
      'सबै तथ्य, सूत्र र एकाइहरू पाठ्यक्रमअनुसार शुद्ध छन् कि छैनन्',
      'स्लाइडमा कतिवटा झिलिमिली एनिमेसन छन् भनी थप्ने',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 2],
    explanation:
      'प्रस्तुतीकरणअघि दृश्य सान्दर्भिकता, नेपाली अक्षर/लेआउट शुद्धता र विषयगत तथ्य जाँच्नु अनिवार्य हुन्छ; अनावश्यक झिलिमिलीले ध्यान भङ्ग गर्छ।',
    explanationEn:
      'Before presenting, verify visual accuracy, Devanagari rendering/layout, and curriculum facts; excessive animations distract learners.',
  },
  {
    id: 'adv-m4-mix-sc1',
    levelId: 'advanced',
    moduleIndex: 4,
    moduleTitle: 'Module 05: AI for Slides and Presentations',
    lessonRef: 'परिस्थिति आधारित निर्णय · स्लाइड भिडभाड सुधार',
    type: 'scenario',
    difficulty: 'easy',
    scenarioContext:
      'तपाईँले AI स्लाइड टुलबाट "जलचक्र (Water Cycle)" बारे स्लाइड बनाउँदा एउटा स्लाइडमै १२० शब्दको अनुच्छेद भरिएको आयो, जसलाई पछाडि बस्ने विद्यार्थीले पढ्न सकेनन्।',
    prompt: 'यो स्लाइडलाई कक्षा-मैत्री बनाउने उत्तम उपाय कुन हो?',
    options: [
      'स्लाइडको फन्ट अझै सानो बनाएर १२० शब्द नै अटाउने',
      'मुख्य ४ चरण (वाष्पीकरण, संघनन, वर्षा, सङ्ग्रह) छोटा ३–४ शब्दका बुँदा र चित्रमा राखी विस्तृत व्याख्या Speaker Notes मा सार्ने',
      'स्लाइड नै नदेखाई अध्यारो कोठामा व्याख्यान दिने',
      'प्रत्येक वाक्यलाई चम्किलो रातो रङमा राख्ने',
    ],
    correctOptionIndex: 1,
    explanation:
      'स्लाइडमा संक्षिप्त मुख्य बुँदा र चित्र राखी विस्तृत व्याख्या Speaker Notes मा राख्दा पढ्न सजिलो हुन्छ र प्रस्तुति आकर्षक बन्छ।',
    explanationEn:
      'Moving dense paragraphs to speaker notes while keeping concise 3–4 word stage labels with a clear diagram maximizes classroom readability.',
  },
  {
    id: 'adv-m4-mix-sc2',
    levelId: 'advanced',
    moduleIndex: 4,
    moduleTitle: 'Module 05: AI for Slides and Presentations',
    lessonRef: 'परिस्थिति आधारित निर्णय · स्लाइड तथ्य र चित्र त्रुटि',
    type: 'scenario',
    difficulty: 'challenging',
    scenarioContext:
      'नेपालको भूगोल पढाउने AI-निर्मित स्लाइडमा उच्च हिमाली क्षेत्रको स्लाइडमा AI ले गल्तीले मरुभूमि र ऊँटको फोटो राखिदिएको देखियो।',
    prompt: 'कक्षामा जानुअघिको जाँचमा यो देख्दा शिक्षकले के गर्नुपर्छ?',
    options: [
      'AI ले बनाएकाले ठीकै होला भनी त्यही फोटो देखाउने',
      'त्यो अमिल्दो चित्र हटाई नेपालको हिमाली क्षेत्रको वास्तविक, प्रतिलिपि-सुरक्षित (Open/Attribution) वा पाठ्यक्रम-सुहाउँदो चित्र राख्ने',
      'विद्यार्थीलाई "ऊँट हिमालमै पाइन्छ" भनी सिकाउने',
      'स्लाइडको शीर्षक नै मरुभूमि बनाइदिने',
    ],
    correctOptionIndex: 1,
    explanation:
      'AI स्लाइड टुलले कहिलेकाहीँ असान्दर्भिक स्टक वा AI चित्र राख्छ; शिक्षकले विषय र स्थानीय भूगोलसँग मिल्दो वास्तविक चित्रले प्रतिस्थापन गर्नुपर्छ।',
    explanationEn:
      'Auto-generated slide tools often attach mismatched stock images; teachers must replace them with accurate, locally appropriate visuals.',
  },
  {
    id: 'adv-m4-mix-sc3',
    levelId: 'advanced',
    moduleIndex: 4,
    moduleTitle: 'Module 05: AI for Slides and Presentations',
    lessonRef: 'परिस्थिति आधारित निर्णय · कम प्रविधि कक्षा',
    type: 'scenario',
    difficulty: 'medium',
    scenarioContext:
      'कक्षाको दिन एक्कासी बत्ती गएकाले प्रोजेक्टर चल्ने अवस्था रहेन, तर तपाईँले AI बाट व्यवस्थित स्लाइड रूपरेखा र Speaker Notes तयार पार्नुभएको छ।',
    prompt: 'त्यो तयारीको उपयोग गरी कक्षा नरोकी कसरी पढाउनुहुन्छ?',
    options: [
      'प्रोजेक्टर नचलेकाले कक्षा नै रद्द गर्ने',
      'प्रिन्ट गरिएको वा मोबाइलमा रहेको स्लाइड रूपरेखा हेर्दै कालोपाटीमा मुख्य बुँदा/आरेख कोरेर Speaker Notes अनुसार पाठ सञ्चालन गर्ने',
      'विद्यार्थीलाई चुप लागेर बस्न भन्ने',
      'अर्को पाठ पछि पढाउने भनी घर पठाउने',
    ],
    correctOptionIndex: 1,
    explanation:
      'स्पष्ट स्लाइड रूपरेखा र Speaker Notes हुँदा बिजुली वा प्रोजेक्टर बिना पनि कालोपाटीमा त्यही संरचनाअनुसार प्रभावकारी शिक्षण गर्न सकिन्छ।',
    explanationEn:
      'Having a structured slide outline and speaker notes lets teachers seamlessly sketch the key diagram on the board even during a power outage.',
  },

  // ===========================================================================
  // MODULE 5: AI Video and Multimedia Creation
  // ===========================================================================
  {
    id: 'adv-m5-mix-ms1',
    levelId: 'advanced',
    moduleIndex: 5,
    moduleTitle: 'Module 06: AI Video and Multimedia Creation',
    lessonRef: 'शैक्षिक भिडियो स्क्रिप्ट र योजना',
    type: 'multiple_select',
    difficulty: 'easy',
    prompt:
      '३–५ मिनेटको प्रभावकारी शैक्षिक भिडियो स्क्रिप्ट लेख्दा कुन-कुन भाग स्पष्ट हुनु जरुरी छ?',
    options: [
      'सुरुवाती आकर्षक प्रश्न वा सन्दर्भ (Hook)',
      'दृश्य (Visual cue) र बोलिने संवाद (Narration) को स्पष्ट तालमेल',
      'विद्यार्थीको ध्यान नहटोस् भनी छोटो अवधि र स्पष्ट सिकाइ निष्कर्ष (Takeaway)',
      'लगातार १५ मिनेटसम्म एउटै स्थिर अनुच्छेद पढेको आवाज',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 2],
    explanation:
      'शैक्षिक माइक्रो-भिडियोमा बलियो सुरुवात, दृश्य-आवाज तालमेल र संक्षिप्त निष्कर्ष हुँदा सिकाइ प्रभावकारी हुन्छ।',
    explanationEn:
      'Effective educational micro-videos combine a strong opening hook, synchronized visual and narration cues, and a concise takeaway.',
  },
  {
    id: 'adv-m5-mix-ms2',
    levelId: 'advanced',
    moduleIndex: 5,
    moduleTitle: 'Module 06: AI Video and Multimedia Creation',
    lessonRef: 'प्रतिलिपि अधिकार र जिम्मेवार मिडिया प्रयोग',
    type: 'multiple_select',
    difficulty: 'medium',
    prompt:
      'शैक्षिक भिडियो वा मल्टिमिडिया बनाउँदा प्रतिलिपि अधिकार (Copyright) र नैतिकता जोगाउन के-के गर्नुपर्छ?',
    options: [
      'प्रतिलिपि अधिकार मुक्त (Creative Commons / Public Domain) वा आफ्नै सिर्जित संगीत र चित्र मात्र प्रयोग गर्नु',
      'कुनै व्यक्ति, विद्यार्थी वा शिक्षकको आवाज वा अनुहार AI बाट नक्कल (Deepfake/Voice clone) नगर्नु',
      'अरूका लोकप्रिय व्यावसायिक गीत वा चलचित्रका क्लिप अनुमतिबिना नराख्नु',
      'इजाजतपत्र (License) नहेरी इन्टरनेटमा भेटिएका सबै भिडियो डाउनलोड गरी अपलोड गर्नु',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 2],
    explanation:
      'खुला इजाजतपत्र सामग्री प्रयोग गर्ने, अनुमतिबिना कसैको आवाज/चेहरा नक्कल नगर्ने र व्यावसायिक सामग्री नसार्ने नियम नै जिम्मेवार मिडिया अभ्यास हो।',
    explanationEn:
      'Use open-licensed or original media, never clone someone’s voice or likeness without consent, and avoid unlicensed commercial clips.',
  },
  {
    id: 'adv-m5-mix-ms3',
    levelId: 'advanced',
    moduleIndex: 5,
    moduleTitle: 'Module 06: AI Video and Multimedia Creation',
    lessonRef: 'AI Voice र पहुँचयोग्य (Accessible) अडियो',
    type: 'multiple_select',
    difficulty: 'medium',
    prompt:
      'AI Voice-over तथा शैक्षिक भिडियोलाई सबै विद्यार्थीका लागि बुझिने र पहुँचयोग्य (Accessible) बनाउन कुन-कुन उपाय अपनाउनुपर्छ?',
    options: [
      'नेपाली उच्चारण र विराम चिन्ह (पूर्णविराम, अल्पविराम) सुनेर अस्वाभाविक गति सच्याउनु',
      'पृष्ठभूमि संगीत आवाजभन्दा चर्को नराखी स्पष्ट सानो स्तरमा राख्नु',
      'श्रवण कठिनाइ वा कम ब्यान्डविथ भएका विद्यार्थीका लागि उपशीर्षक (Captions/Subtitles) वा पाठ सारांश जोड्नु',
      'आवाज अत्यन्त छिटो र दोब्बर गतिमा राख्नु',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 2],
    explanation:
      'स्पष्ट उच्चारण जाँच, सन्तुलित पृष्ठभूमि ध्वनि र Captions/सारांश जोड्दा सबै प्रकारका विद्यार्थीले सहजै बुझ्न सक्छन्।',
    explanationEn:
      'Checking natural Nepali pronunciation/pacing, keeping background music subtle, and adding captions make educational videos accessible to all learners.',
  },
  {
    id: 'adv-m5-mix-sc1',
    levelId: 'advanced',
    moduleIndex: 5,
    moduleTitle: 'Module 06: AI Video and Multimedia Creation',
    lessonRef: 'परिस्थिति आधारित निर्णय · AI Voice उच्चारण',
    type: 'scenario',
    difficulty: 'medium',
    scenarioContext:
      'तपाईँले कक्षा ६ को "सौर्यमण्डल" पाठका लागि नेपाली स्क्रिप्ट लेखेर AI Voice टुलमा राख्नुभयो, तर यसले "बृहस्पति" र "शनी" जस्ता शब्दको उच्चारण अस्वाभाविक र छिटो गर्‍यो।',
    prompt: 'अडियो स्पष्ट र विद्यार्थी-मैत्री बनाउन के गर्नु सबैभन्दा राम्रो हुन्छ?',
    options: [
      'अस्वाभाविक उच्चारण भए पनि त्यही अडियो प्रकाशित गर्ने',
      'कठिन शब्दलाई स्पष्ट फोनेटिक हिज्जे वा अल्पविराम (Pause) दिएर परीक्षण गर्ने र आवश्यक खण्ड आफ्नै स्पष्ट स्वरमा रेकर्ड गरी प्रतिस्थापन गर्ने',
      'पूरा पाठ नै अङ्ग्रेजीमा बदलेर सुनाउने',
      'भिडियोबाट आवाज पूरै हटाएर मूक बनाउने',
    ],
    correctOptionIndex: 1,
    explanation:
      'स्क्रिप्टमा विराम/उच्चारण सुधार वा शिक्षकको आफ्नै स्पष्ट आवाज प्रयोग गर्दा विद्यार्थीले शुद्ध नेपाली उच्चारण सिक्छन्।',
    explanationEn:
      'Adjusting punctuation/phonetic spelling or recording tricky segments with your own voice preserves clear, natural Nepali pronunciation.',
  },
  {
    id: 'adv-m5-mix-sc2',
    levelId: 'advanced',
    moduleIndex: 5,
    moduleTitle: 'Module 06: AI Video and Multimedia Creation',
    lessonRef: 'परिस्थिति आधारित निर्णय · भिडियो सहमति र गोपनीयता',
    type: 'scenario',
    difficulty: 'challenging',
    scenarioContext:
      'एउटा सहकर्मी शिक्षकले मनोरञ्जनका लागि विद्यालयका प्रधानाध्यापकको ३ मिनेटको भाषणबाट आवाज निकालेर AI Voice Clone बनाई रमाइलो शैक्षिक भिडियो बनाउने विचार राखे।',
    prompt: 'डिजिटल नैतिकताअनुसार तपाईँले कस्तो सल्लाह दिनुपर्छ?',
    options: [
      'कुनै अनुमति नलिई रमाइलोका लागि आवाज नक्कल गर्नु ठीक छ भन्ने',
      'व्यक्तिको स्पष्ट लिखित सहमति बिना आवाज वा अनुहार AI बाट नक्कल गर्नु नैतिक र गोपनीयता नियमविपरीत हुने भएकाले त्यसो नगर्न र वैधानिक स्टक/आफ्नै आवाज प्रयोग गर्न सल्लाह दिने',
      'सबै शिक्षकको आवाज त्यस्तै क्लोन गरी अपलोड गर्ने',
      'आवाज नचिनिने गरी गति बढाएर हाल्ने',
    ],
    correctOptionIndex: 1,
    explanation:
      'सहमति बिना अरूको आवाज वा अनुहार नक्कल (Deepfake/Voice Cloning) गर्नु नैतिक र गोपनीयता दुवै हिसाबले अस्वीकार्य हुन्छ।',
    explanationEn:
      'Cloning anyone’s voice or likeness without explicit consent violates privacy and ethical standards; always use authorized voices or your own.',
  },
  {
    id: 'adv-m5-mix-sc3',
    levelId: 'advanced',
    moduleIndex: 5,
    moduleTitle: 'Module 06: AI Video and Multimedia Creation',
    lessonRef: 'परिस्थिति आधारित निर्णय · कम ब्यान्डविथ पहुँच',
    type: 'scenario',
    difficulty: 'easy',
    scenarioContext:
      'तपाईँका धेरै विद्यार्थीहरू घरमा सुस्त मोबाइल डेटा चलाउँछन्, तर तपाईँले बनाएको १० मिनेटको ४K शैक्षिक भिडियो ३५० MB को भयो।',
    prompt: 'सबै विद्यार्थीले सजिलै हेर्न र बुझ्न सक्ने बनाउन कुन कदम चाल्नुहुन्छ?',
    options: [
      '३५० MB कै एउटै विशाल फाइल अपलोड गरी हेर्नैपर्ने नियम लगाउने',
      'भिडियोलाई ३–४ मिनेटका छोटा खण्डमा बाँडी ७२०p वा संकुचित MP4 आकारमा राख्ने तथा साथमा संक्षिप्त पाठ/PDF नोट पनि उपलब्ध गराउने',
      'भिडियो सबै डिलिट गरी मौखिक कथा मात्र सुनाउने',
      'भिडियोको रङ कालो-सेतो बनाउने',
    ],
    correctOptionIndex: 1,
    explanation:
      'छोटो अवधि, उपयुक्त रिजोल्युसन (कम्प्रेसन) र वैकल्पिक पाठ सारांश राख्दा कम इन्टरनेट गति भएका विद्यार्थीले पनि बराबर सिक्न पाउँछन्।',
    explanationEn:
      'Splitting into 3–4 minute clips, compressing to 720p, and pairing with a text summary ensures low-bandwidth learners are never left behind.',
  },

  // ===========================================================================
  // MODULE 6: AI Question Banks and Assessment
  // ===========================================================================
  {
    id: 'adv-m6-mix-ms1',
    levelId: 'advanced',
    moduleIndex: 6,
    moduleTitle: 'Module 07: AI Question Banks and Assessment',
    lessonRef: 'विविध प्रश्न ढाँचा र ब्लुमको वर्गीकरण',
    type: 'multiple_select',
    difficulty: 'medium',
    prompt:
      'गुणस्तरीय AI Question Bank निर्माण गर्दा प्रश्नहरूलाई प्रभावकारी बनाउन कुन-कुन तत्व समावेश गर्नुपर्छ?',
    options: [
      'स्मरण (Recall) मात्र नभई बुझाइ (Understanding) र प्रयोग (Application) तहका प्रश्नहरू',
      'सही उत्तरको स्पष्ट उत्तर कुञ्जिका (Answer Key) र किन सही हो भन्ने व्याख्या',
      'प्रत्येक प्रश्न कुन सिकाइ उद्देश्य र मोड्युलसँग सम्बन्धित छ भन्ने ट्याग',
      'विद्यार्थीलाई अलमल्याउने दुई-अर्थी र अस्पष्ट भाषा',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 2],
    explanation:
      'विविध संज्ञानात्मक तह, स्पष्ट उत्तर व्याख्या र उद्देश्य-ट्याग भएका प्रश्नहरूले निष्पक्ष र सार्थक मूल्याङ्कन सुनिश्चित गर्छन्।',
    explanationEn:
      'High-quality question banks span multiple Bloom levels, include clear answer keys/explanations, and map directly to learning objectives.',
  },
  {
    id: 'adv-m6-mix-ms2',
    levelId: 'advanced',
    moduleIndex: 6,
    moduleTitle: 'Module 07: AI Question Banks and Assessment',
    lessonRef: 'उत्कृष्ट MCQ विकल्प (Distractors) रचना',
    type: 'multiple_select',
    difficulty: 'challenging',
    prompt:
      'बहुवैकल्पिक प्रश्न (MCQ) का गलत विकल्पहरू (Distractors) समीक्षा गर्दा शिक्षकले कुन-कुन दोष सच्याउनुपर्छ?',
    options: [
      'सही उत्तर सधैँ अत्यन्त लामो वाक्य र गलत विकल्पहरू १–२ शब्दका छोटा हुनु (Length bias)',
      'सबै प्रश्नको सही उत्तर एउटै अक्षर (जस्तै सधैँ A वा C) मा मात्र पर्नु',
      'विद्यार्थीका वास्तविक भ्रममा आधारित तार्किक Distractors को सट्टा हाँसोउठ्दो असम्भव विकल्प राख्नु',
      'सबै ४ विकल्प लगभग समान लम्बाइ र व्याकरणीय ढाँचामा राख्नु',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 2],
    explanation:
      'लम्बाइको पूर्वाग्रह, एउटै स्थानमा उत्तर दोहोरिनु र हाँसोउठ्दो विकल्प राख्नु MCQ का प्रमुख दोष हुन्; समान लम्बाइ र तार्किक विकल्प राख्नु गुण हो।',
    explanationEn:
      'Teachers must fix length bias, predictable answer letter patterns, and implausible distractors so MCQs accurately measure understanding.',
  },
  {
    id: 'adv-m6-mix-ms3',
    levelId: 'advanced',
    moduleIndex: 6,
    moduleTitle: 'Module 07: AI Question Banks and Assessment',
    lessonRef: 'प्रश्नको निष्पक्षता र विषयगत शुद्धता',
    type: 'multiple_select',
    difficulty: 'easy',
    prompt:
      'विद्यार्थीलाई अन्तिम क्विज दिनुअघि शिक्षकले प्रश्नपत्रको कुन-कुन गुण जाँच्नुपर्छ?',
    options: [
      'नपढाइएको वा पाठ्यक्रमबाहिरको प्रश्न परेको छ कि छैन',
      'कुनै प्रश्नमा एकभन्दा बढी विकल्प सही देखिने अस्पष्टता छ कि छैन (यदि Single-choice हो भने)',
      'अपाङ्गता वा भाषा पृष्ठभूमिका कारण कुनै विद्यार्थीलाई अन्याय हुने शब्द प्रयोग छ कि छैन',
      'प्रश्न कति थोरै समयमा अनुवाद भयो',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 2],
    explanation:
      'पाठ्यक्रम सान्दर्भिकता, एकल-उत्तर अस्पष्टता र समावेशी निष्पक्ष भाषा जाँच्नु प्रत्येक परीक्षाअघि अनिवार्य हुन्छ।',
    explanationEn:
      'Pre-exam review verifies curriculum alignment, unambiguous single correct answers (for single-choice items), and inclusive, fair wording.',
  },
  {
    id: 'adv-m6-mix-sc1',
    levelId: 'advanced',
    moduleIndex: 6,
    moduleTitle: 'Module 07: AI Question Banks and Assessment',
    lessonRef: 'परिस्थिति आधारित निर्णय · MCQ पूर्वाग्रह सच्याउने',
    type: 'scenario',
    difficulty: 'medium',
    scenarioContext:
      'AI ले बनाएको १० वटा MCQ को जाँच गर्दा ८ वटा प्रश्नमा विकल्प (A) अरूभन्दा दोब्बर लामो र विस्तृत छ, र ठ्याक्कै त्यही (A) नै सही उत्तर छ।',
    prompt: 'यदि यही प्रश्नपत्र परीक्षामा दिइयो भने के समस्या आउँछ र के सुधार्नुपर्छ?',
    options: [
      'परीक्षा सजिलो हुने भएकाले यत्तिकै बाँडिदिने',
      'विद्यार्थीले विषय नबुझी "सबैभन्दा लामो वा A विकल्प छान्ने" अनुमानबाट पास हुन सक्ने भएकाले चारै विकल्पको लम्बाइ सन्तुलित बनाई सही विकल्पको स्थान (A/B/C/D) बराबर बाँड्नुपर्छ',
      'सबै प्रश्नलाई True/False मा बदलिदिने',
      'विकल्पहरू लुकाएर उत्तर मात्र दिने',
    ],
    correctOptionIndex: 1,
    explanation:
      'लम्बाइ र स्थानको पूर्वाग्रह हुँदा परीक्षाको वैधता घट्छ; विकल्पको लम्बाइ सन्तुलित र सही उत्तर वितरण समान बनाउनुपर्छ।',
    explanationEn:
      'Balanced option lengths and randomized correct-option positions prevent test-taking shortcuts and restore assessment validity.',
  },
  {
    id: 'adv-m6-mix-sc2',
    levelId: 'advanced',
    moduleIndex: 6,
    moduleTitle: 'Module 07: AI Question Banks and Assessment',
    lessonRef: 'परिस्थिति आधारित निर्णय · एकसाथ धेरै लामो क्विज',
    type: 'scenario',
    difficulty: 'easy',
    scenarioContext:
      'एक तालिममा प्रत्येक पाठका सबै १५-१५ प्रश्न जोड्दा मोड्युल क्विजमै ७५ प्रश्न र पूरै तहमा ६०० प्रश्न बने, जसले गर्दा शिक्षार्थीहरू थकित भई बीचमै क्विज छोड्न थाले।',
    prompt: 'मूल्याङ्कन गुणस्तर नघटाई शिक्षार्थीको थकान घटाउने उत्तम मूल्याङ्कन डिजाइन कुन हो?',
    options: [
      'प्रश्न सङ्ख्या अझै बढाएर १,००० पुर्‍याउने',
      'हरेक मुख्य अवधारणा समेटिने गरी १०–२० (जस्तै १५) विविध ढाँचाका (MCQ, True/False, Multiple Select, Scenario) छानिएका प्रश्न राख्ने',
      '१ मात्र प्रश्न सोधेर पास गरिदिने',
      'व्याख्या र नतिजा समीक्षा पूरै हटाउने',
    ],
    correctOptionIndex: 1,
    explanation:
      '१५ वटा सन्तुलित र विविध ढाँचाका प्रश्नहरूले थकानबिनै स्मरण, विश्लेषण र व्यावहारिक निर्णय क्षमता सबै जाँच्न सक्छन्।',
    explanationEn:
      'A curated 15-question mixed-format quiz tests recall, multi-factor reasoning, and scenario judgment without learner fatigue.',
  },
  {
    id: 'adv-m6-mix-sc3',
    levelId: 'advanced',
    moduleIndex: 6,
    moduleTitle: 'Module 07: AI Question Banks and Assessment',
    lessonRef: 'परिस्थिति आधारित निर्णय · अस्पष्ट उत्तर कुञ्जिका',
    type: 'scenario',
    difficulty: 'challenging',
    scenarioContext:
      'क्विजको नतिजापछि विद्यार्थीहरूले प्रश्न नं. ४ मा किन गलत भयो भन्ने बुझेनन् किनकि उत्तर कुञ्जिकामा केवल "उत्तर: B" मात्र लेखिएको थियो।',
    prompt: 'अर्को पटक Question Bank बनाउँदा विद्यार्थीको सिकाइ बढाउन के सुधार्नुपर्छ?',
    options: [
      'उत्तर कुञ्जिका नै गोप्य राख्ने',
      'प्रत्येक प्रश्नमा सही उत्तर किन सही छ र अन्य विकल्प किन उपयुक्त छैनन् भन्ने २–३ वाक्यको स्पष्ट व्याख्या (Feedback) जोड्ने',
      'विद्यार्थीलाई नतिजा नै नदेखाउने',
      'सबैलाई समान अङ्क थपिदिने',
    ],
    correctOptionIndex: 1,
    explanation:
      'उत्तर समीक्षामा स्पष्ट व्याख्या हुँदा मूल्याङ्कन केवल अङ्क दिने माध्यम मात्र नबनी सिकाइ सुधार गर्ने साधन बन्छ।',
    explanationEn:
      'Including concise feedback explaining why an answer is right or wrong turns assessment review into active learning.',
  },

  // ===========================================================================
  // MODULE 7: AI Automation and Educational Innovation
  // ===========================================================================
  {
    id: 'adv-m7-mix-ms1',
    levelId: 'advanced',
    moduleIndex: 7,
    moduleTitle: 'Module 08: AI Automation and Educational Innovation',
    lessonRef: 'शैक्षिक कार्यप्रवाह Automation का आधार',
    type: 'multiple_select',
    difficulty: 'easy',
    prompt:
      'विद्यालय वा शिक्षकको दैनिक कार्यबोझ घटाउन कुन-कुन दोहोरिने कार्यहरू सुरक्षित रूपमा AI र Automation बाट सघाउन सकिन्छ?',
    options: [
      'अभिभावक बैठक सूचना, साप्ताहिक कार्यतालिका र हाजिरी सारांशको मस्यौदा तयार पार्नु',
      'सबै कक्षाका पाठ योजना र अभ्यास पानाको ढाँचा (Template) एकरूप बनाउनु',
      'विद्यार्थीका सामान्य प्रश्नहरूको FAQ उत्तर मस्यौदा व्यवस्थित गर्नु',
      'विद्यार्थीसँगको प्रत्यक्ष मानवीय परामर्श र सहानुभूतिपूर्ण संवाद पूर्णतः प्रतिस्थापन गर्नु',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 2],
    explanation:
      'प्रशासनिक मस्यौदा, टेम्प्लेट र FAQ Automation बाट शिक्षकको समय बच्छ, जुन समय विद्यार्थीसँगको प्रत्यक्ष मानवीय मार्गदर्शनमा लगानी गर्न सकिन्छ।',
    explanationEn:
      'Automating drafting, template formatting, and FAQ organization frees teacher time for direct human mentoring.',
  },
  {
    id: 'adv-m7-mix-ms2',
    levelId: 'advanced',
    moduleIndex: 7,
    moduleTitle: 'Module 08: AI Automation and Educational Innovation',
    lessonRef: 'AI Agents र मानवीय निगरानी (Human Oversight)',
    type: 'multiple_select',
    difficulty: 'challenging',
    prompt:
      'शिक्षा क्षेत्रमा स्वायत्त वा अर्ध-स्वायत्त AI Agent कार्यप्रवाह डिजाइन गर्दा कुन-कुन सुरक्षा नियन्त्रण (Guardrails) राख्नुपर्छ?',
    options: [
      'इमेल पठाउने वा अन्तिम ग्रेड प्रकाशित गर्ने जस्ता कार्यअघि Human Approval (मानवीय स्वीकृति) स्टेप राख्नु',
      'अवैध डेटा परिवर्तन रोक्न न्यूनतम आवश्यक अनुमति (Least Privilege) मात्र दिनु',
      'कुन चरणमा के कार्य भयो भन्ने स्पष्ट Audit Log वा समीक्षा इतिहास राख्नु',
      'बिना जाँच सिधै सम्पूर्ण विद्यालयको वेबसाइट र डाटाबेस परिवर्तन गर्ने पूर्ण अधिकार दिनु',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 2],
    explanation:
      'Human-in-the-loop स्वीकृति, न्यूनतम अनुमति र कार्य लग (Auditability) राख्दा Automation सुरक्षित र विश्वसनीय रहन्छ।',
    explanationEn:
      'Human approval gates before external actions, least-privilege access, and clear audit logs keep educational AI workflows safe.',
  },
  {
    id: 'adv-m7-mix-ms3',
    levelId: 'advanced',
    moduleIndex: 7,
    moduleTitle: 'Module 08: AI Automation and Educational Innovation',
    lessonRef: 'व्यावहारिक EdTech प्रोटोटाइप विकास',
    type: 'multiple_select',
    difficulty: 'medium',
    prompt:
      'विद्यालयका लागि सानो शिक्षा-केन्द्रित AI प्रोटोटाइप बनाउँदा कुन-कुन सिद्धान्त अपनाउनु बुद्धिमत्तापूर्ण हुन्छ?',
    options: [
      'पहिले एउटा स्पष्ट र वास्तविक कक्षाको समस्या (जस्तै गृहकार्य जाँच सहायता वा नेपाली शब्द अभ्यास) छान्नु',
      'ठूलो खर्च गर्नुअघि सानो नमुना बनाएर २–३ शिक्षक र विद्यार्थीसँग परीक्षण प्रतिक्रिया लिनु',
      'नियमित मानवीय जाँच र गोपनीयता नियम सुरुदेखि नै जोड्नु',
      'समस्या नबुझी एकैपटक २० वटा जटिल सुविधा थुपार्नु',
    ],
    correctOptionIndex: 0,
    correctOptionIndices: [0, 1, 2],
    explanation:
      'स्पष्ट सानो समस्याबाट सुरु गर्ने, प्रयोगकर्ताको प्रतिक्रिया लिने र गोपनीयता जोगाउने तरिकाले व्यावहारिक EdTech नवप्रवर्तन सफल हुन्छ।',
    explanationEn:
      'Start with one clear classroom pain point, pilot early with real teachers/students, and build privacy and oversight in from day one.',
  },
  {
    id: 'adv-m7-mix-sc1',
    levelId: 'advanced',
    moduleIndex: 7,
    moduleTitle: 'Module 08: AI Automation and Educational Innovation',
    lessonRef: 'परिस्थिति आधारित निर्णय · स्वचालित अभिभावक सन्देश',
    type: 'scenario',
    difficulty: 'challenging',
    scenarioContext:
      'एक विद्यालयले विद्यार्थी अनुपस्थित हुँदा वा कमजोर नतिजा आउँदा AI बाट स्वतः अभिभावकलाई सन्देश पठाउने Automation बनाउँदैछ, तर पहिलेकै परीक्षणमा AI ले एउटा सन्देशमा गलत कारण र कठोर भाषा लेखेको देखियो।',
    prompt: 'यो कार्यप्रवाह सुरक्षित रूपमा लागू गर्न कुन सुधार अनिवार्य गर्नुपर्छ?',
    options: [
      'जस्तो लेखे पनि स्वचालित पठाइरहने',
      'AI ले सन्देशको मस्यौदा मात्र बनाउने र शिक्षक वा संयोजकले जाँचेर "Approve & Send" थिचेपछि मात्र पठाउने Human-in-the-Loop चरण राख्ने',
      'अभिभावकलाई सन्देश पठाउने प्रणाली नै कहिल्यै प्रयोग नगर्ने',
      'सन्देशको सट्टा अनियमित सङ्ख्या पठाउने',
    ],
    correctOptionIndex: 1,
    explanation:
      'बाह्य सञ्चार (अभिभावक/विद्यार्थी सन्देश) पठाउनुअघि मानवीय स्वीकृति राख्दा संवेदनशील गलत सूचना र अनुपयुक्त भाषा पठिनबाट जोगिन्छ।',
    explanationEn:
      'Inserting a human review-and-approve gate before sending parent communications prevents automated errors or insensitive tone.',
  },
  {
    id: 'adv-m7-mix-sc2',
    levelId: 'advanced',
    moduleIndex: 7,
    moduleTitle: 'Module 08: AI Automation and Educational Innovation',
    lessonRef: 'परिस्थिति आधारित निर्णय · साप्ताहिक कार्यबोझ बचत',
    type: 'scenario',
    difficulty: 'easy',
    scenarioContext:
      'तपाईँ हरेक शुक्रबार ५ वटा कक्षाका साप्ताहिक सिकाइ सारांश र अर्को हप्ताको सामग्री सूची म्यानुअल रूपमा मिलाउन ३ घण्टा खर्चिनुहुन्छ।',
    prompt: 'गुणस्तर नघटाई समय बचाउन कुन व्यावहारिक कार्यप्रवाह अपनाउनुहुन्छ?',
    options: [
      'साप्ताहिक रिपोर्ट पठाउनै बन्द गर्ने',
      'संरचित Prompt टेम्प्लेटमा हप्ताभरि पढाएका मुख्य बुँदा राखी ५ वटै कक्षाको एकरूप मस्यौदा AI बाट निकालेर १५ मिनेटमा मानवीय समीक्षा गरी पठाउने',
      'विद्यार्थीको गोप्य नम्बरसहित सार्वजनिक ब्लगमा हाल्ने',
      'पुरानै महिनाको रिपोर्ट मिति बदलेर पठाउने',
    ],
    correctOptionIndex: 1,
    explanation:
      'संरचित टेम्प्लेट र AI मस्यौदा + छिटो मानवीय जाँचको संयोजनले ३ घण्टाको काम ३० मिनेटमै सटीकतासहित पूरा हुन्छ।',
    explanationEn:
      'Combining a reusable prompt template with quick human verification turns hours of repetitive weekly drafting into minutes.',
  },
  {
    id: 'adv-m7-mix-sc3',
    levelId: 'advanced',
    moduleIndex: 7,
    moduleTitle: 'Module 08: AI Automation and Educational Innovation',
    lessonRef: 'परिस्थिति आधारित निर्णय · विद्यालय AI नीति',
    type: 'scenario',
    difficulty: 'medium',
    scenarioContext:
      'विद्यालय व्यवस्थापनले शिक्षकहरूको कार्यदक्षता बढाउन AI Automation टुल किन्ने निर्णय गर्‍यो, तर केही शिक्षक डेटा सुरक्षा र प्रयोग विधिबारे चिन्तित छन्।',
    prompt: 'दिगो र सुरक्षित कार्यान्वयनका लागि पहिले के गर्नु सबैभन्दा उपयोगी हुन्छ?',
    options: [
      'कुनै नीति वा तालिम बिना सबैलाई तुरुन्तै प्रयोग गर्न बाध्य पार्ने',
      'सरल विद्यालय AI मार्गदर्शन (कुन डेटा राख्ने/नराख्ने, मानवीय जाँच र पाइलट कार्यशाला) तयार गरी १–२ साना कार्यप्रवाहबाट सुरु गर्ने',
      'प्रविधिको प्रयोग पूर्णतः प्रतिबन्ध लगाउने',
      'विद्यार्थीको सबै डेटा निःशुल्क अज्ञात एपमा राख्ने',
    ],
    correctOptionIndex: 1,
    explanation:
      'स्पष्ट डेटा सुरक्षा नीति, सानो पाइलट र शिक्षक तालिमबाट सुरु गर्दा विश्वास, सुरक्षा र व्यावहारिक दक्षता तीनै बढ्छन्।',
    explanationEn:
      'Starting with clear data-privacy guidelines, hands-on teacher workshops, and 1–2 small pilots builds confidence and safe adoption.',
  },
];

const ACTIVE_MIXED_MODULE_MAP: Record<number, { index: number; title: string }> = {
  0: { index: 0, title: 'Module 01: Critical Thinking in the AI Era' },
  1: { index: 1, title: 'Module 02: NotebookLM for Teachers' },
  3: { index: 2, title: 'Module 03: AI-Powered Lesson Planning' },
  4: { index: 3, title: 'Module 04: AI for Slides and Presentations' },
  5: { index: 4, title: 'Module 05: AI Video and Multimedia Creation' },
  6: { index: 5, title: 'Module 06: AI Question Banks and Assessment' },
};

export const ADVANCED_CURATED_MULTI_AND_SCENARIO: PrototypeQuizQuestion[] =
  RAW_ADVANCED_CURATED_MULTI_AND_SCENARIO.flatMap((q) => {
    const mapped = ACTIVE_MIXED_MODULE_MAP[q.moduleIndex];
    if (!mapped) return [];
    const oldPrefix = `adv-m${q.moduleIndex}-`;
    const newPrefix = `adv-m${mapped.index}-`;
    return [
      {
        ...q,
        id: q.id.startsWith(oldPrefix) ? `${newPrefix}${q.id.slice(oldPrefix.length)}` : q.id,
        moduleIndex: mapped.index,
        moduleTitle: mapped.title,
      },
    ];
  });
