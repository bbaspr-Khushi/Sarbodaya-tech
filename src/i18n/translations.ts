import type { Locale } from './types';
import type { LearnerGroupId, LevelId, MethodStepId } from '../data/platformContent';

/**
 * Complete single-language UI dictionary for Ai Sikau.
 * Defaults to Nepali ('ne'); keeps AI terms (AI, Prompt, NotebookLM, Automation, QR, PDF, API)
 * and digits (0-9) in English in both locales.
 */
const NE_DICT = {
  // Brand & common
  'brand.orgPrefix': 'Sarbodaya Tech –',
  'common.close': 'बन्द गर्नुहोस्',
  'common.cancel': 'रद्द गर्नुहोस्',
  'common.save': 'सुरक्षित गर्नुहोस्',
  'common.saving': 'सुरक्षित हुँदैछ...',
  'common.loading': 'लोड हुँदैछ...',
  'common.processing': 'प्रक्रियामा...',
  'common.retry': 'पुनः प्रयास गर्नुहोस्',
  'common.back': 'पछाडि जानुहोस्',
  'common.next': 'अर्को',
  'common.prev': 'अघिल्लो',
  'common.open': 'खोल्नुहोस्',
  'common.done': 'सम्पन्न',
  'common.understood': 'बुझियो',
  'common.copy': 'कपी गर्नुहोस्',
  'common.share': 'सेयर गर्नुहोस्',
  'common.print': 'प्रिन्ट गर्नुहोस्',
  'common.download': 'डाउनलोड गर्नुहोस्',
  'common.verify': 'जाँच गर्नुहोस्',
  'common.switchLanguage': 'भाषा परिवर्तन गर्नुहोस्',
  'common.nepali': 'नेपाली',
  'common.english': 'English',
  'common.modules': 'मोड्युल',
  'common.module': 'मोड्युल',
  'common.level': 'तह',
  'common.steps': 'चरण',
  'common.lesson': 'पाठ',
  'common.learner': 'शिक्षार्थी',
  'common.online': 'Online',
  'common.offline': 'Offline',
  'common.selected': 'छानिएको',
  'common.enrolled': 'भर्ना भएको',
  'common.inProgress': 'अध्ययनरत',
  'common.completed': 'सम्पन्न',
  'common.locked': 'लक',
  'common.sent': 'पठाइएको',
  'common.contentInNepaliNote':
    'पाठको विस्तृत सामग्री र प्रश्नहरू सरल नेपाली भाषामा (English AI Terms सहित) राखिएका छन्।',

  // Navigation
  'nav.ariaMain': 'मुख्य मेनु',
  'nav.ariaMobile': 'मोबाइल मेनु',
  'nav.ariaMobileDialog': 'मोबाइल नेभिगेसन मेनु',
  'nav.ariaMobileBottom': 'मोबाइल सिकाइ नेभिगेसन',
  'nav.home': 'गृहपृष्ठ',
  'nav.about': 'परिचय',
  'nav.courses': 'कोर्सहरू',
  'nav.levels': 'सिकाइ तह',
  'nav.contact': 'सम्पर्क',
  'nav.dashboard': 'ड्यासबोर्ड',
  'nav.certificate': 'प्रमाणपत्र',
  'nav.certificatePortal': 'प्रमाणपत्र पोर्टल',
  'nav.admin': 'प्रशासक',
  'nav.adminPanel': 'प्रशासक प्यानल',
  'nav.practice': 'अभ्यास',
  'nav.profile': 'प्रोफाइल',
  'nav.myProfile': 'मेरो प्रोफाइल',
  'nav.openProfileMenuAria': '{name} — प्रोफाइल मेनु खोल्नुहोस्',
  'nav.workspaceAccessTitle': 'कार्यक्षेत्र पहुँच (Workspace Access)',
  'nav.workspaceAccessDesc': 'आफ्नो सिकाइ ड्यासबोर्ड वा प्रशासकीय प्यानल यहाँबाट खोल्नुहोस्।',
  'nav.openDashboardOverview': 'ड्यासबोर्ड खोल्नुहोस् (Dashboard)',
  'nav.login': 'लगइन',
  'nav.loginWithGoogle': 'Google बाट लगइन गर्नुहोस्',
  'nav.logout': 'लगआउट',
  'nav.openMenu': 'मेनु खोल्नुहोस्',
  'nav.closeMenu': 'मेनु बन्द गर्नुहोस्',
  'nav.openDashboard': 'ड्यासबोर्ड खोल्नुहोस्',
  'nav.openDashboardAria': '{name} — ड्यासबोर्ड खोल्नुहोस्',
  'nav.bottomHomeAria': 'गृहपृष्ठ',
  'nav.bottomCoursesAria': 'सिकाइ तह वा सक्रिय पाठ',
  'nav.bottomPracticeAria': 'अभ्यास प्रयोगशाला',
  'nav.bottomCertAria': 'प्रमाणपत्र पोर्टल',
  'nav.bottomProfileSignedIn': 'पूर्ण ड्यासबोर्ड',
  'nav.bottomProfileSignedOut': 'ड्यासबोर्ड र लगइन',

  // Hero
  'hero.tagline': 'Sarbodaya Tech · Ai Sikau सिकाइ प्लेटफर्म',
  'hero.headline': 'AI सिकौँ, बुझौँ र प्रयोग गरौँ।',
  'hero.subheadline': 'AI सीप विकास गरौँ। सिकाइ रूपान्तरण गरौँ। भविष्य निर्माण गरौँ।',
  'hero.lead':
    'कृत्रिम बुद्धिमत्तालाई सरल नेपालीमा बुझौँ, दैनिक जीवन, अध्ययन र शिक्षणमा व्यावहारिक प्रयोग गरौँ।',
  'hero.ctaStart': 'सिकाइ सुरु गर्नुहोस्',
  'hero.ctaExplore': 'कोर्सहरू हेर्नुहोस्',
  'hero.meta1': 'नेपाली भाषामा सहज सिकाइ',
  'hero.meta2': 'Basic देखि Advanced सम्म',
  'hero.meta3': 'Online र Offline',
  'hero.levelsCountTitle': '3 सिकाइ तह',
  'hero.levelsCountSub': 'Basic · Intermediate · Advanced',
  'hero.practiceRegionAria': '5-Step Practice चरणहरू',
  'hero.practiceLabel': '5-Step Practice · {current}/{total}',
  'hero.prevStep': 'अघिल्लो चरण',
  'hero.nextStep': 'अर्को चरण',
  'hero.stepSelectAria': 'चरण चयन',
  'hero.stepIndexAria': 'चरण {index}: {label}',
  'hero.certTitle': 'प्रमाणित प्रमाणपत्र',
  'hero.certSub': 'QR प्रमाणित आधिकारिक प्रमाणपत्र',

  // About
  'about.kicker': 'प्लेटफर्मको परिचय',
  'about.heading': 'Ai Sikau के हो?',
  'about.primary':
    'Ai Sikau Sarbodaya Tech द्वारा सञ्चालित नेपाली-केन्द्रित व्यावहारिक कृत्रिम बुद्धिमत्ता (AI) सिकाइ प्लेटफर्म हो। यसको मुख्य उद्देश्य जटिल प्राविधिक विषयलाई सरल नेपाली व्याख्या, प्रत्यक्ष प्रदर्शन र हातले गरिने अभ्यासमार्फत सबैका लागि सहज बनाउनु हो।',
  'about.secondary':
    'धेरैलाई AI केवल कोडिङ जान्ने वा प्राविधिक क्षेत्रका व्यक्तिहरूका लागि मात्र हो कि भन्ने लाग्न सक्छ। तर Ai Sikau ले विद्यार्थी, शिक्षक, उद्यमी र समुदायका हरेक सदस्यलाई सैद्धान्तिक बोझबिनै दैनिक काम, अध्ययन र व्यवसायमा AI को सही र सुरक्षित प्रयोग गर्न सिकाउँछ।',
  'about.imgAlt': 'नोटबुक र डिजिटल ट्याब्लेटमार्फत व्यावहारिक AI सिकाइको वातावरण',
  'about.imgFallback': 'Ai Sikau — सरल र व्यावहारिक दृष्टिकोण',
  'about.p1Title': 'सरल व्याख्या',
  'about.p1Body': 'नेपाली भाषामा स्पष्ट र बोझरहित अवधारणा।',
  'about.p2Title': 'प्रत्यक्ष प्रदर्शन',
  'about.p2Body': 'हरेक पाठमा वास्तविक AI Tools चलाएर देखाइने अभ्यास।',
  'about.p3Title': 'व्यावहारिक सिकाइ',
  'about.p3Body': 'दैनिक जीवन र पेशासँग जोडिएका वास्तविक कार्यशाला।',

  // Courses / Learning levels section
  'levels.kicker': 'हाम्रा AI कोर्सहरू',
  'levels.heading': 'तीन सिकाइ तहहरू',
  'levels.subtitle':
    'आफ्नो वर्तमान ज्ञान र आवश्यकताअनुसार आधारभूत साक्षरतादेखि शिक्षण तथा शैक्षिक Automation सम्मको उपयुक्त तह छनोट गर्नुहोस्।',
  'levels.mantra': 'सिक्नुहोस् · अभ्यास · प्रगति',
  'levels.modulesCount': '{count} मोड्युल',
  'levels.stepsProgress': '{done}/5 चरण',
  'levels.ctaStart': 'सिकाइ सुरु गर्नुहोस्',
  'levels.ctaContinue': 'सिकाइ जारी राख्नुहोस्',

  // Audience section
  'audience.kicker': 'सबैका लागि समावेशी शिक्षा',
  'audience.heading': 'को–को सिक्न सक्छन्?',
  'audience.subtitle':
    'शिक्षक, विद्यार्थी, उद्यमी र पेशाकर्मी — कुनै पनि क्षेत्रका व्यक्तिले आफ्नो दैनिक आवश्यकताअनुसार AI सिक्न र प्रयोग गर्न सक्छन्।',
  'audience.exampleLabel': '{group} का लागि व्यावहारिक उदाहरण',
  'audience.makeMyGroup': 'मेरो समूह बनाउनुहोस्',
  'audience.viewRecommended': 'सुझाव गरिएको तह हेर्नुहोस्',
  'audience.savedOk': 'तपाईँको सिकाइ समूह सुरक्षित गरियो।',
  'audience.savedErr': 'सिकाइ समूह सुरक्षित गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।',

  // Learning Method
  'method.kicker': 'सिकाइको संरचना · 5-Step Practice',
  'method.heading': 'सिकाइको 5-चरण विधि',
  'method.flowLine': 'सिक्नुहोस् → हेर्नुहोस् → अभ्यास → परीक्षण → प्रयोग',
  'method.subtitleTail':
    'चरणहरू मार्फत Ai Sikau को व्यावहारिक सिकाइ यात्रा सहज रूपमा पूरा गर्नुहोस्।',

  // Why Ai Sikau & Certificate showcase
  'why.kicker': 'हाम्रो प्रतिबद्धता',
  'why.heading': 'किन Ai Sikau नै रोज्ने?',
  'why.subtitle':
    'नेपाली परिवेश, भाषा र वास्तविक आवश्यकतालाई केन्द्रमा राखेर तयार पारिएको सिकाइ अनुभव।',
  'why.certKicker': 'आधिकारिक प्रमाणपत्र',
  'why.certHeading': 'प्रत्येक तह पूरा गरेपछि QR प्रमाणित प्रमाणपत्र प्राप्त गर्नुहोस्',
  'why.certBody':
    'Basic, Intermediate र Advanced तीनवटै तहमा 60% वा सोभन्दा बढी अङ्क प्राप्त गरेपछि Sarbodaya Tech – Ai Sikau द्वारा जारी आधिकारिक डिजिटल प्रमाणपत्र डाउनलोड वा प्रिन्ट गर्न सक्नुहुन्छ।',
  'why.openCertPortal': 'प्रमाणपत्र पोर्टल खोल्नुहोस्',
  'why.verifyCert': 'प्रमाणपत्र जाँच गर्नुहोस्',
  'why.certPreviewTitle': 'सम्पन्नता प्रमाणपत्र',
  'why.certPreviewTracks': 'Basic · Intermediate · Advanced',
  'why.certPreviewId': 'QR प्रमाणित ID',
  'why.certPreviewSeal': 'आधिकारिक छाप',

  // FAQ
  'faq.kicker': 'सामान्य प्रश्नहरू',
  'faq.heading': 'Ai Sikau बारे अक्सर सोधिने प्रश्नहरू',
  'faq.subtitle':
    'नेपाली भाषामा व्यावहारिक AI सिकाइ, 3 तहको पाठ्यक्रम, 5-Step विधि, प्रमाणपत्र जाँच र सम्पर्कसम्बन्धी स्पष्ट जानकारी।',
  'faq.privacyLink': 'गोपनीयता नीति',

  // CTA & Contact
  'cta.kicker': 'आफ्नो पहिलो पाइला चाल्नुहोस्',
  'cta.heading': 'आजैबाट AI सिक्ने यात्रा सुरु गरौँ।',
  'cta.description':
    'आधारभूत साक्षरतादेखि व्यावसायिक उत्पादकत्व र Automation सम्मका कोर्सहरू हेर्नुहोस् र आफ्नो गतिमा सिकाइ अघि बढाउनुहोस्।',
  'cta.button': 'कोर्सहरू हेर्नुहोस्',
  'contact.kicker': 'सम्पर्क र कार्यशाला अनुरोध',
  'contact.heading': 'तालिम वा सहकार्यका लागि सम्पर्क गर्नुहोस्',
  'contact.subtitle':
    'व्यक्तिगत सिकाइ, विद्यालय, महिला उद्यमी समूह वा संस्थागत Offline कार्यशालाका लागि आफ्नो विवरण पठाउनुहोस्।',
  'contact.emailLabel': 'इमेल सम्पर्क',
  'contact.formatLabel': 'प्रशिक्षण ढाँचा',
  'contact.formatValue': 'Online र Offline (विद्यालय, संस्था तथा समुदाय)',
  'contact.savedInquiries': 'तपाईँले पठाउनुभएका सन्देशहरू ({count})',
  'contact.loginHeading': 'सन्देश पठाउन र प्रगति सुरक्षित गर्न लगइन गर्नुहोस्',
  'contact.loginDesc':
    'तपाईँको सिकाइ तहको प्रगति र प्रशिक्षण अनुरोधहरू सुरक्षित रूपमा भण्डारण गर्न Google खाताबाट लगइन गर्नुहोस्।',
  'contact.nameLabel': 'तपाईँको नाम',
  'contact.namePlaceholder': 'जस्तै: सिता शर्मा',
  'contact.groupLabel': 'तपाईँको समूह',
  'contact.levelLabel': 'रुचिको सिकाइ तह',
  'contact.modeLabel': 'सिकाइ माध्यम',
  'contact.modeHybrid': 'Online + Offline (दुवै)',
  'contact.modeOnline': 'Online मात्र',
  'contact.modeOffline': 'Offline कार्यशाला',
  'contact.messageLabel': 'जिज्ञासा वा प्रशिक्षण विवरण',
  'contact.messagePlaceholder':
    'तपाईँ वा तपाईँको संस्था के सिक्न चाहनुहुन्छ, छोटकरीमा लेख्नुहोस्...',
  'contact.sendBtn': 'सन्देश पठाउनुहोस्',
  'contact.sendingBtn': 'पठाउँदैछ...',
  'contact.errLogin': 'सन्देश पठाउन पहिले Google बाट लगइन गर्नुहोस्।',
  'contact.errName': 'कृपया कम्तीमा 2 अक्षरको नाम लेख्नुहोस्।',
  'contact.errMessage': 'कृपया कम्तीमा 10 अक्षरको जिज्ञासा वा सन्देश लेख्नुहोस्।',
  'contact.errGeneric': 'सन्देश पठाउन समस्या भयो। कृपया पुनः प्रयास गर्नुहोस्।',
  'contact.success':
    'तपाईँको सन्देश सफलतापूर्वक सुरक्षित भयो। Sarbodaya Tech टोलीले चाँडै सम्पर्क गर्नेछ।',

  // Footer
  'footer.aria': 'फुटर लिङ्कहरू',
  'footer.tagline': 'AI सिकौँ, बुझौँ र प्रयोग गरौँ — नेपालका लागि व्यावहारिक AI सिकाइ प्लेटफर्म।',
  'footer.privacy': 'गोपनीयता नीति',
  'footer.terms': 'नियम तथा सर्तहरू',
  'footer.copyright': '© 2026 Sarbodaya Tech – Ai Sikau. सर्वाधिकार सुरक्षित।',
  'footer.quizPreview': 'Quiz अभ्यास',
  'footer.reviewerPreview': 'समीक्षक दृश्य',
  'footer.verifyCert': 'प्रमाणपत्र जाँच',
  'footer.builtForNepal': 'नेपालमा व्यावहारिक AI साक्षरता प्रवर्द्धनका लागि निर्मित।',

  // Level Modal
  'levelModal.outcomeLabel': 'नतिजा',
  'levelModal.openPlayer': 'कोर्स प्लेयर खोल्नुहोस्',
  'levelModal.lessonsHeading': 'यस तहका मुख्य पाठहरू ({count} मोड्युल)',
  'levelModal.modulePrefix': 'मोड्युल {num}',
  'levelModal.exampleProject': 'उदाहरण प्रोजेक्ट: {title}',
  'levelModal.trackerHeading': 'सिकाइ प्रगति ट्र्याकर',
  'levelModal.trackerSub': 'सिक्नुहोस् → हेर्नुहोस् → अभ्यास → परीक्षण → प्रयोग चरणहरू चिन्ह लगाउनुहोस्',
  'levelModal.loginToTrack': 'प्रगति सुरक्षित गर्न लगइन गर्नुहोस्',
  'levelModal.startLevel': 'यो तह सुरु गर्नुहोस्',
  'levelModal.startingLevel': 'सुरु हुँदैछ...',
  'levelModal.stepsDone': '{done}/5 चरण पूरा',
  'levelModal.notesLabel': 'मेरो अध्ययन नोट (अधिकतम {max} अक्षर)',
  'levelModal.notesPlaceholder': 'यस तहमा सिक्न चाहेको मुख्य विषय वा लक्ष्य लेख्नुहोस्...',
  'levelModal.saveNote': 'नोट सुरक्षित गर्नुहोस्',
  'levelModal.errOfflineEnroll': 'अफलाइन अवस्थामा क्लाउड दर्ता गर्न सकिँदैन; स्थानीय सिकाइ भने उपलब्ध छ।',
  'levelModal.errProfileEnroll': 'प्रोफाइल विवरण तयार नभएकोले तह सुरु गर्न सकिएन।',
  'levelModal.enrolledOk': 'यो सिकाइ तह तपाईँको खातामा सुरु गरियो।',
  'levelModal.enrollErr': 'तह सुरु गर्न समस्या भयो। कृपया पुनः प्रयास गर्नुहोस्।',
  'levelModal.errStep': 'प्रोफाइल वा इन्टरनेट जडान तयार नभएकोले क्लाउड चरण अद्यावधिक गर्न सकिएन।',
  'levelModal.errStepGeneric': 'चरण अद्यावधिक गर्न समस्या भयो।',
  'levelModal.errOfflineNotes': 'अफलाइन अवस्थामा क्लाउड नोट सुरक्षित गर्न सकिँदैन।',
  'levelModal.errProfileNotes': 'प्रोफाइल विवरण लोड नभएकोले नोट सुरक्षित गर्न सकिएन।',
  'levelModal.notesSaved': 'अध्ययन नोट सुरक्षित गरियो।',
  'levelModal.notesErr': 'अध्ययन नोट सुरक्षित गर्न सकिएन। कृपया पुनः प्रयास गर्नुहोस्।',

  // Legal Modal
  'legal.privacyTitle': 'गोपनीयता नीति',
  'legal.termsTitle': 'नियम तथा सर्तहरू',
  'legal.privacyP1':
    'Sarbodaya Tech – Ai Sikau ले तपाईँको व्यक्तिगत गोपनीयताको सम्मान गर्दछ। Google Sign-In मार्फत लगइन गर्दा प्राप्त हुने नाम, सिकाइ तहको प्रगति र तपाईँले पठाउनुभएको प्रशिक्षण सन्देश मात्र तपाईँको सिकाइ अनुभव सुरक्षित राख्न प्रयोग गरिन्छ।',
  'legal.privacyP2':
    'तपाईँको सिकाइ विवरण तेस्रो पक्षलाई बिक्री वा अनाधिकृत रूपमा साझा गरिँदैन। सिकाइसँग सम्बन्धित कुनै पनि प्रश्नका लागि hello@sarbodayatech.com मा सम्पर्क गर्न सक्नुहुन्छ।',
  'legal.termsP1':
    'Ai Sikau प्लेटफर्ममा उपलब्ध शैक्षिक सामग्रीहरू व्यक्तिगत अध्ययन, शिक्षण र सकारात्मक सीप विकासका लागि तयार पारिएका हुन्।',
  'legal.termsP2':
    'प्रयोगकर्ताहरूले AI उपकरणहरूको प्रयोग गर्दा नैतिकता, तथ्य जाँच र स्थानीय कानुनी मापदण्डको पालना गर्नुपर्नेछ। Sarbodaya Tech ले शैक्षिक सामग्री समयअनुसार अद्यावधिक गर्ने अधिकार सुरक्षित राख्दछ।',

  // Stages & Course Player
  'stage.learn': 'सिक्नुहोस्',
  'stage.watch': 'हेर्नुहोस्',
  'stage.practice': 'अभ्यास',
  'stage.test': 'परीक्षण',
  'stage.apply': 'प्रयोग',
  'stage.status.completed': 'सम्पन्न',
  'stage.status.in_progress': 'अध्ययनरत',
  'stage.status.blocked': 'पुनः प्रयास आवश्यक',
  'stage.status.available': 'उपलब्ध',
  'stage.status.locked': 'लक',
  'player.backToDashboard': 'ड्यासबोर्ड',
  'player.backToHome': 'गृहपृष्ठ',
  'player.stageBarAria': 'सिकाइ चरणहरू',
  'player.subPartsAria': 'Learn पाठका साना भागहरू',
  'player.objectivesHeading': 'सिकाइ उद्देश्य',
  'player.prevPart': 'अघिल्लो भाग',
  'player.nextPart': 'अर्को भाग',
  'player.startEnroll': 'दर्ता सुरु गर्नुहोस्',
  'player.googleLogin': 'Google लगइन',
  'player.progressLabel': 'प्रगति',
  'player.openPracticeLab': 'अभ्यास प्रयोगशाला खोल्नुहोस्',
  'player.openQuiz': 'परीक्षण सुरु गर्नुहोस्',
  'player.notesHeading': 'मेरो अध्ययन नोट',
  'player.saveNotes': 'नोट सुरक्षित गर्नुहोस्',
  'player.markComplete': 'पूर्ण भयो भनी चिन्ह लगाउनुहोस्',

  // Dashboard
  'dashboard.tabLearning': 'मेरो सिकाइ',
  'dashboard.tabNotes': 'अध्ययन नोटहरू',
  'dashboard.tabCertificates': 'प्रमाणपत्र',
  'dashboard.tabProfile': 'प्रोफाइल र सेटिङ',
  'dashboard.welcome': 'स्वागत छ, {name}',
  'dashboard.continueLearning': 'सिकाइ जारी राख्नुहोस्',
  'dashboard.exploreLevels': 'सिकाइ तहहरू हेर्नुहोस्',
  'dashboard.signInTitle': 'आफ्नो सिकाइ ड्यासबोर्ड हेर्नुहोस्',
  'dashboard.signInDesc':
    'तपाईँको प्रगति, सुरक्षित नोट्स, अभ्यास र प्रमाणपत्रहरू सुरक्षित राख्न Google खाताबाट लगइन गर्नुहोस्।',
  'dashboard.completedLevels': 'सम्पन्न तह',
  'dashboard.activeLevel': 'सक्रिय तह',
  'dashboard.totalProgress': 'कुल प्रगति',
  'dashboard.savedNotesCount': 'सुरक्षित नोट्स',
  'dashboard.noInquiries': 'तपाईँले अहिलेसम्म कुनै कार्यशाला अनुरोध पठाउनुभएको छैन।',
  'dashboard.profileSaved': 'प्रोफाइल सुरक्षित गरियो।',

  // Practice & Quiz & Exam & Verify
  'practice.title': 'व्यावहारिक अभ्यास प्रयोगशाला',
  'practice.backToCourse': 'कोर्समा फर्कनुहोस्',
  'practice.submit': 'जवाफ बुझाउनुहोस्',
  'practice.reset': 'पुनः सुरु गर्नुहोस्',
  'practice.savedLocal': 'यस उपकरणमा सुरक्षित गरियो',
  'quiz.title': 'स्व-मूल्याङ्कन क्विज',
  'quiz.start': 'क्विज सुरु गर्नुहोस्',
  'quiz.nextQuestion': 'अर्को प्रश्न',
  'quiz.prevQuestion': 'अघिल्लो प्रश्न',
  'quiz.submitQuiz': 'क्विज बुझाउनुहोस्',
  'quiz.score': 'तपाईँको अङ्क',
  'quiz.passed': 'उत्तीर्ण',
  'quiz.needsRetry': 'पुनः प्रयास गर्नुहोस्',
  'quiz.retake': 'पुनः दिनुहोस्',
  'quiz.backToLesson': 'पाठमा फर्कनुहोस्',
  'workshop.title': 'मूल्याङ्कन तथा प्रमाणपत्र पोर्टल',
  'workshop.masterExamTitle': 'Master Exam (26 प्रश्न)',
  'verify.title': 'प्रमाणपत्र जाँच',
  'verify.subtitle':
    'Sarbodaya Tech – Ai Sikau द्वारा जारी प्रमाणपत्र ID राखेर वास्तविकता जाँच गर्नुहोस्।',
  'verify.inputLabel': 'प्रमाणपत्र ID',
  'verify.inputPlaceholder': 'जस्तै: AI-2026-XXXXXX',
  'verify.button': 'प्रमाणपत्र जाँच गर्नुहोस्',
  'verify.checking': 'जाँच हुँदैछ...',

  // PWA & Network
  'pwa.install': 'App राख्नुहोस्',
  'pwa.installFull': 'Ai Sikau App इन्स्टल गर्नुहोस्',
  'pwa.offlineBanner': 'तपाईँ अहिले Offline हुनुहुन्छ। स्थानीय पाठ र प्रगति उपलब्ध छन्।',
  'pwa.onlineStatus': 'Online',
  'pwa.offlineStatus': 'Offline',
  'pwa.updateAvailable': 'नयाँ संस्करण उपलब्ध छ।',
  'pwa.reload': 'अपडेट गर्नुहोस्',
  'pwa.later': 'पछि',
  'pwa.updating': 'अपडेट हुँदैछ...',
  'pwa.offlineBadge': 'Offline – उपलब्ध स्थानीय सामग्री प्रयोग हुँदैछ',
  'pwa.reconnectedBadge': 'Reconnected – इन्टरनेट पुनः जोडियो',
  'pwa.onlineBadge': 'Online – इन्टरनेट जडान छ',
  'pwa.offlineNote':
    'अफलाइनमा कोर्स संरचना र IndexedDB अभ्यास चल्छ; Google लगइन र क्लाउड सिंकका लागि इन्टरनेट चाहिन्छ।',
  'pwa.reconnectedNote': 'तपाईँको डेटा सिंक स्थिति तल सूचकमा देखिनेछ।',
  'pwa.offlineReadyNote':
    'Ai Sikau आवश्यक स्थानीय प्रयोगका लागि तयार भयो (अभ्यास डेटा यस उपकरणमा सुरक्षित रहन्छ)।',
  'pwa.dismissNotice': 'सूचना बन्द गर्नुहोस्',
  'pwa.iosTitle': 'iPhone / iPad मा Ai Sikau थप्नुहोस्',
  'pwa.iosStep1Pre': 'Safari को तल वा माथि रहेको',
  'pwa.iosStep1Post': 'बटन थिच्नुहोस्।',
  'pwa.iosStep2Pre': 'तल स्क्रोल गरी',
  'pwa.iosStep2Post': 'छान्नुहोस्।',
  'unavailable.badgeOnline': 'अमान्य वा अनुपलब्ध मार्ग',
  'unavailable.badgeOffline': 'Offline – यो पाठ वा सुविधाका लागि इन्टरनेट आवश्यक छ।',
  'unavailable.title': 'पृष्ठ उपलब्ध छैन',
  'unavailable.titleOffline': 'यो मार्ग हाल अफलाइनमा उपलब्ध छैन',
  'unavailable.desc': 'तपाईँको खोजिएको मार्ग भेटिएन। तलका उपलब्ध सिकाइ पृष्ठहरूमध्ये एउटा रोज्नुहोस्।',
  'unavailable.descOffline':
    'तपाईँ हाल अफलाइन हुनुहुन्छ। स्थानीय रूपमा उपलब्ध गृहपृष्ठ, Course Player वा Practice Lab बाट सिकाइ जारी राख्न सक्नुहुन्छ।',
  'unavailable.homeBtn': 'गृहपृष्ठमा फर्कनुहोस्',
  'error.title': 'केही प्राविधिक समस्या आयो',
  'error.desc':
    'डेटा लोड वा सुरक्षित गर्ने क्रममा प्राविधिक त्रुटि भयो। कृपया पृष्ठ पुनः लोड गर्नुहोस् वा पुनः प्रयास गर्नुहोस्।',
  'error.reloadBtn': 'पृष्ठ पुनः लोड गर्नुहोस्',

  // Certificate verification extended
  'verify.heading': 'सार्वजनिक प्रमाणपत्र प्रमाणीकरण',
  'verify.desc':
    'Sarbodaya Tech – Ai Sikau द्वारा जारी प्रमाणपत्रको प्रामाणिकता जाँच गर्न Certificate ID प्रविष्ट गर्नुहोस्। गोपनीयता सुरक्षाका लागि फोन नम्बर, इमेल वा परीक्षा अङ्कहरू सार्वजनिक रूपमा देखाइँदैन।',
  'verify.placeholder': 'जस्तै: ASW-ABC123-...',
  'verify.checkingDb': 'प्रणालीबाट प्रमाणपत्र अभिलेख जाँच हुँदैछ...',
  'verify.validBanner': 'प्रमाणित तथा वैध प्रमाणपत्र',
  'verify.revokedBanner': 'रद्द गरिएको प्रमाणपत्र',
  'verify.holderLabel': 'प्रमाणपत्र प्राप्तकर्ताको नाम',
  'verify.levelLabel': 'प्रमाणपत्र तह',
  'verify.idLabel': 'प्रमाणपत्र नम्बर (Certificate ID)',
  'verify.issuedLabel': 'जारी मिति',
  'verify.statusLabel': 'प्रमाणीकरण स्थिति',
  'verify.typeLabel': 'प्रमाणपत्रको प्रकार',
  'verify.typeRegularLms': 'Ai Sikau Regular LMS Certificate (नियमित LMS प्रमाणपत्र)',
  'verify.typeWardOfficial': 'Ward Official Certificate (वडा आधिकारिक प्रमाणपत्र)',
  'verify.statusValid': 'मान्य / वैध',
  'verify.statusRevoked': 'अमान्य / रद्द',
  'verify.errInvalidFormatTitle': 'अमान्य प्रमाणपत्र ID ढाँचा',
  'verify.errInvalidFormatBody':
    'प्रमाणपत्र नम्बरमा अक्षर, अङ्क, हाइफन (-) वा अन्डरस्कोर (_) मात्र हुनुपर्छ।',
  'verify.errRulesTitle': 'सार्वजनिक प्रमाणीकरण सेवा अझै सक्रिय भएको छैन',
  'verify.errRulesBody':
    'Firestore Security Rules सक्रिय भएपछि सार्वजनिक प्रमाणपत्र जाँच उपलब्ध हुनेछ।',
  'verify.errNotFoundTitle': 'यो प्रमाणपत्र फेला परेन',
  'verify.errNotFoundBody':
    'प्रमाणपत्र नम्बर "{id}" प्रणालीमा दर्ता भएको भेटिएन। ठूला अक्षर (जस्तै: ASW-...) ठीकसँग मिलान गरी पुनः जाँच गर्नुहोस्। हालै प्राप्त प्रमाणपत्र भए लगइन गरी प्रमाणपत्र पोर्टल खोल्नुहोस्।',
  'verify.checkPortalBtn': 'प्रमाणपत्र पोर्टलमा सिङ्क जाँच गर्नुहोस्',

  // Dashboard extended
  'dashboard.loading': 'तपाईँको सिकाइ ड्यासबोर्ड र स्थानीय IndexedDB प्रगति लोड हुँदैछ...',
  'dashboard.loadErrTitle': 'ड्यासबोर्ड प्रगति लोड गर्न समस्या भयो',
  'dashboard.loadErrDesc': 'स्थानीय IndexedDB बाट सिकाइ प्रगति पढ्न सकिएन।',
  'dashboard.aria': 'शिक्षार्थी ड्यासबोर्ड',
  'dashboard.menuAria': 'ड्यासबोर्ड मेनु',
  'dashboard.sidebarAria': 'ड्यासबोर्ड साइडबार',
  'dashboard.verifiedMode': 'प्रमाणित सिकाइ ड्यासबोर्ड',
  'dashboard.guestMode': 'अतिथि स्थानीय ड्यासबोर्ड (Guest Mode)',
  'dashboard.guestNotice':
    'तपाईँको हालको सिकाइ प्रगति यस ब्राउजरको स्थानीय भण्डारणमा मात्र सुरक्षित छ। Google खाताबाट लगइन गर्दा अतिथि प्रगति खातामा स्वतः स्थानान्तरण हुँदैन।',
  'dashboard.tabOverview': 'ड्यासबोर्ड',
  'dashboard.tabInquiries': 'तालिम अनुरोध',
  'dashboard.authRequiredTitle': 'यो खण्डका लागि Google लगइन आवश्यक छ',
  'dashboard.authRequiredDesc':
    'अध्ययन नोट्स, तालिम अनुरोध र प्रोफाइल सेटिङ तपाईँको व्यक्तिगत Google खातामा सुरक्षित हुन्छन्। ड्यासबोर्ड र मेरो सिकाइ प्रगति भने अतिथि मोडमा पनि हेर्न सकिन्छ।',
  'dashboard.backToOverview': 'प्रगति ड्यासबोर्डमा फर्कनुहोस्',
  'dashboard.overallProgressLabel': 'समग्र सिकाइ प्रगति',
  'dashboard.congratsTitle': 'हार्दिक बधाई छ! सबै सिकाइ तह पूरा गर्नुभयो',
  'dashboard.startNewJourney': 'नयाँ सिकाइ यात्रा सुरु गर्नुहोस्',
  'dashboard.levelsSummaryHeading': 'सबै 3 सिकाइ तहको संक्षिप्त अवस्था',
  'dashboard.learningSubMeta': 'सिकाइ प्रगति विवरण (85 चरण एकाइ · 17 मोड्युल)',
  'dashboard.notesSubtitle':
    'प्रत्येक सिकाइ तहका लागि आफ्ना व्यक्तिगत नोट, प्रश्न वा सिकाइ लक्ष्य सुरक्षित राख्नुहोस्।',
  'dashboard.inquiriesSubtitle':
    'यदि तपाईँ व्यक्तिगत सिकाइ, विद्यालय तालिम वा कार्यशालाबारे बुझ्न चाहनुहुन्छ भने अनुरोध पठाउनुहोस्।',
  'dashboard.profileTitle': 'मेरो प्रोफाइल',
  'dashboard.profileKicker': 'खाता तथा सिकाइ प्राथमिकता',

  // Practice extended
  'practice.aria': 'अभ्यास प्रयोगशाला',
  'practice.prevActivity': 'अघिल्लो अभ्यास',
  'practice.nextActivity': 'अर्को अभ्यास',
  'practice.lastActivity': 'तहको अन्तिम अभ्यास',

  // Course Player extended
  'player.nextPartWithLabel': 'अर्को भाग: {label}',
  'player.fullPracticeLab': 'पूर्ण अभ्यास प्रयोगशाला (Practice Lab)',
  'player.openQuizBtn': 'Test क्विज सुरु गर्नुहोस्',
  'player.viewQuizHistory': 'क्विज नतिजा र इतिहास हेर्नुहोस्',
  'player.shareQuizSuccess': 'क्विज सफलता सेयर गर्नुहोस्',

  // Quiz & Workshop extended
  'quiz.aria': 'Test चरण क्विज मूल्याङ्कन',
  'quiz.passCriteria': 'उत्तीर्ण मापदण्ड: {percent}%',
  'quiz.practiceDisclaimer':
    '(अभ्यास क्विज मात्र: यसले आधिकारिक कार्यशाला प्रमाणपत्र मूल्याङ्कन वा प्रमाणपत्र अभिलेख परिवर्तन गर्दैन।)',
  'quiz.submitConfirm': 'के तपाईँ क्विज बुझाउन निश्चित हुनुहुन्छ?',
  'quiz.resumeRunning': 'चलिरहेको क्विजमा फर्कनुहोस्',
  'quiz.passedBanner': 'बधाई छ! तपाईँ उत्तीर्ण हुनुभयो',
  'quiz.failedBanner': 'उत्तीर्ण हुन {percent}% आवश्यक छ',
  'quiz.historyHeading': 'सुरक्षित स्थानीय क्विज प्रयास इतिहास',
  'workshop.startAssessment': 'मूल्याङ्कन सुरु गर्नुहोस्',
  'workshop.submitAssessment': 'मूल्याङ्कन बुझाउनुहोस्',
  'workshop.submitting': 'मूल्याङ्कन हुँदैछ...',
  'workshop.downloadPdf': 'PDF डाउनलोड',
  'workshop.diagnosticsHeading': 'तहगत सिकाइ मूल्याङ्कन र सुधार सुझाव',

  // SEO titles
  'seo.homeTitle': 'Ai Sikau – नेपाली AI सिकाइ प्लेटफर्म | Sarbodaya Tech',
  'seo.courseTitle': 'कोर्स प्लेयर – Ai Sikau | Sarbodaya Tech',
  'seo.practiceTitle': 'अभ्यास प्रयोगशाला – Ai Sikau | Sarbodaya Tech',
  'seo.quizTitle': 'क्विज कार्यक्षेत्र – Ai Sikau | Sarbodaya Tech',
  'seo.dashboardTitle': 'शिक्षार्थी ड्यासबोर्ड – Ai Sikau | Sarbodaya Tech',
  'seo.workshopTitle': 'मूल्याङ्कन र प्रमाणपत्र पोर्टल – Ai Sikau',
  'seo.verifyTitle': 'प्रमाणपत्र जाँच – Ai Sikau',
  'seo.plannerTitle': 'AI पाठ योजनाकार – Ai Sikau',
  'seo.reviewerTitle': 'समीक्षक दृश्य – Ai Sikau',
  'seo.adminTitle': 'प्रशासक CMS प्यानल – Ai Sikau',
  'seo.unavailableTitle': 'पृष्ठ उपलब्ध छैन – Ai Sikau',
} as const;

export type TranslationKey = keyof typeof NE_DICT;

const EN_DICT: Record<TranslationKey, string> = {
  // Brand & common
  'brand.orgPrefix': 'Sarbodaya Tech –',
  'common.close': 'Close',
  'common.cancel': 'Cancel',
  'common.save': 'Save',
  'common.saving': 'Saving...',
  'common.loading': 'Loading...',
  'common.processing': 'Working...',
  'common.retry': 'Try Again',
  'common.back': 'Back',
  'common.next': 'Next',
  'common.prev': 'Prev',
  'common.open': 'Open',
  'common.done': 'Done',
  'common.understood': 'Got it',
  'common.copy': 'Copy',
  'common.share': 'Share',
  'common.print': 'Print',
  'common.download': 'Download',
  'common.verify': 'Verify',
  'common.switchLanguage': 'Switch language',
  'common.nepali': 'नेपाली',
  'common.english': 'English',
  'common.modules': 'Modules',
  'common.module': 'Module',
  'common.level': 'Level',
  'common.steps': 'Steps',
  'common.lesson': 'Lesson',
  'common.learner': 'Learner',
  'common.online': 'Online',
  'common.offline': 'Offline',
  'common.selected': 'Selected',
  'common.enrolled': 'Enrolled',
  'common.inProgress': 'In Progress',
  'common.completed': 'Completed',
  'common.locked': 'Locked',
  'common.sent': 'Sent',
  'common.contentInNepaliNote':
    'Lesson notes and assessment questions are currently written in simple Nepali with English AI terms.',

  // Navigation
  'nav.ariaMain': 'Main menu',
  'nav.ariaMobile': 'Mobile menu',
  'nav.ariaMobileDialog': 'Mobile navigation menu',
  'nav.ariaMobileBottom': 'Mobile learning navigation',
  'nav.home': 'Home',
  'nav.about': 'About',
  'nav.courses': 'Courses',
  'nav.levels': 'Levels',
  'nav.contact': 'Contact',
  'nav.dashboard': 'Dashboard',
  'nav.certificate': 'Certificate',
  'nav.certificatePortal': 'Certificate Portal',
  'nav.admin': 'Admin',
  'nav.adminPanel': 'Admin CMS',
  'nav.practice': 'Practice',
  'nav.profile': 'Profile',
  'nav.myProfile': 'My Profile',
  'nav.openProfileMenuAria': '{name} — Open profile menu',
  'nav.workspaceAccessTitle': 'Workspace Access',
  'nav.workspaceAccessDesc': 'Open your learning dashboard or authorized admin controls from your profile.',
  'nav.openDashboardOverview': 'Open Dashboard',
  'nav.login': 'Sign In',
  'nav.loginWithGoogle': 'Sign in with Google',
  'nav.logout': 'Sign Out',
  'nav.openMenu': 'Open menu',
  'nav.closeMenu': 'Close menu',
  'nav.openDashboard': 'Open dashboard',
  'nav.openDashboardAria': '{name} — Open dashboard',
  'nav.bottomHomeAria': 'Home',
  'nav.bottomCoursesAria': 'Learning levels or active lesson',
  'nav.bottomPracticeAria': 'Practice lab',
  'nav.bottomCertAria': 'Certificate portal',
  'nav.bottomProfileSignedIn': 'Full dashboard',
  'nav.bottomProfileSignedOut': 'Dashboard and sign in',

  // Hero
  'hero.tagline': 'Sarbodaya Tech · Ai Sikau Learning Platform',
  'hero.headline': 'Learn AI. Understand AI. Apply AI.',
  'hero.subheadline': 'Build AI Skills. Transform Learning. Create the Future.',
  'hero.lead':
    'Understand AI clearly in plain language and apply it practically in daily life, study, and teaching.',
  'hero.ctaStart': 'Start Learning',
  'hero.ctaExplore': 'Explore Courses',
  'hero.meta1': 'Clear Nepali & English UI',
  'hero.meta2': 'Basic to Advanced',
  'hero.meta3': 'Online & Offline',
  'hero.levelsCountTitle': '3 Course Levels',
  'hero.levelsCountSub': 'Basic · Intermediate · Advanced',
  'hero.practiceRegionAria': '5-Step Practice stages',
  'hero.practiceLabel': '5-Step Practice · {current}/{total}',
  'hero.prevStep': 'Previous step',
  'hero.nextStep': 'Next step',
  'hero.stepSelectAria': 'Select step',
  'hero.stepIndexAria': 'Step {index}: {label}',
  'hero.certTitle': 'Verified Certificate',
  'hero.certSub': 'QR verifiable official certificate',

  // About
  'about.kicker': 'About the Platform',
  'about.heading': 'What is Ai Sikau?',
  'about.primary':
    'Ai Sikau is a Nepali-first practical AI learning platform operated by Sarbodaya Tech. It makes complex technical ideas approachable through clear explanations, live demonstrations, and hands-on practice.',
  'about.secondary':
    'Many assume AI is only for programmers or technical specialists. Ai Sikau helps students, teachers, entrepreneurs, and community members use AI safely and confidently in everyday study, work, and business.',
  'about.imgAlt': 'Hands-on AI learning setup with notebook and digital tablet',
  'about.imgFallback': 'Ai Sikau — Simple & practical approach',
  'about.p1Title': 'Clear Explanations',
  'about.p1Body': 'Everyday concepts explained without unnecessary jargon.',
  'about.p2Title': 'Live Demos',
  'about.p2Body': 'Real AI Tools demonstrated step by step in every lesson.',
  'about.p3Title': 'Practical Learning',
  'about.p3Body': 'Workshops connected directly to daily study and careers.',

  // Courses / Learning levels section
  'levels.kicker': 'Our AI Courses',
  'levels.heading': 'Three Learning Levels',
  'levels.subtitle':
    'Choose the track that matches your current goals — from foundational AI literacy to teaching workflows and Automation.',
  'levels.mantra': 'Learn · Practice · Grow',
  'levels.modulesCount': '{count} Modules',
  'levels.stepsProgress': '{done}/5 steps',
  'levels.ctaStart': 'Start Learning',
  'levels.ctaContinue': 'Continue Learning',

  // Audience section
  'audience.kicker': 'Inclusive Learning for Everyone',
  'audience.heading': 'Who Can Learn?',
  'audience.subtitle':
    'Teachers, students, entrepreneurs, and professionals — anyone can build practical AI skills tailored to their daily work.',
  'audience.exampleLabel': 'Practical example for {group}',
  'audience.makeMyGroup': 'Set as my group',
  'audience.viewRecommended': 'View Recommended Level',
  'audience.savedOk': 'Your learning group has been saved.',
  'audience.savedErr': 'Could not save your learning group. Please try again.',

  // Learning Method
  'method.kicker': 'Learning Structure · 5-Step Practice',
  'method.heading': 'The 5-Step Learning Method',
  'method.flowLine': 'Learn → Watch → Practice → Test → Apply',
  'method.subtitleTail':
    'progress smoothly through every Ai Sikau lesson with practical hands-on stages.',

  // Why Ai Sikau & Certificate showcase
  'why.kicker': 'Our Commitment',
  'why.heading': 'Why Choose Ai Sikau?',
  'why.subtitle':
    'A practical learning experience crafted around real Nepali contexts, language clarity, and everyday outcomes.',
  'why.certKicker': 'Verified Certificate',
  'why.certHeading': 'Earn a QR verifiable certificate after completing each level',
  'why.certBody':
    'Score 60% or higher on the Basic, Intermediate, or Advanced assessment to download or print an official digital certificate issued by Sarbodaya Tech – Ai Sikau.',
  'why.openCertPortal': 'Open Certificate Portal',
  'why.verifyCert': 'Verify a Certificate',
  'why.certPreviewTitle': 'Certificate of Completion',
  'why.certPreviewTracks': 'Basic · Intermediate · Advanced',
  'why.certPreviewId': 'QR Verifiable ID',
  'why.certPreviewSeal': 'Official Seal',

  // FAQ
  'faq.kicker': 'Frequently Asked Questions',
  'faq.heading': 'Common Questions About Ai Sikau',
  'faq.subtitle':
    'Clear answers about practical AI learning, the 3 course levels, the 5-Step method, certificate verification, and workshops.',
  'faq.privacyLink': 'Privacy Policy',

  // CTA & Contact
  'cta.kicker': 'Take Your First Step',
  'cta.heading': 'Start your AI learning journey today.',
  'cta.description':
    'Explore structured courses from foundational AI literacy to workplace productivity and Automation at your own pace.',
  'cta.button': 'Explore Courses',
  'contact.kicker': 'Contact & Workshop Requests',
  'contact.heading': 'Get in touch for training or collaboration',
  'contact.subtitle':
    'Share your details for individual guidance, school trainings, women entrepreneur groups, or institutional Offline workshops.',
  'contact.emailLabel': 'Email',
  'contact.formatLabel': 'Training Format',
  'contact.formatValue': 'Online & Offline (Schools, institutions & communities)',
  'contact.savedInquiries': 'Your sent messages ({count})',
  'contact.loginHeading': 'Sign in to send a message and save progress',
  'contact.loginDesc':
    'Sign in with Google to securely store your course progress and training inquiries.',
  'contact.nameLabel': 'Your Name',
  'contact.namePlaceholder': 'e.g. Sita Sharma',
  'contact.groupLabel': 'Your Group',
  'contact.levelLabel': 'Interested Level',
  'contact.modeLabel': 'Training Mode',
  'contact.modeHybrid': 'Online + Offline (Both)',
  'contact.modeOnline': 'Online Only',
  'contact.modeOffline': 'Offline Workshop',
  'contact.messageLabel': 'Question or Workshop Details',
  'contact.messagePlaceholder':
    'Briefly tell us what you or your organization would like to learn...',
  'contact.sendBtn': 'Send Message',
  'contact.sendingBtn': 'Sending...',
  'contact.errLogin': 'Please sign in with Google before sending a message.',
  'contact.errName': 'Please enter a name with at least 2 characters.',
  'contact.errMessage': 'Please write a message with at least 10 characters.',
  'contact.errGeneric': 'Could not send your message. Please try again.',
  'contact.success':
    'Your message has been saved. The Sarbodaya Tech team will get back to you soon.',

  // Footer
  'footer.aria': 'Footer links',
  'footer.tagline': 'Learn AI. Understand AI. Apply AI. — Practical AI learning for Nepal.',
  'footer.privacy': 'Privacy Policy',
  'footer.terms': 'Terms & Conditions',
  'footer.copyright': '© 2026 Sarbodaya Tech – Ai Sikau. All rights reserved.',
  'footer.quizPreview': 'Quiz Preview',
  'footer.reviewerPreview': 'Reviewer UI',
  'footer.verifyCert': 'Verify Certificate',
  'footer.builtForNepal': 'Built to promote practical AI literacy in Nepal.',

  // Level Modal
  'levelModal.outcomeLabel': 'Outcome',
  'levelModal.openPlayer': 'Open Course Player',
  'levelModal.lessonsHeading': 'Core Lessons ({count} Modules)',
  'levelModal.modulePrefix': 'Module {num}',
  'levelModal.exampleProject': 'Example Project: {title}',
  'levelModal.trackerHeading': 'Learning Progress Tracker',
  'levelModal.trackerSub': 'Mark Learn → Watch → Practice → Test → Apply stages as you finish',
  'levelModal.loginToTrack': 'Sign in to save progress',
  'levelModal.startLevel': 'Start This Level',
  'levelModal.startingLevel': 'Starting...',
  'levelModal.stepsDone': '{done}/5 steps done',
  'levelModal.notesLabel': 'My Study Notes (max {max} chars)',
  'levelModal.notesPlaceholder': 'Write the key topic or goal you want to learn in this level...',
  'levelModal.saveNote': 'Save Notes',
  'levelModal.errOfflineEnroll': 'Cloud enrollment is unavailable offline; local study still works.',
  'levelModal.errProfileEnroll': 'Your profile is not ready yet, so this level could not be started.',
  'levelModal.enrolledOk': 'This learning level has been added to your account.',
  'levelModal.enrollErr': 'Could not start this level. Please try again.',
  'levelModal.errStep': 'Internet connection or profile is not ready to update cloud progress.',
  'levelModal.errStepGeneric': 'Could not update step progress.',
  'levelModal.errOfflineNotes': 'Cloud notes cannot be saved while offline.',
  'levelModal.errProfileNotes': 'Your profile is still loading, so notes could not be saved.',
  'levelModal.notesSaved': 'Study notes saved.',
  'levelModal.notesErr': 'Could not save notes. Please try again.',

  // Legal Modal
  'legal.privacyTitle': 'Privacy Policy',
  'legal.termsTitle': 'Terms & Conditions',
  'legal.privacyP1':
    'Sarbodaya Tech – Ai Sikau respects your privacy. Your name from Google Sign-In, course progress, and training inquiries are used only to save and personalize your learning experience.',
  'legal.privacyP2':
    'Your learning records are never sold or shared with unauthorized third parties. For any privacy questions, contact hello@sarbodayatech.com.',
  'legal.termsP1':
    'Educational resources on Ai Sikau are prepared for personal study, teaching, and constructive skill development.',
  'legal.termsP2':
    'Learners are expected to apply ethical standards, fact-checking, and local laws when using AI Tools. Sarbodaya Tech reserves the right to update course materials over time.',

  // Stages & Course Player
  'stage.learn': 'Learn',
  'stage.watch': 'Watch',
  'stage.practice': 'Practice',
  'stage.test': 'Test',
  'stage.apply': 'Apply',
  'stage.status.completed': 'Completed',
  'stage.status.in_progress': 'In Progress',
  'stage.status.blocked': 'Retry Needed',
  'stage.status.available': 'Available',
  'stage.status.locked': 'Locked',
  'player.backToDashboard': 'Dashboard',
  'player.backToHome': 'Home',
  'player.stageBarAria': 'Learning stages',
  'player.subPartsAria': 'Learn lesson parts',
  'player.objectivesHeading': 'Learning Objectives',
  'player.prevPart': 'Prev part',
  'player.nextPart': 'Next part',
  'player.startEnroll': 'Enroll Now',
  'player.googleLogin': 'Google Sign In',
  'player.progressLabel': 'Progress',
  'player.openPracticeLab': 'Open Practice Lab',
  'player.openQuiz': 'Start Quiz',
  'player.notesHeading': 'My Study Notes',
  'player.saveNotes': 'Save Notes',
  'player.markComplete': 'Mark Complete',

  // Dashboard
  'dashboard.tabLearning': 'My Learning',
  'dashboard.tabNotes': 'Study Notes',
  'dashboard.tabCertificates': 'Certificates',
  'dashboard.tabProfile': 'Profile & Settings',
  'dashboard.welcome': 'Welcome, {name}',
  'dashboard.continueLearning': 'Continue Learning',
  'dashboard.exploreLevels': 'Explore Levels',
  'dashboard.signInTitle': 'Access your Learner Dashboard',
  'dashboard.signInDesc':
    'Sign in with Google to save your progress, study notes, practice work, and certificates.',
  'dashboard.completedLevels': 'Completed Levels',
  'dashboard.activeLevel': 'Active Level',
  'dashboard.totalProgress': 'Overall Progress',
  'dashboard.savedNotesCount': 'Saved Notes',
  'dashboard.noInquiries': 'You have not sent any workshop inquiries yet.',
  'dashboard.profileSaved': 'Profile saved.',

  // Practice & Quiz & Exam & Verify
  'practice.title': 'Hands-on Practice Lab',
  'practice.backToCourse': 'Back to Course',
  'practice.submit': 'Submit Answer',
  'practice.reset': 'Reset',
  'practice.savedLocal': 'Saved on this device',
  'quiz.title': 'Self-Assessment Quiz',
  'quiz.start': 'Start Quiz',
  'quiz.nextQuestion': 'Next Question',
  'quiz.prevQuestion': 'Previous Question',
  'quiz.submitQuiz': 'Submit Quiz',
  'quiz.score': 'Your Score',
  'quiz.passed': 'Passed',
  'quiz.needsRetry': 'Needs Retry',
  'quiz.retake': 'Retake',
  'quiz.backToLesson': 'Back to Lesson',
  'workshop.title': 'Assessment & Certificate Portal',
  'workshop.masterExamTitle': 'Master Exam (26 Questions)',
  'verify.title': 'Certificate Verification',
  'verify.subtitle':
    'Enter a certificate ID issued by Sarbodaya Tech – Ai Sikau to verify its authenticity.',
  'verify.inputLabel': 'Certificate ID',
  'verify.inputPlaceholder': 'e.g. AI-2026-XXXXXX',
  'verify.button': 'Verify Certificate',
  'verify.checking': 'Checking...',

  // PWA & Network
  'pwa.install': 'Install App',
  'pwa.installFull': 'Install Ai Sikau App',
  'pwa.offlineBanner': 'You are currently Offline. Local lessons and progress remain available.',
  'pwa.onlineStatus': 'Online',
  'pwa.offlineStatus': 'Offline',
  'pwa.updateAvailable': 'A new version is available.',
  'pwa.reload': 'Update',
  'pwa.later': 'Later',
  'pwa.updating': 'Updating...',
  'pwa.offlineBadge': 'Offline – Using available local resources',
  'pwa.reconnectedBadge': 'Reconnected – Internet restored',
  'pwa.onlineBadge': 'Online – Internet connected',
  'pwa.offlineNote':
    'Course outline and IndexedDB practice work offline; Google Sign-In and cloud sync need internet.',
  'pwa.reconnectedNote': 'Your sync status will appear in the indicator below.',
  'pwa.offlineReadyNote':
    'Ai Sikau is ready for local offline use (practice data stays on this device).',
  'pwa.dismissNotice': 'Dismiss notice',
  'pwa.iosTitle': 'Add Ai Sikau to iPhone / iPad',
  'pwa.iosStep1Pre': 'Tap the',
  'pwa.iosStep1Post': 'button in Safari.',
  'pwa.iosStep2Pre': 'Scroll down and choose',
  'pwa.iosStep2Post': '.',
  'unavailable.badgeOnline': 'Invalid or unavailable route',
  'unavailable.badgeOffline': 'Offline – This lesson or feature needs an internet connection.',
  'unavailable.title': 'Page Unavailable',
  'unavailable.titleOffline': 'This route is currently unavailable offline',
  'unavailable.desc': 'The requested page was not found. Choose one of the available pages below.',
  'unavailable.descOffline':
    'You are currently offline. You can continue learning from Home, Course Player, or Practice Lab.',
  'unavailable.homeBtn': 'Back to Home',
  'error.title': 'Something went wrong',
  'error.desc':
    'A technical error occurred while loading or saving data. Please reload the page or try again.',
  'error.reloadBtn': 'Try Again',

  // Certificate verification extended
  'verify.heading': 'Public Certificate Verification',
  'verify.desc':
    'Enter a Certificate ID issued by Sarbodaya Tech – Ai Sikau to verify its authenticity. For privacy, phone numbers, emails, and exam scores are never shown publicly.',
  'verify.placeholder': 'e.g. ASW-ABC123-...',
  'verify.checkingDb': 'Checking certificate record...',
  'verify.validBanner': 'Verified Valid Certificate',
  'verify.revokedBanner': 'Revoked Certificate',
  'verify.holderLabel': 'Recipient Name',
  'verify.levelLabel': 'Certificate Level',
  'verify.idLabel': 'Certificate ID',
  'verify.issuedLabel': 'Issued Date',
  'verify.statusLabel': 'Verification Status',
  'verify.typeLabel': 'Certificate Type',
  'verify.typeRegularLms': 'Ai Sikau Regular LMS Certificate',
  'verify.typeWardOfficial': 'Ward Official Certificate',
  'verify.statusValid': 'Valid',
  'verify.statusRevoked': 'Invalid / Revoked',
  'verify.errInvalidFormatTitle': 'Invalid Certificate ID format',
  'verify.errInvalidFormatBody':
    'Certificate IDs may only contain letters, numbers, hyphens (-), or underscores (_).',
  'verify.errRulesTitle': 'Public verification service is not active yet',
  'verify.errRulesBody':
    'Public certificate lookup will be available once Firestore Security Rules are enabled.',
  'verify.errNotFoundTitle': 'Certificate not found',
  'verify.errNotFoundBody':
    'No certificate record matched "{id}". Double-check uppercase letters (e.g. ASW-...). If recently earned, sign in and open the Certificate Portal to sync it.',
  'verify.checkPortalBtn': 'Check Sync in Certificate Portal',

  // Dashboard extended
  'dashboard.loading': 'Loading your learner dashboard and local IndexedDB progress...',
  'dashboard.loadErrTitle': 'Could not load dashboard progress',
  'dashboard.loadErrDesc': 'Unable to read learning progress from local IndexedDB.',
  'dashboard.aria': 'Learner dashboard',
  'dashboard.menuAria': 'Dashboard menu',
  'dashboard.sidebarAria': 'Dashboard sidebar',
  'dashboard.verifiedMode': 'Verified Learner Dashboard',
  'dashboard.guestMode': 'Guest Mode (Local Device)',
  'dashboard.guestNotice':
    'Your current progress is saved only in this browser. Guest progress is not automatically merged when signing in with Google.',
  'dashboard.tabOverview': 'Dashboard',
  'dashboard.tabInquiries': 'Inquiries',
  'dashboard.authRequiredTitle': 'Google Sign-In required for this section',
  'dashboard.authRequiredDesc':
    'Study notes, workshop inquiries, and profile settings are saved to your Google account. Dashboard and My Learning remain available in Guest Mode.',
  'dashboard.backToOverview': 'Back to Dashboard',
  'dashboard.overallProgressLabel': 'Overall Progress',
  'dashboard.congratsTitle': 'Congratulations! All learning levels completed',
  'dashboard.startNewJourney': 'Start Learning',
  'dashboard.levelsSummaryHeading': 'Overview of all 3 learning levels',
  'dashboard.learningSubMeta': 'Progress breakdown (85 stage units · 17 modules)',
  'dashboard.notesSubtitle':
    'Save personal notes, questions, and study goals for each learning level.',
  'dashboard.inquiriesSubtitle':
    'Send an inquiry if you want individual guidance, school trainings, or workshops.',
  'dashboard.profileTitle': 'My Profile',
  'dashboard.profileKicker': 'Account & Learning Preferences',

  // Practice extended
  'practice.aria': 'Practice Lab',
  'practice.prevActivity': 'Previous Activity',
  'practice.nextActivity': 'Next Activity',
  'practice.lastActivity': 'Final Activity in Level',

  // Course Player extended
  'player.nextPartWithLabel': 'Next part: {label}',
  'player.fullPracticeLab': 'Open Practice Lab',
  'player.openQuizBtn': 'Start Test Quiz',
  'player.viewQuizHistory': 'View Quiz Results & History',
  'player.shareQuizSuccess': 'Share Quiz Result',

  // Quiz & Workshop extended
  'quiz.aria': 'Test Stage Quiz Assessment',
  'quiz.passCriteria': 'Pass threshold: {percent}%',
  'quiz.practiceDisclaimer':
    '(Practice quiz only: does not affect official certificate assessment records or issue a certificate.)',
  'quiz.submitConfirm': 'Are you sure you want to submit this quiz?',
  'quiz.resumeRunning': 'Resume Ongoing Quiz',
  'quiz.passedBanner': 'Congratulations! You Passed',
  'quiz.failedBanner': '{percent}% required to pass',
  'quiz.historyHeading': 'Saved Local Quiz History',
  'workshop.startAssessment': 'Start Assessment',
  'workshop.submitAssessment': 'Submit Assessment',
  'workshop.submitting': 'Evaluating...',
  'workshop.downloadPdf': 'Download PDF',
  'workshop.diagnosticsHeading': 'Level Diagnostics & Improvement Tips',

  // SEO titles
  'seo.homeTitle': 'Ai Sikau – Nepali AI Learning Platform | Sarbodaya Tech',
  'seo.courseTitle': 'Course Player – Ai Sikau | Sarbodaya Tech',
  'seo.practiceTitle': 'Practice Lab – Ai Sikau | Sarbodaya Tech',
  'seo.quizTitle': 'Quiz Workspace – Ai Sikau | Sarbodaya Tech',
  'seo.dashboardTitle': 'Learner Dashboard – Ai Sikau | Sarbodaya Tech',
  'seo.workshopTitle': 'Assessment & Certificate Portal – Ai Sikau',
  'seo.verifyTitle': 'Certificate Verification – Ai Sikau',
  'seo.plannerTitle': 'AI Lesson Planner – Ai Sikau',
  'seo.reviewerTitle': 'Reviewer Preview – Ai Sikau',
  'seo.adminTitle': 'Admin CMS Panel – Ai Sikau',
  'seo.unavailableTitle': 'Page Unavailable – Ai Sikau',
};

export const TRANSLATIONS: Record<Locale, Record<TranslationKey, string>> = {
  ne: NE_DICT,
  en: EN_DICT,
};

export const LEVEL_BADGE_LABELS: Record<Locale, Record<LevelId, string>> = {
  ne: {
    basic: 'आधारभूत',
    intermediate: 'मध्यम',
    advanced: 'उच्च · शिक्षकका लागि',
  },
  en: {
    basic: 'Basic',
    intermediate: 'Intermediate',
    advanced: 'Advanced · Educators',
  },
};

export const LEVEL_CODES: Record<Locale, Record<LevelId, string>> = {
  ne: {
    basic: 'तह 01',
    intermediate: 'तह 02',
    advanced: 'तह 03',
  },
  en: {
    basic: 'Level 01',
    intermediate: 'Level 02',
    advanced: 'Level 03',
  },
};

export const LEVEL_EN_COPY: Record<
  LevelId,
  {
    shortDescription: string;
    detailedSummary: string;
    formatLabel: string;
    practicalOutcome: string;
    audienceNote?: string;
    highlights?: string[];
  }
> = {
  basic: {
    shortDescription:
      'Learn foundational AI concepts, everyday AI Tools, introductory Prompt Engineering, and responsible AI use.',
    detailedSummary:
      'Built for students, teachers, and beginners with no prior technical background — explaining how AI works clearly and how to use it safely every day.',
    formatLabel: '4 Core Modules · Online + Offline Practice',
    practicalOutcome:
      'Use AI confidently for everyday study, writing, translation, and basic tasks.',
  },
  intermediate: {
    shortDescription:
      'Build practical productivity skills in structured Prompting, research, documents, data analysis, and Image, Audio, and Video AI Tools.',
    detailedSummary:
      'Project-based learning for educators, entrepreneurs, and professionals who want to save time while improving output quality.',
    formatLabel: '5 Core Modules · Case Studies & Practice',
    practicalOutcome:
      'Transform office, classroom, or business productivity and creative quality with AI workflows.',
  },
  advanced: {
    shortDescription:
      'Use NotebookLM, Lesson Plans, Slides, Videos, and Question Banks to streamline teaching preparation and classroom assessment.',
    detailedSummary:
      'Created specifically for teachers, trainers, schools, and educators to build responsible AI-assisted teaching materials and assessments.',
    formatLabel: '6 Core Modules · Teaching Capstone Project',
    audienceNote: 'Especially Designed for Teachers & Educators',
    highlights: [
      'Google NotebookLM',
      'Lesson Plans & Slides',
      'Video & Multimedia',
      'Question Banks',
    ],
    practicalOutcome:
      'Master responsible AI use across lesson prep, presentations, question banks, and daily academic workflows.',
  },
};

export const AUDIENCE_EN_COPY: Record<
  LearnerGroupId,
  { name: string; summary: string; practicalExample: string }
> = {
  students: {
    name: 'Students & Youth',
    summary: 'Understand hard topics easily, organize notes, and build future-ready digital skills.',
    practicalExample:
      'Break down science or math concepts with practice questions and organize project ideas clearly.',
  },
  teachers: {
    name: 'Teachers & Trainers',
    summary: 'Prepare NotebookLM guides, lesson plans, slides, and question banks efficiently.',
    practicalExample:
      'Draft curriculum-aligned lesson plans, quizzes, and slides and review them before class.',
  },
  entrepreneurs: {
    name: 'Women & Entrepreneurs',
    summary: 'Support local business marketing, simple bookkeeping, and clear customer messages.',
    practicalExample:
      'Create social media posts, product descriptions, and practical business plans in clear language.',
  },
  professionals: {
    name: 'Professionals',
    summary: 'Speed up office reports, emails, data analysis, and daily workflows with higher quality.',
    practicalExample:
      'Draft meeting summaries, proposals, and repeatable task checklists efficiently.',
  },
  community: {
    name: 'Community Members',
    summary: 'Remove tech fear and build confidence with everyday information and digital safety.',
    practicalExample:
      'Find reliable daily information, avoid online scams, and share safe digital habits at home.',
  },
};

export const METHOD_STEP_EN_COPY: Record<
  MethodStepId,
  { description: string; modeDetail: string }
> = {
  learn: {
    description: 'Grasp core concepts, key terms, and real-world examples clearly.',
    modeDetail: 'Online lessons & guided study notes',
  },
  watch: {
    description: 'Follow step-by-step live demonstrations using real AI Tools.',
    modeDetail: 'Practical demo videos & live walkthroughs',
  },
  practice: {
    description: 'Try hands-on Prompts and worksheets tailored to your own goals.',
    modeDetail: 'Online lab & Offline workshop support',
  },
  test: {
    description: 'Check your understanding with short quizzes and scenario questions.',
    modeDetail: 'Self-assessment & guided feedback',
  },
  apply: {
    description: 'Put your new skills to work in study, teaching, business, or community.',
    modeDetail: 'Real-world projects & ongoing guidance',
  },
};

export const WHY_PILLAR_EN_COPY: Record<string, { description: string }> = {
  'nepali-explanations': {
    description:
      'Complex technical ideas are explained with everyday examples so language is never a barrier to learning.',
  },
  'practical-demos': {
    description:
      'Every lesson goes beyond theory to show real AI Tools in action step by step.',
  },
  'real-life': {
    description:
      'Focused on skills you can apply right away in study, teaching, small business, and office work.',
  },
  'responsible-ai': {
    description:
      'Fact-checking, data privacy, copyright awareness, and ethical AI use are emphasized at every level.',
  },
  'beginner-friendly': {
    description:
      'No coding or technical background required — anyone can start confidently from step one.',
  },
  'hybrid-learning': {
    description:
      'Combine self-paced Online lessons at home with direct Offline workshops in schools, offices, and communities.',
  },
};

export const FAQ_LINK_EN_LABELS: Record<string, string> = {
  'what-is-ai-sikau': 'View learning levels',
  'three-levels': 'Explore all 3 levels',
  certificates: 'Open certificate verification',
  'contact-and-privacy': 'Send a workshop inquiry',
};

export function getMissingTranslationKeys(): string[] {
  const neKeys = Object.keys(NE_DICT) as TranslationKey[];
  const enKeys = Object.keys(EN_DICT) as TranslationKey[];
  const missing: string[] = [];
  for (const key of neKeys) {
    if (!(key in EN_DICT) || !EN_DICT[key]) missing.push(`en:${key}`);
  }
  for (const key of enKeys) {
    if (!(key in NE_DICT) || !NE_DICT[key]) missing.push(`ne:${key}`);
  }
  return missing;
}
