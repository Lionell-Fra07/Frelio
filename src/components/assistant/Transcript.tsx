import * as Clipboard from 'expo-clipboard';
import { useRef, useState } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Icon, Mark } from '@/components/ui/Icon';
import { Button, T, Tap, layout } from '@/components/ui/primitives';
import { appear } from '@/components/ui/motion';
import { usePalette } from '@/hooks/use-theme';
import { useMotionPreference } from '@/hooks/use-motion-preference';
import type { Message } from '@/services/ai';
import type { AssistantState } from '@/services/use-assistant';
import { BusinessResponse, followUps, topics } from './BusinessResponse';
import { stamp } from './Library';

function Question({ text }: { text: string }) {
  const p = usePalette();
  return (
    <View style={{ alignSelf: 'flex-end', maxWidth: '90%', marginTop: 14, marginBottom: 18,
      borderRadius: 21, borderBottomRightRadius: 6, paddingVertical: 12, paddingHorizontal: 17, backgroundColor: p.primary }}>
      <T selectable color={p.onPrimary}>{text}</T>
    </View>
  );
}

function Reply({ message, question, chat, latest }: {
  message: Message; question: string; chat: AssistantState; latest: boolean;
}) {
  const p = usePalette();
  const details = message.snapshot && message.snapshot.topic !== 'general' ? message.snapshot : null;
  // The beta accepts standalone questions only. Both of these are on every plan.
  const suggestions = chat.workspaceBeta
    ? [topics.deadlines.prompt, topics.revenue.prompt].filter(prompt => prompt !== question)
    : followUps(message.snapshot);
  async function copy() {
    try {
      const copied = await Clipboard.setStringAsync(message.content, {
        android: { isSensitive: true }, ios: { localOnly: true, expiresAt: new Date(Date.now() + 120000) },
      });
      chat.setNotice(copied ? 'Reply copied' : 'Could not copy the reply');
    } catch {
      chat.setNotice('Could not copy the reply');
    }
  }
  return (
    <View style={{ gap: 9, marginBottom: 12 }}>
      <View style={[layout.row, { flexWrap: 'wrap', gap: 7 }]}>
        <View style={{ backgroundColor: p.brand, padding: 4, borderRadius: 10 }}><Mark size={21} /></View>
        <T variant="label">Frelio</T>
        <T variant="small" color={p.teal}>{chat.workspaceBeta ? 'Workspace report' : message.provider === 'mock' ? 'Mock reply' : 'Assistant'}</T>
        <T variant="small" muted>{stamp(message.created_at)}</T>
      </View>
      {details ? <BusinessResponse snapshot={details} /> :
        <T selectable accessibilityLiveRegion="polite">{message.content}</T>}
      <View style={[layout.wrap, { gap: 18 }]}>
        <Tap label="Copy response" onPress={copy} style={[layout.row, { minHeight: 44, gap: 6 }]}>
          <Icon name="copy" size={16} color={p.muted} /><T variant="small" muted>Copy</T>
        </Tap>
        {!!question && (
          <Tap label="Regenerate response" hint="Adds a fresh reply using one request"
            disabled={!!chat.busy || !!chat.pending || !chat.allowed}
            onPress={() => chat.send(question, message.snapshot ? message.request_id : undefined)}
            style={[layout.row, { minHeight: 44, gap: 6 }]}>
            <Icon name="refresh" size={16} color={p.muted} /><T variant="small" muted>Regenerate · 1 request</T>
          </Tap>
        )}
      </View>
      {latest && !chat.pending && chat.allowed && suggestions.map(prompt => (
        <Tap key={prompt} label={prompt} onPress={() => chat.send(prompt)}
          style={[layout.row, { minHeight: 44, alignSelf: 'flex-start', paddingHorizontal: 14,
            borderWidth: 1, borderColor: p.border, backgroundColor: p.surface, borderRadius: 18 }]}>
          <T variant="small" color={p.teal}>{prompt}</T>
          <Icon name="out" size={15} color={p.teal} />
        </Tap>
      ))}
    </View>
  );
}

export function Transcript({ chat }: { chat: AssistantState }) {
  const p = usePalette();
  const reduced = useMotionPreference();
  const list = useRef<FlatList<Message>>(null);
  const follow = useRef(true);
  const dragging = useRef(false);
  const [away, setAway] = useState(false);
  const data = chat.data!;
  const scroll = (animated = false) => {
    if (follow.current && chat.busy !== 'older') list.current?.scrollToEnd({ animated: animated && !reduced });
  };
  return (
    <View style={layout.flex}>
      <FlatList ref={list} data={data.messages} keyExtractor={m => m.request_id + m.role}
        keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 8, paddingBottom: 14 }}
        onContentSizeChange={() => scroll(!!chat.pending)} onLayout={() => scroll()}
        maintainVisibleContentPosition={{ minIndexForVisible: 1 }}
        onScrollBeginDrag={() => { dragging.current = true; follow.current = false; }}
        onScrollEndDrag={() => { dragging.current = false; }}
        onScroll={e => {
          const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
          const near = contentSize.height - contentOffset.y - layoutMeasurement.height < 80;
          if (near || dragging.current) follow.current = near;
          if (!follow.current || near) setAway(!near);
        }}
        scrollEventThrottle={64}
        ListHeaderComponent={data.hasOlder ? <Button secondary label="Earlier messages"
          disabled={!!chat.busy} loading={chat.busy === 'older'} onPress={() => {
            follow.current = false; setAway(true); chat.older();
          }} /> : undefined}
        renderItem={({ item, index }) => item.role === 'user' ? <Question text={item.content} /> :
          <Reply message={item} question={data.messages[index - 1]?.content ?? ''}
            chat={chat} latest={index === data.messages.length - 1} />}
        ListFooterComponent={chat.pending ? (
          <Animated.View entering={appear}>
            <Question text={chat.pending.text} />
            {chat.busy === 'thinking' && (
              <View style={[layout.row, { paddingBottom: 15 }]}>
                <ActivityIndicator color={p.teal} />
                <T muted accessibilityLiveRegion="polite">{chat.workspaceBeta ? 'Checking synced records…' : 'Preparing a mock reply…'}</T>
              </View>
            )}
          </Animated.View>
        ) : undefined}
      />
      {away && (
        <Tap label="Jump to latest reply" onPress={() => {
          follow.current = true; setAway(false); scroll(true);
        }} style={[layout.row, { position: 'absolute', bottom: 12, alignSelf: 'center', backgroundColor: p.surface,
          paddingHorizontal: 16, minHeight: 44, borderRadius: 24, borderColor: p.border, borderWidth: 1 }]}>
          <Icon name="latest" color={p.teal} size={17} /><T variant="label" color={p.teal}>Latest</T>
        </Tap>
      )}
    </View>
  );
}
