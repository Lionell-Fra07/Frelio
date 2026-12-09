import { useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Circle, Path } from 'react-native-svg';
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
  ['Build your workspace.', 'Start with a clean workspace or explore a separate sample business.'],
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
        borderRadius: 22,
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
  const { state, update, notify } = useWorkspace(),
    p = usePalette(),
    [step, setStep] = useState(0),
    [name, setName] = useState(state.profile.name),
    [currency, setCurrency] = useState<Currency>(state.profile.currency),
    [choice, setChoice] = useState('Personal');
  const finish = (skip = false) => {
    update((s) => ({
      ...s,
      onboarded: true,
      mode: skip ? s.mode : choice === 'Personal' ? 'personal' : 'demo',
      profile:
        !skip && choice === 'Personal' ? { ...s.profile, name: name.trim(), currency } : s.profile,
    }));
    router.replace('/');
    if (!skip) notify('Workspace ready');
  };
  return (
    <Screen detail>
      <View style={layout.between}>
        <Wordmark />
        <Tap label="Skip introduction" style={{ padding: 13 }} onPress={() => finish(true)}>
          <T variant="label">Skip</T>
        </Tap>
      </View>
      <Preview step={step} />
      <View style={layout.row} accessibilityLabel={'Step ' + (step + 1) + ' of 4'}>
        {steps.map((_, i) => (
          <View
            key={i}
            style={{
              height: 5,
              width: i === step ? 30 : 9,
              borderRadius: 3,
              backgroundColor: i <= step ? p.teal : p.border,
            }}
          />
        ))}
      </View>
      <Header title={steps[step][0]} subtitle={steps[step][1]} />
      {step === 3 && (
        <>
          <Choices value={choice} options={['Personal', 'Demo']} onChange={setChoice} />
          {choice === 'Personal' && (
            <>
              <Field label="Your name (optional)" value={name} onChangeText={setName} />
              <Select
                label="Preferred currency"
                value={currency}
                options={optionsOf(currencies)}
                onChange={(v) => setCurrency(v as Currency)}
              />
            </>
          )}
        </>
      )}
      <Button
        label={step === 3 ? 'Open workspace' : 'Continue'}
        icon="arrow"
        onPress={() => (step === 3 ? finish() : setStep((v) => v + 1))}
      />
      {step > 0 && <Button label="Previous" secondary onPress={() => setStep((v) => v - 1)} />}
    </Screen>
  );
}
