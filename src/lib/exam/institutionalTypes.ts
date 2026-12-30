import { Timestamp } from 'firebase/firestore';

export type InstitutionType = 'Municipality' | 'Ward' | 'School' | 'NGO' | 'Organization' | 'Other';
export type InstitutionStatus = 'active' | 'inactive';
export type AgreementStatus = 'SIGNED' | 'PENDING' | 'NONE';

export interface InstitutionProfile {
  institutionId: string;
  nameNe: string;
  nameEn: string;
  institutionType: InstitutionType;
  logoUrl?: string;
  officialSealUrl?: string;
  signatoryName: string;
  signatoryDesignation: string;
  signatureUrl?: string;
  secondSignatoryName?: string;
  secondSignatoryDesignation?: string;
  secondSignatureUrl?: string;
  address: string;
  contactEmail: string;
  contactPhone: string;
  status: InstitutionStatus;
  agreementStatus: AgreementStatus;
  agreementCompleted: boolean;
  agreementDate?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

/**
 * PII-free public catalog projection of a partner institution.
 * Explicitly excludes contactEmail, contactPhone, and private administrative details.
 */
export interface PublicInstitutionCatalog {
  institutionId: string;
  nameNe: string;
  nameEn: string;
  institutionType: InstitutionType;
  logoUrl?: string;
  officialSealUrl?: string;
  address: string;
  status: InstitutionStatus;
  agreementStatus: AgreementStatus;
  agreementCompleted: boolean;
  updatedAt?: Timestamp;
}

export function toPublicInstitutionCatalog(profile: InstitutionProfile): PublicInstitutionCatalog {
  return {
    institutionId: profile.institutionId,
    nameNe: profile.nameNe,
    nameEn: profile.nameEn,
    institutionType: profile.institutionType,
    ...(profile.logoUrl ? { logoUrl: profile.logoUrl } : {}),
    ...(profile.officialSealUrl ? { officialSealUrl: profile.officialSealUrl } : {}),
    address: profile.address,
    status: profile.status,
    agreementStatus: profile.agreementStatus,
    agreementCompleted: profile.agreementCompleted,
    ...(profile.updatedAt ? { updatedAt: profile.updatedAt } : {}),
  };
}

export type ProgramType = 'Workshop' | 'Training' | 'Project' | 'Course';
export type ProgramStatus = 'Draft' | 'Registration Open' | 'Active' | 'Completed' | 'Archived' | 'Disabled';
export type RegistrationStatus = 'Open' | 'Closed';

export interface InstitutionalProgram {
  programId: string;
  institutionId: string;
  titleNe: string;
  titleEn: string;
  programType: ProgramType;
  description: string;
  startDate: string;
  endDate: string;
  venueOrMode: string;
  registrationOpenDate: string;
  registrationCloseDate: string;
  registrationOpenDateTs?: Timestamp;
  registrationCloseDateTs?: Timestamp;
  capacity?: number;
  registrationStatus: RegistrationStatus;
  eligibilityRequirements: string;
  programStatus: ProgramStatus;
  isActivated: boolean;
  activatedAt?: string;
  activatedBy?: string;
  certificateWindowDays?: number;
  certificateWindowClosesAt?: string;
  certificateWindowClosesAtTs?: Timestamp;
  archivedAt?: string;
  reopenReason?: string;
  reopenedAt?: string;
  reopenedBy?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type RegistrationSource = 'PUBLIC' | 'ADMIN';
export type ParticipantStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'PARTICIPATING'
  | 'COMPLETED'
  | 'CERTIFICATE_ELIGIBLE'
  | 'CERTIFICATE_ISSUED';

export interface InstitutionalRegistration {
  registrationId: string;
  programId: string;
  institutionId: string;
  learnerNameNe: string;
  learnerNameEn: string;
  email?: string;
  contactNumber: string;
  address?: string;
  additionalInfo?: string;
  registrationSource: RegistrationSource;
  status: ParticipantStatus;
  attendancePresent?: boolean;
  courseCompleted?: boolean;
  registeredAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface InstitutionalCertificateSnapshot {
  certificateId: string;
  registrationId: string;
  programId: string;
  institutionId: string;
  learnerName: string;
  programTitle: string;
  institutionName: string;
  institutionType: InstitutionType;
  logoUrl?: string;
  officialSealUrl?: string;
  signatoryName: string;
  signatoryDesignation: string;
  signatureUrl?: string;
  secondSignatoryName?: string;
  secondSignatoryDesignation?: string;
  secondSignatureUrl?: string;
  issuedAt?: Timestamp;
  status: 'valid' | 'revoked';
}

/**
 * Verified Baglung Municipality, Ward No. 10 defaults.
 * Agreement Status: COMPLETED / सम्झौता सम्पन्न.
 * Operational activities remain DISABLED (Pre-Launch / Not Started).
 * Missing personal contact/dates are preserved as empty without fabricated data.
 */
export const BAGLUNG_WARD_10_INSTITUTION_DEFAULT: InstitutionProfile = {
  institutionId: 'baglung-ward-10',
  nameNe: 'बागलुङ नगरपालिका, वडा नं. १०',
  nameEn: 'Baglung Municipality, Ward No. 10',
  institutionType: 'Ward',
  logoUrl: '/assets/certificate/nepal_emblem.png',
  officialSealUrl: '/assets/certificate/municipal_seal.png',
  signatoryName: '',
  signatoryDesignation: 'वडा अध्यक्ष (Ward Chairperson)',
  signatureUrl: '/assets/certificate/chairperson_sig.png',
  secondSignatoryName: '',
  secondSignatoryDesignation: 'कार्यक्रम संयोजक (Program Coordinator)',
  secondSignatureUrl: '/assets/certificate/coordinator_sig.png',
  address: 'बागलुङ नगरपालिका, वडा नं. १०, बागलुङ',
  contactEmail: '',
  contactPhone: '',
  status: 'active',
  agreementStatus: 'SIGNED',
  agreementCompleted: true,
  agreementDate: '',
};

export const BAGLUNG_WARD_10_PROGRAM_DEFAULT: InstitutionalProgram = {
  programId: 'prog-baglung-ward-10-ai-workshop',
  institutionId: 'baglung-ward-10',
  titleNe: 'वडास्तरीय व्यावहारिक एआई साक्षरता तथा सीप विकास कार्यशाला',
  titleEn: 'Ward-Level Practical AI Literacy & Skill Development Workshop',
  programType: 'Workshop',
  description: 'बागलुङ नगरपालिका, वडा नं. १० का विद्यार्थी, शिक्षक तथा स्थानीय बासिन्दाहरूका लागि व्यावहारिक एआई सीप विकास कार्यक्रम। (प्रस्तावित तयारी ढाँचा)',
  startDate: '',
  endDate: '',
  venueOrMode: 'वडा कार्यालय सभाहल (Ward Hall) / Online',
  registrationOpenDate: '',
  registrationCloseDate: '',
  capacity: 50,
  registrationStatus: 'Closed',
  programStatus: 'Draft',
  isActivated: false,
  eligibilityRequirements: 'कार्यशालामा नियमित उपस्थिति तथा प्रयोगात्मक अभ्यास कार्य सम्पन्न गरेको।',
};
