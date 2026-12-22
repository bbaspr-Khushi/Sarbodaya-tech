import { useEffect } from 'react';
import { X } from 'lucide-react';

interface LegalModalProps {
  type: 'privacy' | 'terms' | null;
  onClose: () => void;
}

export function LegalModal({ type, onClose }: LegalModalProps) {
  useEffect(() => {
    if (!type) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [type, onClose]);

  if (!type) return null;

  const isPrivacy = type === 'privacy';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2563EB]/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-white border border-[#E5EAF2] p-6 sm:p-8 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#E5EAF2] pb-4">
          <h2 id="legal-modal-title" className="font-display text-xl font-semibold text-[#172033]">
            {isPrivacy ? 'Privacy Policy · गोपनीयता नीति' : 'Terms & Conditions · नियम तथा सर्तहरू'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="बन्द गर्नुहोस्"
            className="w-9 h-9 rounded-lg bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] text-[#172033] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {isPrivacy ? (
          <div className="space-y-3 text-sm text-[#172033] leading-relaxed">
            <p>
              Sarbodaya Tech – Ai Sikau ले तपाईँको व्यक्तिगत गोपनीयताको सम्मान गर्दछ। Google
              Sign-In मार्फत लगइन गर्दा प्राप्त हुने नाम, सिकाइ तहको प्रगति र तपाईँले पठाउनुभएको
              प्रशिक्षण सन्देश मात्र तपाईँको सिकाइ अनुभव सुरक्षित राख्न प्रयोग गरिन्छ।
            </p>
            <p>
              तपाईँको सिकाइ विवरण तेस्रो पक्षलाई बिक्री वा अनाधिकृत रूपमा साझा गरिँदैन। सिकाइसँग
              सम्बन्धित कुनै पनि प्रश्नका लागि hello@sarbodayatech.com मा सम्पर्क गर्न सक्नुहुन्छ।
            </p>
          </div>
        ) : (
          <div className="space-y-3 text-sm text-[#172033] leading-relaxed">
            <p>
              Ai Sikau प्लेटफर्ममा उपलब्ध शैक्षिक सामग्रीहरू व्यक्तिगत अध्ययन, शिक्षण र सकारात्मक
              सीप विकासका लागि तयार पारिएका हुन्।
            </p>
            <p>
              प्रयोगकर्ताहरूले AI उपकरणहरूको प्रयोग गर्दा नैतिकता, तथ्य जाँच र स्थानीय कानुनी
              मापदण्डको पालना गर्नुपर्नेछ। Sarbodaya Tech ले शैक्षिक सामग्री समयअनुसार अद्यावधिक
              गर्ने अधिकार सुरक्षित राख्दछ।
            </p>
          </div>
        )}

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 min-h-[42px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg cursor-pointer"
          >
            बुझियो
          </button>
        </div>
      </div>
    </div>
  );
}
