import { useRef, useState } from 'react';
import { Button, Card, Header, T, Back, Screen } from '@/components/ui/primitives';
import { Field } from '@/components/ui/fields';
import { deleteOwnAccount, supabase } from '@/config/supabase';
import { useWorkspace } from '@/services/workspace';
import { useAuth } from '@/services/auth';

export function DeleteAccount() {
  const { user } = useAuth(),
    { eraseLocal } = useWorkspace();
  const [password, setPassword] = useState(''),
    [phrase, setPhrase] = useState('');
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const [deletedId, setDeletedId] = useState<string>();
  const deleted = !!user && deletedId === user.id;
  const lock = useRef(false);
  const enabled = !!user && (deleted || (phrase === 'DELETE' && password.length > 0));
  async function remove() {
    if (!enabled || !user || !supabase || lock.current) return;
    lock.current = true;
    let serverConfirmed = deleted;
    setBusy(true);
    setError('');
    try {
      if (!deleted) {
        const confirmed = await deleteOwnAccount(user.id, password);
        if (!confirmed) {
          setError('Password verification failed. Check your password or reset it from Sign in.');
          return;
        }
        serverConfirmed = true;
        setDeletedId(user.id);
      }
      await eraseLocal(user.id);
      if ((await supabase.auth.getSession()).data.session?.user.id === user.id) {
        const result = await supabase.auth.signOut({ scope: 'local' });
        if (result.error) throw result.error;
      }
    } catch {
      setError(
        serverConfirmed
          ? 'Account deleted. Retry to finish clearing this device and signing out.'
          : 'Deletion could not be confirmed. Check your connection and account before retrying.',
      );
    } finally {
      setPassword('');
      setBusy(false);
      lock.current = false;
    }
  }
  return (
    <Screen detail>
      {!busy && !deleted && <Back fallback="/more" />}
      <Header title="Delete account" />
      <Card>
        <T variant="heading">{user?.email}</T>
        <T>
          This permanently deletes your account, personal workspace, clients, projects, tasks, invoices,
          expenses and assistant history. It clears this account’s local data, including demo and unsynced
          records, on this device. You cannot undo this.
        </T>
        <T>
          Save any records you need first. Copies on other devices or in backups may remain. Sign out on
          other devices too.
        </T>
        {!deleted && (
          <>
            <T>
              Verify your password and type DELETE to confirm. If you use social login, set a password using
              Forgot password first.
            </T>
            <Field
              label="Current password"
              secureTextEntry
              autoCapitalize="none"
              value={password}
              onChangeText={setPassword}
              editable={!busy}
            />
            <Field
              label="Type DELETE"
              autoCorrect={false}
              autoCapitalize="characters"
              value={phrase}
              onChangeText={setPhrase}
              editable={!busy}
            />
          </>
        )}
        {!!error && <T accessibilityRole="alert">{error}</T>}
        <Button
          label={deleted ? 'Retry device cleanup' : 'Permanently delete my account'}
          danger
          disabled={!enabled || busy}
          loading={busy}
          onPress={remove}
        />
      </Card>
    </Screen>
  );
}
