import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Circle, Path } from 'react-native-svg';
import { ClientStatus } from '@/components/ClientStatus';
import { useWorkspace } from '@/services/workspace';
import { currencies, type Currency } from '@/types/workspace';
import { usePalette } from '@/hooks/use-theme';
import { Button, Choices, Header, Screen, T, Tap, layout } from '@/components/ui/primitives';
import { Field, Select, optionsOf } from '@/components/ui/fields';
import { Wordmark } from '@/components/navigation/WorkspaceNav';
import { Icon, type IconName } from '@/components/ui/Icon';
const steps = [
  [
    'Your freelance business, organized.',
    'Bring your clients, projects and finances into one workspace.',
  ],
  ['Stay on top of every project.', 'Plan milestones, check off tasks and see what’s due next.'],
  ['Know your numbers.', 'Track invoices, record expenses and follow the income you receive.'],
  ['Build your workspace.', 'Use your personal workspace or try a separate demo on this device.'],
];
function Preview({ step }: { step: number }) {
  const p = usePalette(),
    icons: IconName[] = ['layers', 'task', 'chart', 'business'];
  const labels = [
    ['Workspace', 'Projects', 'Clients', 'Finances'],
    ['Project checklist', 'Discovery', 'Design review', 'Handoff'],
    ['Cash flow', 'Income', 'Expenses', 'Net earnings'],
    ['Workspace settings', 'Profile', 'Currency', 'Invoices'],
  ][step];
  return (
    <View
      style={{
        backgroundColor: '#132F3D',
        borderRadius: 25,
        padding: 24,
        overflow: 'hidden',
        minHeight: 218,
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <View style={{ position: 'absolute', right: -45, top: -42 }}>
        <Svg width={250} height={250} viewBox="0 0 250 250">
          {[42, 60, 78, 96, 114].map((r) => (
            <Circle key={r} cx="125" cy="125" r={r} fill="none" stroke="#2E575E" />
          ))}
        </Svg>
      </View>
      <View
        style={{
          width: '90%',
          maxWidth: 340,
          padding: 17,
          borderRadius: 15,
          borderWidth: 1,
          borderColor: '#4D6A70',
          backgroundColor: '#214451',
          gap: 10,
        }}
      >
        <View style={layout.row}>
          <Icon name={icons[step]} size={20} color="#9CE5C6" />
          <T color="#EFFAF5" variant="heading">
            {labels[0]}
          </T>
        </View>
        {step === 2 ? (
          <Svg width="100%" height={76} viewBox="0 0 240 70">
            <Path
              d="M0 60 C25 60 30 30 65 38 S110 55 140 30 S180 40 237 7"
              stroke="#9CE5C6"
              strokeWidth={3}
              fill="none"
            />
            <Path
              d="M0 68 Q45 55 75 60 T150 53 T238 50"
              stroke="#DEAA98"
              strokeWidth={2}
              fill="none"
            />
          </Svg>
        ) : (
          labels.slice(1).map((v, i) => (
            <View key={v} style={layout.row}>
              <Icon
                name={step === 1 ? 'check' : (['project', 'client', 'finance'] as const)[i]}
                size={15}
                color={p.mint}
              />
              <T variant="small" color="#D5E6E5">
                {v}
              </T>
              <View style={{ flex: 1, height: 1, backgroundColor: '#42616A' }} />
            </View>
          ))
        )}
      </View>
    </View>
  );
}
export default function Onboarding() {
  const { state, update, notify, clientsLoading, clientsError, finishIntroduction } = useWorkspace();
  const p = usePalette();
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState('');
  const draft = state.introduction ?? { step: 0 };
  const { step, name = state.profile.name, currency = state.profile.currency,
    choice = state.mode === 'demo' ? 'Demo' : 'Personal' } = draft;
  const change = (patch: Partial<typeof draft>) =>
    !saving && update(s => ({ ...s, introduction: { ...(s.introduction ?? draft), ...patch } }));
  const finish = async (skip = false) => {
    if (saving) return;
    setSaving(true);
    const mode = skip ? state.mode : choice === 'Personal' ? 'personal' : 'demo';
    const details = !skip && mode === 'personal' ? { ...state.profile, name: name.trim(), currency } : undefined;
    const message = await finishIntroduction(mode, details);
    setSaving(false);
    if (message) return setFailure(message);
    router.replace('/');
    if (!skip) notify('Workspace ready', 'saved');
  };
  if (clientsLoading || clientsError) return <ClientStatus detail />;
  return (
    <Screen detail>
      <View style={layout.between}>
        <Wordmark />
        <Tap label="Skip introduction" style={{ padding: 13 }} onPress={() => finish(true)}>
          <T variant="label">Skip</T>
        </Tap>
      </View>
      <Animated.View key={step} entering={FadeIn.duration(200).reduceMotion(ReduceMotion.System)}>
        <Preview step={step} />
      </Animated.View>
      <View style={layout.row} accessibilityLabel={'Step ' + (step + 1) + ' of 4'}>
        {steps.map((_, i) => (
          <View
            key={i}
            style={{
              height: 6,
              width: i === step ? 34 : 10,
              borderRadius: 3,
              backgroundColor: i <= step ? p.teal : p.border,
            }}
          />
        ))}
      </View>
      <Header title={steps[step][0]} subtitle={steps[step][1]} />
      {step === 3 && (
        <>
          <Choices value={choice} options={['Personal', 'Demo']} onChange={choice => change({ choice })} />
          {choice === 'Personal' && (
            <>
              <Field label="Your name (optional)" value={name} onChangeText={name => change({ name })} />
              <Select
                label="Preferred currency"
                value={currency}
                options={optionsOf(currencies)}
                onChange={(v) => change({ currency: v as Currency })}
              />
            </>
          )}
        </>
      )}
      {!!failure && <T accessibilityRole="alert">{failure}</T>}
      <Button
        loading={saving}
        disabled={saving}
        label={step === 3 ? 'Open workspace' : 'Continue'}
        icon="arrow"
        onPress={() => (step === 3 ? finish() : change({ step: step + 1 }))}
      />
      {step > 0 && <Button label="Previous" secondary onPress={() => change({ step: step - 1 })} />}
    </Screen>
  );
}
