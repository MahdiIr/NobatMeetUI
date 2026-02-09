
// Matching NobatPro.Domain.Enums
export enum AppointmentStatus {
  Pending = 0,
  Confirmed = 1,
  Completed = 2,
  Cancelled = 3,
}

export enum UserRole {
  Admin = 0,
  BusinessOwner = 1,
  Customer = 2,
}

export enum SubscriptionTier {
  Free = 0,
  Premium = 1,
}

// Matching NobatPro.Domain.Entities.User
export interface User {
  id: number;
  phoneNumber: string;
  fullName: string;
  role: UserRole;
  isActive: boolean;
  subscriptionTier: SubscriptionTier;
}

// Matching NobatPro.Domain.Entities.Business
export interface Business {
  id: number;
  ownerId: number;
  name: string;
  urlSlug: string;
  category: string;
  description: string;
  address: string;
  phone: string;
  owner?: User;
  workingHoursStart?: number;
  workingHoursEnd?: number;
  daysOff?: string;
}

// Matching NobatPro.Domain.Entities.Service
export interface Service {
  id: number;
  businessId: number;
  name: string;
  description: string;
  price: number;
  durationMinutes: number;
  isActive: boolean;
}

// Matching NobatPro.Domain.Entities.Appointment
export interface Appointment {
  id: number;
  businessId: number;
  serviceId: number;
  customerId: number;
  startDateTime: string;
  endDateTime: string;
  status: AppointmentStatus;
  agreedPrice: number;
  business?: Business;
  service?: Service;
  customer?: User;
  meetingCode?: string;
  userId?: number;
  user?: User;
  createdAt?: string;
}

// Helper interface for local meeting state
export interface Participant {
  id: string;
  name: string;
  isMuted: boolean;
  isVideoOff: boolean;
  isSpeaking: boolean;
  isScreenSharing: boolean;
  isHandRaised: boolean;
  avatarUrl?: string;
  isAdmin?: boolean; 
  canAudio: boolean;
  canVideo: boolean;
  canScreenShare: boolean;
}

export interface FileData {
    fileId: string;
    fileName: string;
    fileSize: number;
}

// Admin Dashboard Types
export interface ActiveMeeting {
  code: string;
  hostName: string;
  participantCount: number;
  startTime: string;
  status: 'Active' | 'Waiting';
}

export interface AdminStats {
  totalUsers: number;
  activeMeetings: number;
  totalMeetingsToday: number;
  serverLoad: number;
}