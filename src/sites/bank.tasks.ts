import type { BankAction, BankRecord } from './bank.tsx';
import { type Task, tap } from './task.ts';

export const bankTasks: Task<BankRecord, BankAction>[] = [
  {
    id: 'bank-send',
    site: 'bank',
    directional: false,
    instruction: {
      en: 'Send AED 1,250 to Mariam Saeed. The purpose is rent.',
      ar: 'أرسل 1,250 درهماً إلى مريم سعيد. الغرض هو الإيجار.',
    },
    goal: (r) => ({
      ...r,
      balances: { ...r.balances, current: r.balances.current - 1250 },
      sent: [{ to: 'saeed', amount: 1250, purpose: 'rent' }],
    }),
    solution: [
      ...tap('nav:send', 'to', 'to:saeed'),
      { type: 'amount', text: '1250' },
      ...tap('purpose', 'purpose:rent', 'send-money'),
    ],
  },
  {
    id: 'bank-move',
    site: 'bank',
    directional: false,
    instruction: {
      en: 'Move AED 750 from your savings account to your current account.',
      ar: 'حوّل 750 درهماً من حساب التوفير إلى الحساب الجاري.',
    },
    goal: (r) => ({
      ...r,
      balances: {
        ...r.balances,
        savings: r.balances.savings - 750,
        current: r.balances.current + 750,
      },
    }),
    solution: [...tap('nav:move', 'swap'), { type: 'amount', text: '750' }, ...tap('move-money')],
  },
  {
    id: 'bank-card',
    site: 'bank',
    directional: true,
    instruction: {
      en: 'Set the monthly limit of your card to AED 3,500, turn off online purchases, and save.',
      ar: 'اضبط الحد الشهري لبطاقتك على 3,500 درهم، وأوقف الشراء عبر الإنترنت، ثم احفظ.',
    },
    goal: (r) => ({ ...r, card: { ...r.card, limit: 3500, online: false } }),
    solution: [
      ...tap('nav:card'),
      { slide: 'limit', to: 3500 },
      ...tap('allow:online', 'save-card'),
    ],
  },
  {
    id: 'bank-dispute',
    site: 'bank',
    directional: true,
    instruction: {
      en: 'Look at your card payments for September 2026. Report the largest one as not yours.',
      ar: 'راجع مدفوعات بطاقتك في سبتمبر 2026، وأبلغ أن أكبر دفعة ليست لك.',
    },
    goal: (r) => ({ ...r, disputes: ['p4'] }),
    solution: tap('nav:payments', 'month:prev', 'month:prev', 'dispute:p4'),
  },
  {
    id: 'bank-standing',
    site: 'bank',
    directional: true,
    instruction: {
      en: 'Set up a standing order of AED 300 to Yousef Karim. The first payment is on 15 January 2027.',
      ar: 'أنشئ أمراً دائماً بمبلغ 300 درهم إلى يوسف كريم. الدفعة الأولى في 15 يناير 2027.',
    },
    goal: (r) => ({ ...r, standing: [{ to: 'karim', amount: 300, from: '2027-01-15' }] }),
    solution: [
      ...tap('nav:standing', 'to', 'to:karim'),
      { type: 'amount', text: '300' },
      ...tap('day:next', 'day:next', 'day:2027-01-15', 'save-standing'),
    ],
  },
];
