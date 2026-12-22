import { useState } from 'react';
import { Sparkles, BookOpen, ArrowLeft, Download, CheckCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface AILessonPlannerProps {
  onBack: () => void;
}

export function AILessonPlanner({ onBack }: AILessonPlannerProps) {
  const { user } = useAuth();
  const [grade, setGrade] = useState('कक्षा ८ (Grade 8)');
  const [subject, setSubject] = useState('कम्प्युटर विज्ञान / सूचना प्रविधि (Computer Science / ICT)');
  const [topic, setTopic] = useState('कृत्रिम बुद्धिमत्ता (Artificial Intelligence) को परिचय');
  const [objective, setObjective] = useState('विद्यार्थीहरूलाई AI को आधारभूत अवधारणा र दैनिक जीवनमा यसको प्रयोगबारे बुझाउने।');

  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedPlan, setGeneratedPlan] = useState<{
    title: string;
    duration: string;
    objectives: string[];
    materials: string[];
    introduction: string;
    bodySteps: { title: string; desc: string }[];
    activity: string;
    evaluation: string;
    homework: string;
  } | null>(null);

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    setIsGenerating(true);
    setTimeout(() => {
      setGeneratedPlan({
        title: `${topic} - पाठयोजना (${grade})`,
        duration: '४५ मिनेट (1 Period)',
        objectives: [
          `${objective}`,
          'विद्यार्थीहरूले विषयवस्तुलाई व्यावहारिक उदाहरणसहित बुझ्नेछन्।',
          'समूहमा छलफल गरी AI को सकारात्मक र सचेत प्रयोगबारे निष्कर्ष निकाल्नेछन्।'
        ],
        materials: [
          'शिक्षक निर्देशिका तथा प्रोजेक्टर (यदि उपलब्ध भएमा)',
          'श्यामपट्टि र मार्कर',
          'विद्यार्थी अभ्यास पुस्तिका'
        ],
        introduction: `शिक्षकले कक्षाकोठामा प्रवेश गरी विद्यार्थीहरूसँग दैनिक प्रविधि प्रयोगबारे सामान्य अन्तरक्रिया गर्नेछन्। "तपाईँहरूले मोबाइलमा वा भिडियोमा बोल्दा वा खोज्दा कम्प्युटरले कसरी जवाफ दिन्छ होला?" भन्दै ${topic} तर्फ ध्यान केन्द्रित गराउने।`,
        bodySteps: [
          {
            title: 'चरण १: अवधारणा स्पष्टीकरण (१५ मिनेट)',
            desc: `${topic} को परिभाषा सरल नेपाली भाषामा दिने। कृत्रिम बुद्धिमत्ता (AI) ले मानिसको जस्तै सोच्ने र सिक्ने क्षमता कसरी विकास गर्छ भनेर बुझाउने।`
          },
          {
            title: 'चरण २: कक्षा कोठामा छलफल र उदाहरण (१५ मिनेट)',
            desc: 'विद्यार्थीहरूलाई दैनिक जीवनमा प्रयोग हुने उदाहरणहरू (जस्तै: भ्वाइस असिस्टेन्ट, अटोकरेक्शन, ट्रान्सलेटर) बारे सोध्ने र छलफल गराउने।'
          },
          {
            title: 'चरण ३: समूह कार्य / गतिविधि (१० मिनेट)',
            desc: 'विद्यार्थीहरूलाई साना समूहमा बाँडेर AI को सुरक्षित र सिर्जनात्मक प्रयोग कसरी गर्न सकिन्छ भन्ने विषयमा सूची बनाउन लगाउने।'
          }
        ],
        activity: 'विद्यार्थीहरूले आफ्ना कापीमा AI ले गर्न सक्ने ३ वटा राम्रा काम र २ वटा ध्यान दिनुपर्ने कुराहरू टिप्ने।',
        evaluation: '१. कृत्रिम बुद्धिमत्ता (AI) भनेको के हो? \n२. हाम्रो पढाइमा AI ले कसरी मद्दत गर्न सक्छ?',
        homework: 'तपाईँको गाउँ/समाजमा AI प्रविधि प्रयोग गरेर के-कस्ता समस्या समाधान गर्न सकिन्छ, एक अनुच्छेद लेखी ल्याउनुहोस्।'
      });
      setIsGenerating(false);
    }, 600);
  };

  return (
    <div className="min-h-dvh-safe bg-[#F7F9FC] py-8 px-4 sm:px-6 lg:px-8 safe-pb safe-px">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-8 print:hidden">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 min-h-[44px] px-2 text-[#172033] hover:text-[#2563EB] font-medium transition cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            फर्किनुहोस् (Back)
          </button>
          <div className="flex items-center gap-2 bg-[#EFF6FF] border border-[#2563EB]/20 text-[#2563EB] px-4 py-2 rounded-full text-sm font-semibold">
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            शिक्षक AI पाठयोजना सहायक {user?.displayName ? `· ${user.displayName}` : ''}
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-[#E5EAF2] p-6 sm:p-8 mb-8 print:hidden">
          <div className="mb-6">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#172033] mb-2 flex items-center gap-3">
              <BookOpen className="w-8 h-8 text-[#2563EB]" aria-hidden="true" />
              AI पाठयोजना जेनेरेटर (AI Lesson Planner)
            </h1>
            <p className="text-[#475569]">
              प्रशिक्षक तथा शिक्षकहरूको लागि नेपालको विद्यालय पाठ्यक्रम सुहाउँदो पाठयोजना, शिक्षण सिकाइ क्रियाकलाप र मूल्याङ्कन प्रश्नहरू तयार पार्नुहोस्।
            </p>
          </div>

          <form onSubmit={handleGenerate} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label htmlFor="planner-grade" className="block text-sm font-semibold text-[#172033] mb-2">
                  १. कक्षा (Grade)
                </label>
                <input
                  id="planner-grade"
                  type="text"
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="w-full min-h-[44px] px-4 py-3 text-base sm:text-sm rounded-xl border border-[#CBD5E1] focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB] text-[#172033]"
                  placeholder="जस्तै: कक्षा ८ वा आधारभूत तह"
                  required
                />
              </div>

              <div>
                <label htmlFor="planner-subject" className="block text-sm font-semibold text-[#172033] mb-2">
                  २. विषय (Subject)
                </label>
                <input
                  id="planner-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full min-h-[44px] px-4 py-3 text-base sm:text-sm rounded-xl border border-[#CBD5E1] focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB] text-[#172033]"
                  placeholder="जस्तै: कम्प्युटर विज्ञान / विज्ञान"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="planner-topic" className="block text-sm font-semibold text-[#172033] mb-2">
                ३. पाठ / विषयवस्तु (Lesson / Topic)
              </label>
              <input
                id="planner-topic"
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full min-h-[44px] px-4 py-3 text-base sm:text-sm rounded-xl border border-[#CBD5E1] focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB] text-[#172033]"
                placeholder="जस्तै: कृत्रिम बुद्धिमत्ताको परिचय"
                required
              />
            </div>

            <div>
              <label htmlFor="planner-objective" className="block text-sm font-semibold text-[#172033] mb-2">
                ४. शिक्षण विधि / मुख्य सिकाइ उद्देश्य (Teaching Method / Objective)
              </label>
              <textarea
                id="planner-objective"
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                rows={3}
                className="w-full min-h-[44px] px-4 py-3 text-base sm:text-sm rounded-xl border border-[#CBD5E1] focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB] text-[#172033]"
                placeholder="विद्यार्थीहरूलाई व्यावहारिक ज्ञान दिने..."
                required
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isGenerating}
                className="inline-flex items-center gap-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold px-8 py-3.5 rounded-xl shadow-md transition disabled:opacity-50 cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" aria-hidden="true" />
                    पाठयोजना तयार हुँदैछ...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" aria-hidden="true" />
                    पाठयोजना तयार गर्नुहोस् (Generate Lesson Plan)
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Generated Plan Output */}
        {generatedPlan && (
          <div className="bg-white rounded-2xl shadow-lg border border-[#E5EAF2] p-6 sm:p-10 space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#2563EB] bg-[#EFF6FF] px-3 py-1 rounded-full">
                  {grade} • {subject}
                </span>
                <h2 className="font-display text-2xl font-bold text-[#172033] mt-2">{generatedPlan.title}</h2>
                <p className="text-sm text-[#475569] mt-1">अनुमानित अवधि: {generatedPlan.duration}</p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-[#172033] px-4 py-2.5 rounded-xl font-medium transition cursor-pointer print:hidden"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                प्रिन्ट / सेभ (Print)
              </button>
            </div>

            <div>
              <h3 className="text-lg font-bold text-[#172033] mb-3 flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-[#15803D]" aria-hidden="true" />
                सिकाइ उद्देश्यहरू (Learning Objectives)
              </h3>
              <ul className="list-disc list-inside space-y-2 text-[#172033] bg-[#F8FAFC] p-4 rounded-xl">
                {generatedPlan.objectives.map((obj, i) => (
                  <li key={i}>{obj}</li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-lg font-bold text-[#172033] mb-3">आवश्यक शैक्षिक सामग्री (Teaching Materials)</h3>
              <ul className="list-disc list-inside space-y-1 text-[#172033] bg-[#F8FAFC] p-4 rounded-xl">
                {generatedPlan.materials.map((mat, i) => (
                  <li key={i}>{mat}</li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-lg font-bold text-[#172033] mb-2">१. पूर्व तयारी तथा प्रस्तावना (Introduction)</h3>
              <p className="text-[#172033] leading-relaxed bg-[#EFF6FF]/60 p-4 rounded-xl border border-[#BFDBFE]/60">
                {generatedPlan.introduction}
              </p>
            </div>

            <div>
              <h3 className="text-lg font-bold text-[#172033] mb-3">२. मुख्य शिक्षण क्रियाकलापहरू (Presentation Steps)</h3>
              <div className="space-y-4">
                {generatedPlan.bodySteps.map((step, i) => (
                  <div key={i} className="bg-[#F8FAFC] border border-[#E5EAF2] p-4 rounded-xl">
                    <h4 className="font-bold text-[#172033] mb-1">{step.title}</h4>
                    <p className="text-[#475569] text-sm">{step.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-[#172033] mb-2">३. मूल्याङ्कन (Evaluation)</h3>
                <div className="bg-[#F0FDF4] border border-[#BBF7D0] p-4 rounded-xl text-[#172033] whitespace-pre-line text-sm">
                  {generatedPlan.evaluation}
                </div>
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#172033] mb-2">४. गृहकार्य (Homework)</h3>
                <div className="bg-[#FFFBEB] border border-[#FDE68A] p-4 rounded-xl text-[#172033] text-sm">
                  {generatedPlan.homework}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
