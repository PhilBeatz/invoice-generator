import React from 'react';
import { Link } from 'react-router-dom';

const pages = {
  privacy: ['Privacy Policy', [
    ['Free invoice generator', 'The editor prepares your invoice in your browser. It can save drafts, logos and preferences in browser storage. Clearing site data removes those local copies. The app records attempts to print or save a free invoice as a PDF in Supabase.'],
    ['Accounts and invoices', 'Day One Tools uses Supabase for authentication and to store account, client, invoice and subscription records. When you choose to share an invoice, a recipient with the link can view it subject to the sharing settings. Sending an invoice by email provides its recipient address, invoice summary, link and optional message to our email delivery provider, Resend. The recipient can see your verified account email and use it to reply to you.'],
    ['Billing and site services', 'Stripe processes subscriptions and payment details. Day One Tools stores billing identifiers and subscription status. Vercel hosts the site. Some pages request fonts from Google Fonts. The site loads Google Ads measurement technology, which may use browser identifiers. Contact form submissions go through Formspree.'],
    ['Managing your information', 'Use the dashboard to update your records and manage sharing. For questions about information associated with your account or to request deletion, contact Day One Tools.'],
  ]],
  terms: ['Terms of Service', [
    ['Using Day One Tools', 'Day One Tools provides invoice creation, client management and sharing tools. You are responsible for the accuracy of the information on your invoices, the recipients you select and the sharing settings you choose. Only upload or send information you have permission to use.'],
    ['Accounts', 'Keep your sign-in details private and contact support if you need help securing your account. Use the service for legitimate business activity.'],
    ['Subscriptions', 'The free generator is available without an account. Account plan features and prices are shown on the pricing page. Review the billing interval, price and payment terms shown at checkout before you subscribe. You can manage your subscription in the billing portal.'],
    ['Contact', 'Contact Day One Tools for help with your account, a billing question or these terms.'],
  ]],
};

export default function PublicPage({ page, darkMode }) {
  const content = pages[page];
  return <main style={{ maxWidth: 720, margin: '0 auto', padding: '48px 22px', lineHeight: 1.65,
    fontFamily: 'system-ui, sans-serif', color: darkMode ? '#f3f4f6' : '#1f2937' }}>
    <h1>{content?.[0] || 'Page not found'}</h1>
    {content ? content[1].map(([title, paragraph]) => <section key={title} style={{ margin: '24px 0' }}>
      <h2 style={{ fontSize: '1.2rem' }}>{title}</h2><p>{paragraph}</p>
    </section>) : <p>Check the address or return to the home page.</p>}
    <Link style={{ color: darkMode ? '#93c5fd' : '#1d4ed8' }} to={content ? '/contact' : '/'}>
      {content ? 'Contact Day One Tools' : 'Go to the home page'}
    </Link>
  </main>;
}
