import { Card, T, Header, Screen, Back } from '@/components/ui/primitives';

const contact = process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim();
const help = contact
  ? 'Contact the beta team at ' + contact + '.'
  : 'Use the contact provided in your beta invitation. A public support address is pending founder review.';
const documents = {
  privacy: [
    [
      'Privacy notice · draft',
      'For internal testing with synthetic data. The operator, lawful bases, hosting locations, cross-border safeguards, retention schedule and contact details require approval before external use.',
    ],
    [
      'Account and authentication',
      'Supabase Auth processes your email, login credentials, user identifier and session information. Your profile can include a name, business details and contact preferences. A selected identity provider may process your sign-in and share account details such as name and email.',
    ],
    [
      'Your workspace',
      'We use your entries to organize clients, addresses, contact details, notes, projects, tasks and milestones, and to calculate totals from invoices, billing snapshots, payments and expenses. Only enter information you are authorized to use. Removing a client may leave a copy of its billing details on invoices.',
    ],
    [
      'Where records go',
      'Personal records sync to the configured Supabase database. Supabase provides authentication, storage of database records and server functions. Email delivery and identity providers may also process data. The final provider list, operator roles and processing arrangements are under review.',
    ],
    [
      'On this device',
      'The installed app keeps a session and account-specific cache. Sign-out may retain local records so unsynced work survives. The browser beta keeps sessions and workspace data in memory and stores a temporary email verification value. Reloading can lose unsynced work. Protect the device and its backups. Do not share an unlocked device.',
    ],
    [
      'Assistant and feedback',
      'When available in local development, the simulated assistant uses synced workspace data. Questions, answers, report snapshots and usage records are stored in local Supabase. No paid model is active. Clearing a conversation does not reset usage. Feedback you choose to send goes through your chosen mail service or testing channel. Do not include confidential data.',
    ],
    [
      'Security and retention',
      'Account checks and database policies restrict access. No protection is absolute. Records can remain until edited or deleted. Account deletion removes the active account and linked workspace, including assistant data. Other devices, backups and operational logs may retain copies. Retention and any required legal exceptions need review.',
    ],
    [
      'Your choices',
      'Edit records and preferences in the app or use Profile & settings to request account deletion. To ask about access, correction, portability, objection, restriction, deletion or complaints, use the contact below. Rights and supervisory authorities depend on applicable law, including POPIA or GDPR where relevant.',
    ],
    ['Contact', help],
  ],
  terms: [
    [
      'Beta terms · draft',
      'Internal testing only until the operator, eligibility, applicable law and final terms are approved. Use synthetic data. Keep independent copies of important information.',
    ],
    [
      'Your account',
      'Protect your credentials, use accurate account details and report suspected unauthorized access. You are responsible for permission to store and process information you enter.',
    ],
    [
      'Acceptable use',
      'Use your own workspace for lawful purposes. Do not access another account, circumvent usage limits, disrupt services or submit unlawful or harmful content. Use only information you are authorized to share with the service providers.',
    ],
    [
      'Records and calculations',
      'Check all amounts, dates, currencies and client details. Marking an invoice sent or paid records a status. Frelio does not deliver the invoice or process payment. Summaries are estimates. Seek appropriate accounting, tax or legal advice.',
    ],
    [
      'Assistant and plans',
      'The development assistant simulates responses and can be incomplete or wrong. Verify suggestions independently. Plan names and allowances are provisional. This beta does not activate paid subscriptions.',
    ],
    [
      'Availability and ending use',
      'Features can change or be unavailable. Bugs, interruptions and data loss are possible. Stop using the app at any time. Sign out to end a session or use Delete account to remove the account. Beta access may end when testing closes. Final suspension, retention and termination terms require review.',
    ],
    ['Support', help],
  ],
};
export function Policies({ terms = false }: { terms?: boolean }) {
  return (
    <Screen detail>
      <Back fallback="/" />
      <Header title={terms ? 'Terms of service' : 'Privacy policy'} />
      {documents[terms ? 'terms' : 'privacy'].map(([title, body]) => (
        <Card key={title}>
          <T variant="heading">{title}</T>
          <T muted>{body}</T>
        </Card>
      ))}
    </Screen>
  );
}
