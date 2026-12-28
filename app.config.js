// Evaluated by Expo tooling. Keep this validation outside the mobile bundle.
module.exports = ({ config }) => {
  const env = process.env;
  const target = env.EXPO_PUBLIC_APP_ENV;
  if (env.EXPO_PUBLIC_WORKSPACE_ASSISTANT &&
      (target !== 'preview' || env.EXPO_PUBLIC_WORKSPACE_ASSISTANT !== 'beta')) {
    throw Error('Workspace assistant requires the dedicated beta build.');
  }
  const profile = env.EAS_BUILD_PROFILE;
  const expected = {
    development: 'development',
    preview: 'preview',
    'beta-apk': 'preview',
    beta: 'preview',
    production: 'production',
  };
  if (profile && (!expected[profile] || expected[profile] !== target)) {
    throw Error('Unexpected Frelio build profile or environment.');
  }
  if (target && target !== 'development') {
    const host = env.FRELIO_APPROVED_HOST;
    const betaHost = 'glrvpyvyiprhsfyhuhzh.supabase.co';
    const key = env.EXPO_PUBLIC_SUPABASE_KEY || env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (
      !['preview', 'production'].includes(target) ||
      (target === 'preview') !== (host === betaHost) ||
      !/^[a-z0-9]{20}\.supabase\.co$/.test(host ?? '') ||
      env.EXPO_PUBLIC_SUPABASE_URL !== 'https://' + host ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key ?? '') ||
      (env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY && env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY !== key) ||
      env.EXPO_PUBLIC_DEV_SOCIAL_AUTH === 'true' ||
      env.EXPO_PUBLIC_DISABLE_ASSISTANT !== 'true'
    ) {
      throw Error('Configure the approved Supabase host, publishable key and beta feature flags.');
    }
    if (profile && !/^[^\s@?#]+@[^\s@?#]+\.[^\s@?#]+$/.test(env.EXPO_PUBLIC_SUPPORT_EMAIL ?? '')) {
      throw Error('Set a monitored beta support address.');
    }
  }
  if (env.FRELIO_WEB_BETA === '1' && target === 'preview') {
    return { ...config, web: { ...config.web, output: 'single' } };
  }
  return config;
};
