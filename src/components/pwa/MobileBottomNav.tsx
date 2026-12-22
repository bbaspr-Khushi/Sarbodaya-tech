import { Award, BookOpen, Home, PenTool, User } from 'lucide-react';
import { DashboardTab } from '../LearnerDashboard';
import { LevelId } from '../../data/platformContent';

export type MobileNavView =
  | 'home'
  | 'dashboard'
  | 'course'
  | 'practice'
  | 'quiz'
  | 'reviewer_preview'
  | 'unavailable'
  | 'workshop'
  | 'ai_planner'
  | 'verify'
  | 'admin';

interface MobileBottomNavProps {
  activeView: MobileNavView;
  activeDashboardTab: DashboardTab;
  activeLevelId: LevelId;
  isSignedIn?: boolean;
  onSelectHome: () => void;
  onSelectCourses: () => void;
  onSelectPractice: (levelId: LevelId) => void;
  onSelectCertificate: () => void;
  onSelectProfile: () => void;
}

export function MobileBottomNav({
  activeView,
  activeDashboardTab,
  activeLevelId,
  isSignedIn = false,
  onSelectHome,
  onSelectCourses,
  onSelectPractice,
  onSelectCertificate,
  onSelectProfile,
}: MobileBottomNavProps) {
  const isHomeActive = activeView === 'home';
  const isCoursesActive =
    activeView === 'course' ||
    (activeView === 'dashboard' && activeDashboardTab === 'learning');
  const isPracticeActive = activeView === 'practice';
  const isCertificateActive = activeView === 'workshop' || activeView === 'verify';
  const isProfileActive =
    activeView === 'dashboard' && activeDashboardTab !== 'learning';

  const items = [
    {
      id: 'home',
      label: 'Home',
      shortLabel: 'Home',
      ariaLabel: 'Home — गृहपृष्ठ',
      icon: Home,
      active: isHomeActive,
      onClick: onSelectHome,
    },
    {
      id: 'courses',
      label: 'Courses',
      shortLabel: 'Courses',
      ariaLabel: 'Courses — सिकाइ तह वा सक्रिय पाठ',
      icon: BookOpen,
      active: isCoursesActive,
      onClick: onSelectCourses,
    },
    {
      id: 'practice',
      label: 'Practice',
      shortLabel: 'Practice',
      ariaLabel: 'Practice — अभ्यास प्रयोगशाला',
      icon: PenTool,
      active: isPracticeActive,
      onClick: () => onSelectPractice(activeLevelId),
    },
    {
      id: 'certificate',
      label: 'Cert',
      shortLabel: 'Cert',
      ariaLabel: 'Certificate — प्रमाणपत्र पोर्टल',
      icon: Award,
      active: isCertificateActive,
      onClick: onSelectCertificate,
    },
    {
      id: 'profile',
      label: 'Profile',
      shortLabel: 'Profile',
      ariaLabel: isSignedIn ? 'Profile — पूर्ण ड्यासबोर्ड' : 'Profile — ड्यासबोर्ड र लगइन',
      icon: User,
      active: isProfileActive,
      onClick: onSelectProfile,
    },
  ] as const;

  return (
    <nav
      aria-label="मोबाइल सिकाइ नेभिगेसन"
      className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-white/95 backdrop-blur-md border-t border-[#E5EAF2] shadow-[0_-4px_20px_-10px_rgba(23,32,51,0.14)] safe-pb safe-px print:hidden"
    >
      <div className="grid grid-cols-5 items-stretch max-w-lg mx-auto">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-label={item.ariaLabel}
              aria-current={item.active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[56px] min-w-[44px] px-1 py-1.5 text-[11px] leading-tight transition-colors cursor-pointer active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#2563EB] ${
                item.active
                  ? 'text-[#2563EB] font-semibold'
                  : 'text-[#64748B] font-medium hover:text-[#172033]'
              }`}
            >
              {item.active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 inset-x-4 h-[2.5px] rounded-b-full bg-[#2563EB]"
                />
              )}
              <Icon
                className={`w-[21px] h-[21px] shrink-0 transition-transform ${
                  item.active ? 'text-[#2563EB] stroke-[2.25]' : 'text-[#64748B]'
                }`}
                aria-hidden="true"
              />
              <span className="max-w-full truncate font-display tracking-tight">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
