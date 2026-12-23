export type Lang = 'ar' | 'en';
export type Theme = 'light' | 'dark';
export type View = 'dash' | 'list' | 'form' | 'report' | 'settings' | 'accounts';

export interface Report {
  id: number;
  no: string;
  date: string;
  plant: string;
  dept: string;
  loc: string;
  by: string;
  time: string;
  hse: string;
  mgr: string;
  cat: string;
  pri: string;
  desc: string;
  risk: string;
  sev: number | string;
  a1?: string;
  o1?: string;
  d1?: string;
  s1?: string;
  a2?: string;
  o2?: string;
  d2?: string;
  s2?: string;
  a3?: string;
  o3?: string;
  d3?: string;
  s3?: string;
  root: string;
  prev: string;
  follow: string;
  cdate: string;
  state: string;
  p1?: string;
  p2?: string;
  p3?: string;
  createdAt?: number;
  updatedAt?: number;
  closedAt?: string;
  ownerId?: number | null;
  ownerName?: string | null;
}

export interface MailRoute {
  to: string;
  cc: string;
}

export interface Settings {
  font: string;
  zoom: number;
  lang: Lang;
  theme: Theme;
  mail: Record<string, MailRoute>;
}

export const CATEGORIES = ['توصيات', 'حالة حرجة', 'حادث وشيك', 'حادث إصابة', 'مخالفة'];
export const PRIORITIES = ['فورية', 'خلال 24 ساعة', 'خلال أسبوع'];
export const FOLLOW = ['Pending', 'Done'];
export const STATE_OPEN = 'مفتوح';
export const STATE_CLOSED = 'تم الإغلاق والتحقق';

export const CATEGORY_EN: Record<string, string> = {
  'توصيات': 'Recommendation',
  'حالة حرجة': 'Critical condition',
  'حادث وشيك': 'Near miss',
  'حادث إصابة': 'Injury incident',
  'مخالفة': 'Violation',
};

export const PRIORITY_EN: Record<string, string> = {
  'فورية': 'Immediate',
  'خلال 24 ساعة': 'Within 24 hours',
  'خلال أسبوع': 'Within a week',
};
