import { BlurView } from '@/components/ui/SurfaceBlur';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Library, Welcome, resetDate } from '@/components/assistant/Library';
import { Transcript } from '@/components/assistant/Transcript';
import { Icon, Mark } from '@/components/ui/Icon';
import { Button, T, Tap, layout } from '@/components/ui/primitives';
import { dock, dockBottom, type as typography } from '@/constants/theme';
import { useSolidSurface } from '@/hooks/use-solid-surface';
import { useDarkMode, usePalette } from '@/hooks/use-theme';
import { useAuth } from '@/services/auth';
import { useWorkspace } from '@/services/workspace';
import { assistantEnabled } from '@/services/ai';
import { useAssistant, type AssistantState } from '@/services/use-assistant';

const titles = {
  report: 'Workspace report',
  chat: 'Frelio Assistant',
  history: 'Conversations',
  options: 'Chat settings',
  rename: 'Rename',
  delete: 'Delete',
  plans: 'Usage and plans',
};
const target = { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' } as const;

function Toolbar({ chat }: { chat: AssistantState }) {
  const p = usePalette();
  const home = chat.panel === 'chat';
  const { show } = chat;
  useFocusEffect(
    useCallback(() => {
      if (home) return;
      const listener = BackHandler.addEventListener('hardwareBackPress', () => {
        show('chat');
        return true;
      });
      return () => listener.remove();
    }, [home, show]),
  );
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 6,
        minHeight: 62,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderColor: p.border,
      }}
    >
      {home ? (
        <View style={target}>
          <View style={{ backgroundColor: p.brand, borderRadius: 11, padding: 5 }}>
            <Mark size={22} />
          </View>
        </View>
      ) : (
        <Tap label="Back to chat" onPress={() => show('chat')} style={target}>
          <Icon name="back" />
        </Tap>
      )}
      <View style={layout.flex}>
        <T variant="heading" accessibilityRole="header" numberOfLines={1}>
          {home && chat.data?.title ? chat.data.title : titles[chat.panel]}
        </T>
        <T variant="small" color={p.teal}>
          Local · Mock mode
        </T>
      </View>
      {home && chat.data && (
        <>
          <Tap label="Conversation history" style={target} onPress={() => chat.show('history')}>
            <Icon name="time" />
          </Tap>
          <Tap label="New conversation" style={target} disabled={!!chat.busy} onPress={() => chat.open()}>
            <Icon name="plus" color={p.teal} size={23} />
          </Tap>
          <Tap label="Chat settings" style={target} onPress={() => chat.show('options')}>
            <Icon name="dots" />
          </Tap>
        </>
      )}
    </View>
  );
}

function Composer({ chat }: { chat: AssistantState }) {
  const p = usePalette();
  const solid = useSolidSurface();
  const dark = useDarkMode();
  const { height } = useWindowDimensions();
  const [focused, setFocused] = useState(false);
  const usage = chat.data!.usage;
  const locked = !!chat.busy || !!chat.pending;
  const sendable = !locked && !!chat.draft.trim();
  return (
    <View
      style={{
        paddingHorizontal: 14,
        paddingTop: 8,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderColor: p.border,
        backgroundColor: solid ? p.surface : p.glass,
        overflow: 'hidden',
      }}
    >
      {!solid && Platform.OS === 'ios' && (
        <BlurView
          intensity={24}
          tint={dark ? 'dark' : 'light'}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}
      {chat.allowed ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            gap: 8,
            borderRadius: 25,
            padding: 5,
            backgroundColor: p.surface,
            borderWidth: 1,
            borderColor: focused ? p.teal : p.border,
          }}
        >
          <TextInput
            accessibilityLabel="Ask Frelio"
            placeholder="Ask about your workspace…"
            placeholderTextColor={p.muted}
            selectionColor={p.teal}
            multiline
            maxLength={2000}
            value={chat.draft}
            onChangeText={chat.setDraft}
            editable={!locked}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            style={[
              typography.body,
              {
                color: p.ink,
                flex: 1,
                paddingHorizontal: 11,
                paddingVertical: 11,
                minHeight: 44,
                maxHeight: Math.min(134, height * 0.2),
              },
            ]}
          />
          <Tap
            label="Send question"
            style={[target, { borderRadius: 22, backgroundColor: sendable ? p.primary : p.inset }]}
            disabled={!sendable}
            onPress={() => chat.send()}
          >
            <Icon name="send" color={sendable ? p.onPrimary : p.muted} />
          </Tap>
        </View>
      ) : (
        <Button
          label={usage.enabled ? 'Monthly limit reached · Compare plans' : 'Assistant access disabled'}
          secondary
          onPress={() => chat.show('plans')}
        />
      )}
      <Tap
        label="Usage and plans"
        onPress={() => chat.show('plans')}
        style={[layout.row, { justifyContent: 'center', minHeight: 44, gap: 5 }]}
      >
        <T muted variant="small">
          {chat.remaining} of {usage.limit} left · Resets {resetDate(usage.resetAt)}
        </T>
        <Icon name="right" color={p.muted} size={15} />
      </Tap>
    </View>
  );
}

function Conversation({ user, workspace, name }: { user: string; workspace: string; name: string }) {
  const chat = useAssistant(user, workspace);
  const p = usePalette();
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setHidden(state !== 'active'));
    return () => sub.remove();
  }, []);
  const { notice, setNotice } = chat;
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 2400);
    return () => clearTimeout(timer);
  }, [notice, setNotice]);
  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={{ flex: 1, width: '100%', maxWidth: 740, alignSelf: 'center' }}
    >
      <Toolbar chat={chat} />
      {chat.busy === 'loading' ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <ActivityIndicator color={p.teal} />
          <T muted accessibilityLiveRegion="polite">
            Loading conversations…
          </T>
        </View>
      ) : !chat.data ? (
        <View style={layout.flex} />
      ) : chat.panel !== 'chat' ? (
        <Library key={chat.panel} chat={chat} />
      ) : chat.id || chat.pending ? (
        <Transcript key={chat.id ?? 'new'} chat={chat} />
      ) : (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingHorizontal: 19, paddingVertical: 16 }}
        >
          <Welcome chat={chat} name={name} />
        </ScrollView>
      )}
      {chat.failure && (
        <View style={{ backgroundColor: p.rose, paddingHorizontal: 18, paddingVertical: 9 }}>
          <T accessibilityRole="alert" color={p.danger}>
            {chat.failure.message}
          </T>
          <View style={layout.wrap}>
            <Tap
              onPress={chat.failure.retry}
              label={chat.failure.edit ? 'Edit question' : 'Retry'}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <T variant="heading" color={p.danger}>
                {chat.failure.edit ? 'Edit question' : 'Retry'}
              </T>
            </Tap>
            {chat.data && !chat.failure.edit && (
              <Tap
                onPress={chat.dismiss}
                label="Dismiss error"
                style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 }}
              >
                <T variant="label">Dismiss</T>
              </Tap>
            )}
          </View>
        </View>
      )}
      {!!notice && (
        <T accessibilityLiveRegion="polite" color={p.teal} style={{ textAlign: 'center', padding: 8 }}>
          {notice}
        </T>
      )}
      {chat.panel === 'chat' && chat.data && chat.busy !== 'loading' && <Composer chat={chat} />}
      {hidden && (
        <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: p.bg }]} />
      )}
    </KeyboardAvoidingView>
  );
}

export default function Assistant() {
  const { user } = useAuth();
  const { ready, state, profile, clientsLoading, clientsError } = useWorkspace();
  const workspace = state.clientWorkspaceId;
  const { width } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const [keyboard, setKeyboard] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setKeyboard(Keyboard.isVisible());
      const shown = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
      const hidden = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
      return () => {
        shown.remove();
        hidden.remove();
        Keyboard.dismiss();
      };
    }, []),
  );
  const bottom = keyboard
    ? 0
    : width >= dock.desktop
      ? safe.bottom
      : dockBottom(safe.bottom) + dock.height + 6;
  const p = usePalette();
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: p.bg, paddingBottom: bottom }}
    >
      {assistantEnabled &&
      user &&
      ready &&
      state.mode === 'personal' &&
      workspace &&
      !clientsLoading &&
      !clientsError ? (
        <Conversation key={user.id + workspace} user={user.id} workspace={workspace} name={profile.name} />
      ) : (
        <View style={{ padding: 24, gap: 16 }}>
          <Icon name="sparkle" color={p.teal} size={28} />
          <T variant="title">Frelio Assistant</T>
          <T muted>
            {!assistantEnabled
              ? 'AI is unavailable in this build. You can still track projects, invoices and expenses from the other tabs.'
              : 'Open a synced personal workspace to use the local assistant.'}
          </T>
        </View>
      )}
    </SafeAreaView>
  );
}
