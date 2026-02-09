import { Appointment, AppointmentStatus, Business, Service, SubscriptionTier, User, UserRole } from '../types';

// Helper to generate format xxx-yyyy-zzz
export const generateMeetingCode = (): string => {
  const segment = (len: number) => Math.random().toString(36).substring(2, 2 + len);
  return `${segment(3)}-${segment(4)}-${segment(3)}`;
};

// Mock Users
export const MOCK_USERS: User[] = [
  { id: 1, phoneNumber: "09120000001", fullName: "Ali Rezaei", role: UserRole.BusinessOwner, isActive: true, subscriptionTier: SubscriptionTier.Free },
  { id: 2, phoneNumber: "09120000002", fullName: "Sara Mohammadi", role: UserRole.Customer, isActive: true, subscriptionTier: SubscriptionTier.Premium },
  { id: 3, phoneNumber: "09120000003", fullName: "Reza Karimi", role: UserRole.Customer, isActive: true, subscriptionTier: SubscriptionTier.Free },
];

// Mock Business
export const MOCK_BUSINESS: Business = {
  id: 101,
  ownerId: 1,
  name: "Tech Consultancy Pro",
  urlSlug: "tech-pro",
  category: "Consulting",
  description: "Professional technical consultation services online.",
  address: "Tehran, Iran",
  phone: "02188888888",
  owner: MOCK_USERS[0],
};

// Mock Services
export const MOCK_SERVICES: Service[] = [
  { id: 201, businessId: 101, name: "Initial Consultation", description: "30 min intro call", price: 500000, durationMinutes: 30, isActive: true },
  { id: 202, businessId: 101, name: "Deep Dive Strategy", description: "1 hour strategy planning", price: 1000000, durationMinutes: 60, isActive: true },
];

// Mock Appointments
export const MOCK_APPOINTMENTS: Appointment[] = [
  {
    id: 1001,
    businessId: 101,
    serviceId: 201,
    customerId: 2,
    startDateTime: new Date(new Date().setHours(new Date().getHours() - 1)).toISOString(), // 1 hour ago
    endDateTime: new Date(new Date().setHours(new Date().getHours() - 0.5)).toISOString(),
    status: AppointmentStatus.Completed,
    agreedPrice: 500000,
    business: MOCK_BUSINESS,
    service: MOCK_SERVICES[0],
    customer: MOCK_USERS[1],
    meetingCode: 'abc-defg-hij'
  },
  {
    id: 1002,
    businessId: 101,
    serviceId: 202,
    customerId: 3,
    startDateTime: new Date().toISOString(), // NOW
    endDateTime: new Date(new Date().getTime() + 60 * 60 * 1000).toISOString(),
    status: AppointmentStatus.Confirmed,
    agreedPrice: 1000000,
    business: MOCK_BUSINESS,
    service: MOCK_SERVICES[1],
    customer: MOCK_USERS[2],
    meetingCode: 'qhr-tmvd-pjy' // Example from prompt
  },
  {
    id: 1003,
    businessId: 101,
    serviceId: 201,
    customerId: 2,
    startDateTime: new Date(new Date().setDate(new Date().getDate() + 1)).toISOString(), // Tomorrow
    endDateTime: new Date(new Date().setDate(new Date().getDate() + 1) + 30 * 60 * 1000).toISOString(),
    status: AppointmentStatus.Pending,
    agreedPrice: 500000,
    business: MOCK_BUSINESS,
    service: MOCK_SERVICES[0],
    customer: MOCK_USERS[1],
    meetingCode: generateMeetingCode()
  },
];

export const getCurrentUser = (): User => MOCK_USERS[0]; // Simulating logged-in user (Business Owner, Free Tier)
