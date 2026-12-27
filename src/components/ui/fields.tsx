import { useMotionPreference } from '@/hooks/use-motion-preference';
import { BlurView } from '@/components/ui/SurfaceBlur';
import { useSolidSurface } from '@/hooks/use-solid-surface';
import { useState, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Pressable,
  ScrollView,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { motion, radii, sizes } from '@/constants/theme';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';
import { useDarkMode, usePalette } from '@/hooks/use-theme';
import { feedback } from './feedback';
import { appear, rise } from './motion';
import { Icon } from './Icon';
import { Button, IconButton, T, Tap, layout } from './primitives';
import { dateLabel, iso, validDate } from '@/services/ledger';

const FocusInput = Animated.createAnimatedComponent(TextInput);
const enter = FadeInDown.duration(motion.quick).reduceMotion(ReduceMotion.System);

function Validation({ error }: { error?: string }) {
  const p = usePalette();
  if (!error) return null;
  return (
    <Animated.View entering={enter}>
      <T accessibilityRole="alert" color={p.danger} variant="small">
        {error}
      </T>
    </Animated.View>
  );
}

export function Field({
  label,
  error,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  const p = usePalette();
  const [focused, focus] = useState(false);
  const reduced = useMotionPreference();
  return (
    <View style={{ gap: 6 }}>
      <T color={error ? p.danger : focused ? p.teal : p.ink} variant="label">
        {label}
      </T>
      <FocusInput
        accessibilityLabel={label}
        placeholderTextColor={p.muted}
        selectionColor={p.teal}
        {...props}
        onFocus={(event) => {
          focus(true);
          props.onFocus?.(event);
        }}
        onBlur={(event) => {
          focus(false);
          props.onBlur?.(event);
        }}
        style={[
          !reduced && {
            transitionProperty: ['borderColor', 'backgroundColor', 'boxShadow'],
            transitionDuration: motion.quick,
          },
          {
            borderWidth: 1,
            borderColor: error ? p.danger : focused ? p.teal : p.border,
            boxShadow: focused
              ? [
                  {
                    offsetX: 0,
                    offsetY: 0,
                    blurRadius: 0,
                    spreadDistance: 3,
                    color: (error ? p.danger : p.teal) + '20',
                  },
                ]
              : undefined,
            borderRadius: radii.field,
            minHeight: props.multiline ? 108 : sizes.control,
            paddingHorizontal: 13,
            paddingVertical: 11,
            backgroundColor: p.surface,
            color: p.ink,
            fontFamily: 'DMRegular',
            fontSize: 16,
            textAlignVertical: props.multiline ? 'top' : 'center',
          },
          props.style,
        ]}
      />
      <Validation error={error} />
    </View>
  );
}
export function Search({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  const p = usePalette();
  const [focused, focus] = useState(false);
  const reduced = useMotionPreference();
  return (
    <Animated.View
      style={[
        layout.row,
        !reduced && {
          transitionProperty: ['borderColor', 'backgroundColor'],
          transitionDuration: motion.quick,
        },
        {
          backgroundColor: focused ? p.tint : p.surface,
          borderColor: focused ? p.teal : p.border,
          borderWidth: 1,
          borderRadius: radii.field,
          paddingHorizontal: 13,
        },
      ]}
    >
      <Icon name="search" color={focused ? p.teal : p.muted} size={18} />
      <TextInput
        accessibilityLabel={placeholder}
        placeholder={placeholder}
        onFocus={() => focus(true)}
        onBlur={() => focus(false)}
        returnKeyType="search"
        autoCorrect={false}
        selectionColor={p.teal}
        placeholderTextColor={p.muted}
        value={value}
        onChangeText={onChange}
        style={{
          flex: 1,
          minHeight: sizes.control,
          color: p.ink,
          fontFamily: 'DMRegular',
          fontSize: 16,
        }}
      />
      {!!value && (
        <Tap
          label="Clear search"
          onPress={() => onChange('')}
          style={{ padding: 14, marginRight: -10 }}
        >
          <Icon name="close" size={16} />
        </Tap>
      )}
    </Animated.View>
  );
}
export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const p = usePalette(),
    dark = useDarkMode(),
    solid = useSolidSurface(),
    reduced = useMotionPreference();
  return (
    <Modal transparent visible onRequestClose={close} animationType={reduced ? 'none' : 'fade'}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{
          flex: 1,
          justifyContent: 'flex-end',
          alignItems: 'center',
        }}
      >
        {Platform.OS === 'ios' && !solid && (
          <BlurView
            pointerEvents="none"
            style={{ position: 'absolute', inset: 0 }}
            intensity={22}
            tint={dark ? 'dark' : 'light'}
          />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss dialog"
          onPress={close}
          style={{ position: 'absolute', inset: 0, backgroundColor: p.scrim }}
        />
        <Animated.View
          entering={reduced ? undefined : rise}
          style={{ width: '100%', maxWidth: 540, maxHeight: '88%' }}
        >
          <SafeAreaView
            edges={['bottom', 'left', 'right']}
            accessibilityViewIsModal
            style={{
              width: '100%',
              flexShrink: 1,
              backgroundColor: p.surface,
              borderTopLeftRadius: radii.sheet,
              borderTopRightRadius: radii.sheet,
              padding: 20,
              gap: 12,
            }}
          >
            <View
              style={{
                alignSelf: 'center',
                backgroundColor: p.border,
                width: 38,
                height: 5,
                borderRadius: 3,
              }}
            />
            <View style={layout.between}>
              <T variant="section">{title}</T>
              <IconButton icon="close" label="Close dialog" onPress={close} />
            </View>
            <ScrollView
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 10, paddingBottom: 16 }}
            >
              {children}
            </ScrollView>
          </SafeAreaView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function Select({
  label,
  value,
  options,
  onChange,
  error,
}: {
  label: string;
  value: string;
  options: readonly { id: string; name: string }[];
  onChange: (v: string) => void;
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  const p = usePalette();
  return (
    <View style={{ gap: 6 }}>
      <T variant="label">{label}</T>
      <Tap
        label={label + ', ' + (options.find((v) => v.id === value)?.name || 'Select')}
        onPress={() => {
          Keyboard.dismiss();
          setOpen(true);
        }}
        style={[
          layout.between,
          {
            minHeight: sizes.control,
            borderRadius: radii.field,
            borderWidth: 1,
            borderColor: error ? p.danger : p.border,
            paddingHorizontal: 13,
            backgroundColor: p.surface,
          },
        ]}
      >
        <T>{options.find((v) => v.id === value)?.name || 'Select…'}</T>
        <Icon name="down" size={16} />
      </Tap>
      <Validation error={error} />
      {open && (
        <Sheet title={label} close={() => setOpen(false)}>
          {options.map((o) => (
            <Tap
              key={o.id}
              selected={value === o.id}
              onPress={() => {
                if (value !== o.id) feedback('selection');
                onChange(o.id);
                setOpen(false);
              }}
              style={[
                layout.between,
                {
                  minHeight: 46,
                  paddingHorizontal: 12,
                  backgroundColor: value === o.id ? p.tint : p.surface,
                  borderRadius: 10,
                },
              ]}
            >
              <T>{o.name}</T>
              {value === o.id && <Icon name="check" color={p.teal} />}
            </Tap>
          ))}
        </Sheet>
      )}
    </View>
  );
}
export const optionsOf = (values: readonly string[]) => values.map((name) => ({ id: name, name }));
export function DateField({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
}) {
  const p = usePalette();
  const [month, setMonth] = useState<Date | null>(null);
  const first = month ? new Date(month.getFullYear(), month.getMonth(), 1) : new Date();
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return (
    <View style={{ gap: 6 }}>
      <T variant="label">{label}</T>
      <Tap
        label={label}
        onPress={() => {
          Keyboard.dismiss();
          setMonth(validDate(value) ? new Date(value + 'T12:00:00') : new Date());
        }}
        style={[
          layout.between,
          {
            borderWidth: 1,
            borderColor: error ? p.danger : p.border,
            borderRadius: radii.field,
            backgroundColor: p.surface,
            minHeight: sizes.control,
            paddingHorizontal: 13,
          },
        ]}
      >
        <T muted={!value}>{value ? dateLabel(value) : 'Choose a date'}</T>
        <Icon name="calendar" size={17} />
      </Tap>
      <Validation error={error} />
      {month && (
        <Sheet title={label} close={() => setMonth(null)}>
          <View style={layout.between}>
            <IconButton
              icon="back"
              label="Previous month"
              onPress={() => setMonth(new Date(first.getFullYear(), first.getMonth() - 1, 1))}
            />
            <T variant="heading">
              {first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </T>
            <IconButton
              icon="right"
              label="Next month"
              onPress={() => setMonth(new Date(first.getFullYear(), first.getMonth() + 1, 1))}
            />
          </View>
          <Animated.View
            entering={appear}
            key={first.getTime()}
            style={{ flexDirection: 'row', flexWrap: 'wrap' }}
          >
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <T
                key={'day' + i}
                muted
                variant="small"
                style={{ width: '14.28%', textAlign: 'center' }}
              >
                {d}
              </T>
            ))}
            {Array.from({ length: first.getDay() + count }, (_, i) => {
              const day = i - first.getDay() + 1;
              if (day < 1) return <View key={i} style={{ width: '14.28%' }} />;
              const date = iso(new Date(first.getFullYear(), first.getMonth(), day));
              return (
                <Tap
                  key={i}
                  label={dateLabel(date)}
                  selected={date === value}
                  onPress={() => {
                    feedback('selection');
                    onChange(date);
                    setMonth(null);
                  }}
                  style={{
                    width: '14.28%',
                    minHeight: 44,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 10,
                    backgroundColor: date === value ? p.primary : 'transparent',
                    borderWidth: date === iso() ? 1 : 0,
                    borderColor: p.teal,
                  }}
                >
                  <T color={date === value ? p.onPrimary : p.ink}>{day}</T>
                </Tap>
              );
            })}
          </Animated.View>
          <Button
            label="Today"
            onPress={() => {
              feedback('selection');
              onChange(iso());
              setMonth(null);
            }}
          />
          <Button
            secondary
            label="Clear date"
            onPress={() => {
              onChange('');
              setMonth(null);
            }}
          />
        </Sheet>
      )}
    </View>
  );
}
export function Confirm({
  title,
  body,
  onConfirm,
  close,
}: {
  title: string;
  body: string;
  onConfirm: () => void;
  close: () => void;
}) {
  return (
    <Sheet title={title} close={close}>
      <T muted>{body}</T>
      <Button
        danger
        label="Delete"
        icon="trash"
        onPress={() => {
          feedback('confirm');
          onConfirm();
        }}
      />
      <Button secondary label="Cancel" onPress={close} />
    </Sheet>
  );
}
