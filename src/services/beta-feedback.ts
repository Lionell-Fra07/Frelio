export const topics = ['Bug', 'Crash', 'Confusing behavior', 'Missing feature', 'Suggestion'] as const;
export const features = [
  'General',
  'Sign in',
  'Home',
  'Clients',
  'Projects',
  'Tasks',
  'Finances',
  'AI',
  'Settings',
] as const;

export function betaDraft(
  topic: string,
  feature: string,
  diagnostics: boolean,
  version: string,
  platform: string,
  address?: string,
) {
  if (!topics.some((t) => t === topic) || !features.some((f) => f === feature))
    throw Error('Unknown feedback category');
  const subject = 'Frelio beta · ' + topic + ' · ' + feature;
  const details = diagnostics ? ['Version ' + version + ' on ' + platform] : [];
  const body = [
    ...details,
    'Please use fictional examples. Omit private or financial details and sign-in links.',
    '',
    'What were you trying to do?',
    '',
    'What happened?',
    '',
    'What did you expect?',
    '',
  ].join('\n');
  const recipient = address?.trim();
  const mailto =
    recipient && /^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(recipient)
      ? 'mailto:' +
        recipient +
        '?subject=' +
        encodeURIComponent(subject) +
        '&body=' +
        encodeURIComponent(body)
      : null;
  return { subject, body, mailto };
}
