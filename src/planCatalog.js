export const PLAN_LIMITS = {
  none: {
    // No trial started - no dashboard access at all
    invoicesPerMonth: 0,
    customers: 0,
    products: 0,
    emailsPerMonth: 0,
    categories: 0,
    paymentMethods: 0,
    employees: 0,
    analytics: false,
    advancedTemplates: false,
    prioritySupport: false,
  },
  trial: {
    // 7-day trial gets reduced access
    invoicesPerMonth: 25,
    customers: 25,
    products: 25,
    emailsPerMonth: 5,
    categories: 3,
    paymentMethods: 1,
    employees: 0,
    analytics: true,
    advancedTemplates: true,
    prioritySupport: false,
  },
  trial_expired: {
    // Trial expired - no access
    invoicesPerMonth: 0,
    customers: 0,
    products: 0,
    emailsPerMonth: 0,
    categories: 0,
    paymentMethods: 0,
    employees: 0,
    analytics: false,
    advancedTemplates: false,
    prioritySupport: false,
  },
  solo: {
    invoicesPerMonth: 100,
    customers: 100,
    products: 100,
    emailsPerMonth: 50,
    categories: 10,
    paymentMethods: 5,
    employees: 0,
    analytics: true,
    advancedTemplates: true,
    prioritySupport: false,
  },
  pro: {
    invoicesPerMonth: 1000,
    customers: 2000,
    products: 1000,
    emailsPerMonth: 200,
    categories: 200,
    paymentMethods: 999999, // unlimited
    employees: 999999, // unlimited
    analytics: true,
    advancedTemplates: true,
    prioritySupport: true,
  },
};

export const TRIAL_DESCRIPTION = `Your 7-day trial includes up to ${PLAN_LIMITS.trial.invoicesPerMonth} invoices and ${PLAN_LIMITS.trial.emailsPerMonth} invoice emails.`;
