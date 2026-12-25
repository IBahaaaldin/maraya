import type { ClinicAction, ClinicRecord } from './clinic.tsx';
import { type Task, tap } from './task.ts';

const booked = (doctor: string, date: string, time: string) =>
  ({ id: 'v4', doctor, date, time, status: 'booked' }) as const;

export const clinicTasks: Task<ClinicRecord, ClinicAction>[] = [
  {
    id: 'clinic-book',
    site: 'clinic',
    directional: true,
    instruction: {
      en: 'Book an appointment with Dr. Layla Haddad on 16 December 2026 at 10:30.',
      ar: 'احجز موعداً مع د. ليلى حداد في 16 ديسمبر 2026 الساعة 10:30.',
    },
    goal: (r) => ({ ...r, visits: [...r.visits, booked('layla', '2026-12-16', '10:30')] }),
    solution: tap('choose:layla', 'day:next', 'day:2026-12-16', 'time:10:30', 'confirm'),
  },
  {
    id: 'clinic-move',
    site: 'clinic',
    directional: true,
    instruction: {
      en: 'Move your dentist appointment to 7 January 2027 at 16:00.',
      ar: 'غيّر موعدك عند طبيبة الأسنان إلى 7 يناير 2027 الساعة 16:00.',
    },
    goal: (r) => ({
      ...r,
      visits: r.visits.map((v) =>
        v.id === 'v2' ? { ...v, date: '2027-01-07', time: '16:00' } : v,
      ),
    }),
    solution: tap(
      'nav:visits',
      'move:v2',
      'day:next',
      'day:next',
      'day:2027-01-07',
      'time:16:00',
      'confirm',
    ),
  },
  {
    id: 'clinic-form',
    site: 'clinic',
    directional: true,
    instruction: {
      en: 'Fill in the form for before your visit. Your pain is 7 out of 10, you are allergic to penicillin and nuts, and you do not smoke. Send it.',
      ar: 'املأ نموذج ما قبل الزيارة. شدة الألم لديك 7 من 10، ولديك حساسية من البنسلين والمكسرات، ولا تدخن. ثم أرسل النموذج.',
    },
    goal: (r) => ({ ...r, forms: [{ pain: 7, allergies: ['nuts', 'penicillin'], smoker: 'no' }] }),
    solution: [
      ...tap('nav:form'),
      { slide: 'pain', to: 7 },
      ...tap('allergy:penicillin', 'allergy:nuts', 'send-form'),
    ],
  },
  {
    id: 'clinic-cancel',
    site: 'clinic',
    directional: false,
    instruction: {
      en: 'You have two appointments with Dr. Omar Nasser. Cancel the later one and keep everything else.',
      ar: 'لديك موعدان مع د. عمر ناصر. ألغِ الموعد الأبعد تاريخاً وأبقِ كل شيء آخر كما هو.',
    },
    goal: (r) => ({
      ...r,
      visits: r.visits.map((v) => (v.id === 'v3' ? { ...v, status: 'cancelled' } : v)),
    }),
    solution: tap('nav:visits', 'cancel:v3'),
  },
  {
    id: 'clinic-find',
    site: 'clinic',
    directional: false,
    instruction: {
      en: "Find a children's doctor who speaks Hindi and book the earliest of that doctor's next appointments.",
      ar: 'ابحث عن طبيب أطفال يتحدث الهندية، واحجز أبكر موعد من أقرب المواعيد لديه.',
    },
    goal: (r) => ({ ...r, visits: [...r.visits, booked('priya', '2026-11-04', '09:00')] }),
    solution: tap('specialty', 'specialty:children', 'quick:priya:2026-11-04'),
  },
];
