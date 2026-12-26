import { useState } from 'react';
import { Platform, Switch } from 'react-native';
import Constants from 'expo-constants';
import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { betaDraft, features, topics } from '@/services/beta-feedback';
import { Card, Button, T } from '@/components/ui/primitives';
import { Select } from '@/components/ui/fields';

const options = (values: readonly string[]) => values.map((id) => ({ id, name: id }));
export function BetaFeedback() {
  const [topic, setTopic] = useState<string>(topics[0]);
  const [feature, setFeature] = useState<string>(features[0]);
  const [include, setInclude] = useState(false);
  const [message, setMessage] = useState('');
  const version = Constants.expoConfig?.version ?? 'unknown';
  const draft = betaDraft(
    topic,
    feature,
    include,
    version,
    Platform.OS,
    process.env.EXPO_PUBLIC_SUPPORT_EMAIL,
  );
  async function open() {
    if (!draft.mailto) return;
    try {
      await Linking.openURL(draft.mailto);
      setMessage('Review and send the draft in your email app.');
    } catch {
      setMessage('Email could not open. Copy the template and use your invitation’s feedback channel.');
    }
  }
  async function copy() {
    try {
      const copied = await Clipboard.setStringAsync(draft.subject + '\n\n' + draft.body);
      setMessage(
        copied
          ? 'Template copied. Paste it into your private beta feedback channel.'
          : 'Copy failed. Use the prompts above.',
      );
    } catch {
      setMessage('Copy failed. Use the prompts above.');
    }
  }
  return (
    <Card>
      <T variant="heading">Share beta feedback</T>
      <T muted>
        Describe your steps, what happened and what you expected. Use fictional examples. Leave out names,
        invoices, amounts, chats, passwords and sign-in links.
      </T>
      <Select label="Feedback type" options={options(topics)} value={topic} onChange={setTopic} />
      <Select label="Feature" options={options(features)} value={feature} onChange={setFeature} />
      <T>
        Include version {version} and platform ({Platform.OS})
      </T>
      <Switch
        accessibilityLabel="Include version and platform"
        value={include}
        onValueChange={setInclude}
      />
      <T muted>
        Only your selections and the blank prompts go into the draft. You decide what to send. Your mail
        service shares your sender address.
      </T>
      {draft.mailto ? (
        <Button label="Review email draft" onPress={open} />
      ) : (
        <T>Use TestFlight or the private feedback contact in your invitation.</T>
      )}
      <Button label="Copy feedback template" secondary onPress={copy} />
      {!!message && <T accessibilityRole="alert">{message}</T>}
    </Card>
  );
}
