export const MARKETING_MENU = [
  { href: '/marketing/dashboard', label: 'Dashboard' },
  { href: '/marketing/campaigns', label: 'Campaigns' },
  { href: '/marketing/linkedin-campaigns', label: 'LinkedIn Campaigns' },
  { href: '/marketing/email-campaigns', label: 'Email Campaigns' },
  { href: '/marketing/sms-campaigns', label: 'SMS Campaigns' },
  { href: '/marketing/segments', label: 'Segments' },
  { href: '/marketing/forms', label: 'Forms' },
  { href: '/marketing/landing-pages', label: 'Landing Pages' },
  { href: '/marketing/newsletters', label: 'Newsletters' },
  { href: '/marketing/automations', label: 'Automations' },
  { href: '/marketing/analytics', label: 'Analytics' },
] as const;

export const CAMPAIGN_TYPES = ['linkedin', 'email', 'sms', 'multi-channel'] as const;
export const CAMPAIGN_STATUSES = ['draft', 'active', 'paused', 'completed'] as const;

export const LINKEDIN_STAGES = [
  'Prospect',
  'Connected',
  'Engaged',
  'Qualified',
  'Sales Opportunity',
] as const;

export const SEGMENT_FILTERS = ['Industry', 'Country', 'Source', 'Tags', 'Revenue', 'Campaign'] as const;

export const LEAD_FLOW = [
  'LinkedIn Campaign',
  'Lead',
  'CRM',
  'Sales Opportunity',
  'Quote',
  'Customer',
] as const;
