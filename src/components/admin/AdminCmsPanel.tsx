import { lazy, Suspense, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Building2,
  Layers,
  Lock,
  LogIn,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Video,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useCmsContent } from '../../contexts/CmsContentContext';
import { AdminCoursesTab } from './AdminCoursesTab';
import { AdminVideosLessonsTab } from './AdminVideosLessonsTab';
import { AdminSiteSettingsTab } from './AdminSiteSettingsTab';
import { AdminInquiriesTab } from './AdminInquiriesTab';
import { AdminExamCertificatesTab } from './AdminExamCertificatesTab';

const AdminRegularCertificateTab = lazy(() =>
  import('./AdminRegularCertificateTab').then((m) => ({
    default: m.AdminRegularCertificateTab,
  }))
);

const AdminInstitutionalCertificatesTab = lazy(() =>
  import('./AdminInstitutionalCertificatesTab').then((m) => ({
    default: m.AdminInstitutionalCertificatesTab,
  }))
);

export type AdminSectionTab =
  | 'courses'
  | 'videos'
  | 'site'
  | 'inquiries'
  | 'regular_cert'
  | 'institutional_cert'
  | 'exams';

interface AdminCmsPanelProps {
  onBackToHome: () => void;
  onOpenVerify: (certificateId?: string) => void;
}

const ADMIN_TABS: Array<{
  id: AdminSectionTab;
  label: string;
  icon: typeof Layers;
}> = [
  { id: 'courses', label: 'कोर्स र मोड्युल', icon: Layers },
  { id: 'videos', label: 'भिडियो र पाठ', icon: Video },
  { id: 'site', label: 'साइट र सेटिङ', icon: Sliders },
  { id: 'inquiries', label: 'सम्पर्क अनुरोध', icon: Mail },
  { id: 'regular_cert', label: 'Regular LMS Certificate', icon: Award },
  { id: 'institutional_cert', label: 'Institutional Certificates', icon: Building2 },
  { id: 'exams', label: 'परीक्षा र प्रमाणपत्र', icon: ShieldCheck },
];

export function AdminCmsPanel({ onBackToHome, onOpenVerify }: AdminCmsPanelProps) {
  const { authReady, user, authBusy, signInWithGoogle } = useAuth();
  const { isAdmin, adminChecking, cmsLoading, snapshot, refreshCms } = useCmsContent();
  const [activeTab, setActiveTab] = useState<AdminSectionTab>('courses');

  const isVerifiedUser = Boolean(user && user.emailVerified);

  if (!authReady || adminChecking) {
    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="rounded-2xl bg-white border border-[#E5EAF2] p-8 text-center text-sm text-[#2563EB] font-medium">
          प्रशासक अनुमति जाँच हुँदैछ...
        </div>
      </section>
    );
  }

  if (!isVerifiedUser) {
    return (
      <section className="max-w-xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="rounded-2xl bg-white border border-[#E5EAF2] p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#172033]">
            प्रशासक प्यानल (Admin CMS)
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            कोर्स सामग्री, भिडियो लिङ्क र वेबसाइट सेटिङ अद्यावधिक गर्न कृपया अधिकृत प्रशासक Google खाताबाट लगइन गर्नुहोस्।
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium text-[#172033] bg-[#F7F9FC] border border-[#E5EAF2] rounded-xl cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              <span>गृहपृष्ठ</span>
            </button>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={authBusy}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>{authBusy ? 'प्रक्रियामा...' : 'Google बाट लगइन गर्नुहोस्'}</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (!isAdmin) {
    return (
      <section className="max-w-xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="rounded-2xl bg-white border border-[#E5EAF2] p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-xl font-bold text-[#172033]">
            प्रवेश अस्वीकृत (Authorized Admin Only)
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            यो प्रशासक प्यानल केवल अधिकृत खाता (<code className="text-xs">bbaspr@gmail.com</code> वा स्वीकृत <code className="text-xs">/admins</code> सदस्य) का लागि मात्र खुला छ। हालको खाता: <strong className="text-[#172033]">{user?.email}</strong>
          </p>
          <button
            type="button"
            onClick={onBackToHome}
            className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-xl cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>गृहपृष्ठमा फर्कनुहोस्</span>
          </button>
        </div>
      </section>
    );
  }

  const overridesCount =
    (snapshot.siteSettings ? 1 : 0) +
    Object.keys(snapshot.levelOverrides).length +
    Object.keys(snapshot.moduleOverrides).length +
    Object.keys(snapshot.lessonOverrides).length;

  return (
    <section
      aria-label="Sarbodaya Tech – Ai Sikau Admin CMS Console"
      className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6"
    >
      {/* Console Header */}
      <div className="rounded-2xl bg-white border border-[#E5EAF2] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] text-xs sm:text-sm font-medium text-[#172033] bg-[#F7F9FC] hover:bg-[#F1F5FB] border border-[#E5EAF2] rounded-xl cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
              <span>साइटमा फर्कनुहोस्</span>
            </button>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#2563EB] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Admin CMS Console · {user?.email}</span>
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#172033] truncate">
                सामग्री, भिडियो र प्लेटफर्म व्यवस्थापन
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="px-3 py-1.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-semibold text-[#2563EB] tabular-nums whitespace-nowrap">
              Live Overrides: {overridesCount}
            </span>
            <button
              type="button"
              onClick={() => void refreshCms()}
              disabled={cmsLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] text-xs sm:text-sm font-semibold text-[#172033] bg-white hover:bg-[#F7F9FC] border border-[#E5EAF2] rounded-xl cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 text-[#2563EB] ${cmsLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>सिङ्क ताजा पार्नुहोस्</span>
            </button>
          </div>
        </div>

        {/* Navigation Tab Bar */}
        <nav
          aria-label="प्रशासक खण्डहरू"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-2 border-t border-[#E5EAF2]"
        >
          {ADMIN_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#2563EB] text-white border-[#2563EB]'
                    : 'bg-[#F7F9FC] text-[#172033] border-[#E5EAF2] hover:bg-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Active Tab Content */}
      {activeTab === 'courses' && user && <AdminCoursesTab uid={user.uid} />}
      {activeTab === 'videos' && user && <AdminVideosLessonsTab uid={user.uid} />}
      {activeTab === 'site' && user && <AdminSiteSettingsTab uid={user.uid} />}
      {activeTab === 'inquiries' && <AdminInquiriesTab />}
      {activeTab === 'regular_cert' && user && (
        <Suspense
          fallback={
            <div className="rounded-2xl bg-white border border-[#E5EAF2] p-8 text-center text-sm text-[#475569]">
              Loading Regular LMS Certificate panel...
            </div>
          }
        >
          <AdminRegularCertificateTab uid={user.uid} />
        </Suspense>
      )}
      {activeTab === 'institutional_cert' && user && (
        <Suspense
          fallback={
            <div className="rounded-2xl bg-white border border-[#E5EAF2] p-8 text-center text-sm text-[#475569]">
              Loading Institutional Certificates panel...
            </div>
          }
        >
          <AdminInstitutionalCertificatesTab uid={user.uid} />
        </Suspense>
      )}
      {activeTab === 'exams' && user && (
        <AdminExamCertificatesTab
          adminEmail={user.email}
          adminUid={user.uid}
          onOpenVerify={(id) => onOpenVerify(id)}
        />
      )}
    </section>
  );
}
