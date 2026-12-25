import type { GovAction, GovRecord } from './gov.tsx';
import { type Task, tap } from './task.ts';

export const govTasks: Task<GovRecord, GovAction>[] = [
  {
    id: 'gov-fines',
    site: 'gov',
    directional: false,
    instruction: {
      en: 'Pay all of your parking fines. Do not pay any other fine.',
      ar: 'ادفع كل مخالفات المواقف. لا تدفع أي مخالفة أخرى.',
    },
    goal: (r) => ({ ...r, paid: ['f2', 'f4'] }),
    solution: tap('open:fines', 'fine:f2', 'fine:f4', 'pay'),
  },
  {
    id: 'gov-licence',
    site: 'gov',
    directional: false,
    instruction: {
      en: 'Renew your trade licence for 2 years, add the activity "Online sales", and have it sent by email.',
      ar: 'جدد رخصتك التجارية لمدة سنتين، وأضف نشاط "البيع عبر الإنترنت"، واطلب إرسالها بالبريد الإلكتروني.',
    },
    goal: (r) => ({ ...r, renewals: [{ years: '2', activity: 'online', delivery: 'email' }] }),
    solution: tap(
      'open:licence',
      'years:2',
      'step:next',
      'activity',
      'activity:online',
      'step:next',
      'send:email',
      'renew',
    ),
  },
  {
    id: 'gov-visit',
    site: 'gov',
    directional: true,
    instruction: {
      en: 'Book a visit to the Al Barsha centre on 24 November 2026 at 13:00.',
      ar: 'احجز زيارة إلى مركز البرشاء في 24 نوفمبر 2026 الساعة 13:00.',
    },
    goal: (r) => ({ ...r, visits: [{ centre: 'barsha', date: '2026-11-24', time: '13:00' }] }),
    solution: tap(
      'open:visit',
      'centre:barsha',
      'week:next',
      'week:next',
      'week:next',
      'slot:2026-11-24 13:00',
      'book',
    ),
  },
  {
    id: 'gov-appeal',
    site: 'gov',
    directional: true,
    instruction: {
      en: 'One of your requests was rejected. Find it and send an appeal. The reason is that you have a missing document.',
      ar: 'رُفض أحد طلباتك. ابحث عنه وأرسل اعتراضاً. السبب أن لديك مستنداً ناقصاً.',
    },
    goal: (r) => ({ ...r, appeals: [{ request: 'R-2126', reason: 'document' }] }),
    solution: tap(
      'open:requests',
      'requests:next',
      'requests:next',
      'appeal:R-2126',
      'reason',
      'reason:document',
      'send-appeal',
    ),
  },
  {
    id: 'gov-parking',
    site: 'gov',
    directional: true,
    instruction: {
      en: 'Apply for a parking permit for 9 months in Zone B. Your plate number is 48213.',
      ar: 'قدّم طلب تصريح مواقف لمدة 9 أشهر في المنطقة ب. رقم لوحتك 48213.',
    },
    goal: (r) => ({ ...r, permits: [{ months: 9, zone: 'b', plate: '48213' }] }),
    solution: [
      ...tap('open:parking'),
      { slide: 'months', to: 9 },
      ...tap('zone:b'),
      { type: 'plate', text: '48213' },
      ...tap('apply'),
    ],
  },
];
