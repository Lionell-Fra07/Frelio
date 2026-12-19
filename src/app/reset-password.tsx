import { useState } from 'react';
import { router, type Href } from 'expo-router';
import { Button, T } from '@/components/ui/primitives';
import { Field } from '@/components/ui/fields';
import { AuthFooter, AuthMessage, AuthShell } from '@/components/auth/AuthShell';
import { useAuth } from '@/services/auth';

export default function ResetPassword() {
  const { recoveryPending, updatePassword, signOut } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const leave = async () => {
    if (loading) return;
    setLoading(true);
    const result = await signOut();
    setLoading(false);
    if (result.error) setError(result.error);
    else router.replace('/sign-in' as Href);
  };
  const submit = async () => {
    if (loading) return;
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    const result = await updatePassword(password);
    setLoading(false);
    if (result.error) setError(result.error);
  };
  return (
    <AuthShell title="Choose a new password" subtitle="Create a new password for your Frelio account.">
      {!recoveryPending ? (
        <>
          <T>This page is only available from a valid password reset link.</T>
          <Button label="Back to sign in" onPress={leave} />
        </>
      ) : (
        <>
          <Field
            label="New password"
            value={password}
            onChangeText={setPassword}
            autoCapitalize="none"
            autoComplete="new-password"
            secureTextEntry
            textContentType="newPassword"
            placeholder="At least 8 characters"
            editable={!loading}
          />
          <Field
            label="Confirm new password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            autoCapitalize="none"
            autoComplete="new-password"
            secureTextEntry
            textContentType="newPassword"
            editable={!loading}
          />
          <AuthMessage message={error} />
          <Button label="Update password" onPress={submit} loading={loading} disabled={loading} />
        </>
      )}
      <AuthFooter prompt="Need another account?" action="Back to sign in" onPress={leave} />
    </AuthShell>
  );
}
