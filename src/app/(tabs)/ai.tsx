import { memo, useState, useRef, useCallback, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useFocusEffect } from 'expo-router';
import { ArrowUp, ChartLine, MessageCircle, SlidersHorizontal, Zap } from 'lucide-react-native';
import { getDomains } from '@/services/domains';
import {
  sendChatMessage,
  getRemainingMessages,
  applyAction,
  ChatMode,
  AiChatResponse,
  AiActionResponse,
} from '@/services/ai';
import { DomainResponse } from '@/types/domain';
import { DOMAIN_TYPES } from '@/constants/domains';
import { AppText, GlassButton, GlassChip, GlassPanel, Screen, StateView, pinnedKeyboardBehavior, useKeyboardVisible } from '@/components/glass';
import { DomainIcon } from '@/components/icons';
import { PressScale, Rise } from '@/components/motion';
import { colors, fonts, icon, layout, radii, space, touch, type } from '@/theme/tokens';
import { friendlyError } from '@/services/errors';

// ─── Types ───────────────────────────────────────────────────────────────────

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  actions?: AiActionResponse[];
  timestamp: Date;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getDomainLabel(domain: DomainResponse): string {
  return domain.customName || DOMAIN_TYPES.find((d) => d.type === domain.domainType)?.label || domain.domainType;
}

// ─── Main Screen ─────────────────────────────────────────────────────────────

export default function AiScreen() {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const params = useLocalSearchParams<{ domainId?: string; chatMode?: string }>();

  // ─── State ─────────────────────────────────────────────────────────────────
  const [domains, setDomains] = useState<DomainResponse[]>([]);
  const [selectedDomainId, setSelectedDomainId] = useState<string | null>(params.domainId ?? null);
  const [chatMode, setChatMode] = useState<ChatMode | null>(
    (params.chatMode as ChatMode) ?? null
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [remaining, setRemaining] = useState<number>(3);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const keyboardVisible = useKeyboardVisible(); // UI only: composer spacing
  const setupRef = useRef<ComponentRef<typeof ScrollView>>(null); // UI only: picker scroll

  // ─── Load Data ─────────────────────────────────────────────────────────────

  // Reload domains + remaining count every time the tab gains focus,
  // so newly created domains appear immediately.
  useFocusEffect(
    useCallback(() => {
      loadInitial();
    }, [])
  );

  const loadInitial = async () => {
    try {
      const [domainsData, remainingData] = await Promise.all([
        getDomains(),
        getRemainingMessages(),
      ]);
      setDomains(domainsData.filter((d) => d.status === 'ACTIVE'));
      setRemaining(remainingData);
    } catch (err) {
      console.error('[AI] Failed to load:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const [domainsData, remainingData] = await Promise.all([
        getDomains(),
        getRemainingMessages(),
      ]);
      setDomains(domainsData.filter((d) => d.status === 'ACTIVE'));
      setRemaining(remainingData);
    } catch (err) {
      console.error('[AI] Refresh failed:', err);
    } finally {
      setRefreshing(false);
    }
  }, []);

  // ─── Send Message ──────────────────────────────────────────────────────────

  const handleSend = useCallback(async () => {
    if (!inputText.trim() || !selectedDomainId || !chatMode || isSending) return;
    if (remaining <= 0) {
      Alert.alert('No questions left today', 'Your questions reset tomorrow.');
      return;
    }

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: inputText.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsSending(true);

    try {
      const response = await sendChatMessage({
        message: userMsg.content,
        conversationId,
        domainId: selectedDomainId,
        chatMode,
      });

      setConversationId(response.conversationId);
      setRemaining((prev) => Math.max(0, prev - 1));

      const aiMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: response.reply,
        actions: response.proposedActions,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: any) {
      const errorMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: friendlyError('ai:chat', err, 'Something went wrong. Try again.'),
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsSending(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  }, [inputText, selectedDomainId, chatMode, isSending, conversationId, remaining]);

  // ─── Apply Action ──────────────────────────────────────────────────────────

  const handleApplyAction = async (action: AiActionResponse) => {
    try {
      await applyAction(action.type, action.payload);
      Alert.alert('Done', `${action.description}`);
      // Mark action as applied by removing it from the message
      setMessages((prev) =>
        prev.map((msg) => ({
          ...msg,
          actions: msg.actions?.filter((a) => a !== action),
        })),
      );
    } catch (err: any) {
      Alert.alert('Could not apply', friendlyError('ai:apply', err, 'Try again in a moment.'));
    }
  };

  const dismissAction = (action: AiActionResponse) => {
    setMessages((prev) =>
      prev.map((m) => ({
        ...m,
        actions: m.actions?.filter((a) => a !== action),
      })),
    );
  };

  // ─── Reset chat when domain/mode changes ───────────────────────────────────

  const selectDomain = (domainId: string) => {
    setSelectedDomainId(domainId);
    setChatMode(null);
    setMessages([]);
    setConversationId(null);
  };

  const selectMode = (mode: ChatMode) => {
    setChatMode(mode);
    setMessages([]);
    setConversationId(null);
  };

  // UI only: once an area is picked the mode choices render below it; scroll so they are visible.
  const scrollModesIntoView = () => {
    if (selectedDomainId && !chatMode) setupRef.current?.scrollToEnd({ animated: true });
  };

  // ─── Derived ───────────────────────────────────────────────────────────────

  const selectedDomain = domains.find((d) => d.id === selectedDomainId);
  const chatReady = selectedDomainId && chatMode;

  // ─── Loading ───────────────────────────────────────────────────────────────

  if (isLoading) {
    return <StateView loading />;
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  // The floating tab bar sits under the keyboard while typing, so only reserve its space when it is visible.
  const barSpace = keyboardVisible ? 0 : layout.tabBarHeight + Math.max(insets.bottom, space.md);
  const canSend = !!inputText.trim() && !isSending && remaining > 0;
  const domainLabel = selectedDomain ? getDomainLabel(selectedDomain) : '';

  return (
    <Screen>
      <View style={[styles.fill, { paddingTop: insets.top + space.lg }]}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <AppText variant="display">Ask</AppText>
            <AppText tone="secondary" numberOfLines={1}>
              {selectedDomain ? `About ${domainLabel}` : 'Pick an area to start.'}
            </AppText>
          </View>
          <View style={styles.remaining}>
            <MessageCircle size={14} color={remaining > 0 ? colors.textSecondary : colors.danger} strokeWidth={icon.stroke} />
            <AppText variant="captionMedium" tone={remaining > 0 ? 'secondary' : 'danger'}>
              {`${remaining} left`}
            </AppText>
          </View>
        </View>

        {/* Area + mode picker */}
        {!chatReady && (
          <ScrollView
            ref={setupRef}
            style={styles.fill}
            contentContainerStyle={[styles.setup, { paddingBottom: layout.tabBarClearance + insets.bottom }]}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={scrollModesIntoView}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} colors={[colors.accent]} />
            }
          >
            <Rise>
              <AppText variant="heading" style={styles.stepLabel}>
                Which area?
              </AppText>
              {domains.length === 0 ? (
                <AppText tone="secondary">Add an area first, then ask about it here.</AppText>
              ) : (
                <View style={styles.chips}>
                  {domains.map((domain) => {
                    const isSelected = domain.id === selectedDomainId;
                    return (
                      <GlassChip
                        key={domain.id}
                        label={getDomainLabel(domain)}
                        selected={isSelected}
                        showCheck={false}
                        onPress={() => selectDomain(domain.id)}
                        leading={
                          <DomainIcon
                            type={domain.domainType}
                            size={icon.small}
                            color={isSelected ? colors.accent : colors.textSecondary}
                          />
                        }
                      />
                    );
                  })}
                </View>
              )}

              {selectedDomainId && (
                <>
                  <AppText variant="heading" style={styles.stepLabel}>
                    What do you want to do?
                  </AppText>
                  <View style={styles.modes}>
                    <ModeCard
                      title="Change the plan"
                      body="Schedule, tasks, milestones"
                      Icon={SlidersHorizontal}
                      selected={chatMode === 'ADJUST_PLAN'}
                      onPress={() => selectMode('ADJUST_PLAN')}
                    />
                    <ModeCard
                      title="Ask about my data"
                      body="Trends, records, patterns"
                      Icon={ChartLine}
                      selected={chatMode === 'DATA_QUERY'}
                      onPress={() => selectMode('DATA_QUERY')}
                    />
                  </View>
                </>
              )}
            </Rise>
          </ScrollView>
        )}

        {/* Chat */}
        {chatReady && (
          <KeyboardAvoidingView style={styles.fill} behavior={pinnedKeyboardBehavior} keyboardVerticalOffset={0}>
            <View style={styles.chatBar}>
              <View style={styles.modeTag}>
                {chatMode === 'ADJUST_PLAN' ? (
                  <SlidersHorizontal size={14} color={colors.accent} strokeWidth={icon.stroke} />
                ) : (
                  <ChartLine size={14} color={colors.accent} strokeWidth={icon.stroke} />
                )}
                <AppText variant="captionMedium" tone="secondary">
                  {chatMode === 'ADJUST_PLAN' ? 'Changing the plan' : 'Asking about data'}
                </AppText>
              </View>
              <GlassButton
                label="Change"
                variant="text"
                compact
                onPress={() => {
                  setChatMode(null);
                  setMessages([]);
                  setConversationId(null);
                }}
              />
            </View>

            <ScrollView
              ref={scrollRef}
              style={styles.fill}
              contentContainerStyle={styles.messages}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
            >
              {messages.length === 0 && (
                <View style={styles.emptyChat}>
                  <AppText tone="secondary" center>
                    {chatMode === 'ADJUST_PLAN'
                      ? `Ask to change your ${domainLabel} plan or schedule, or to set a new goal.`
                      : `Ask anything about your ${domainLabel} progress and trends.`}
                  </AppText>
                  <AppText variant="caption" tone="muted" center>
                    {`Questions stay about your ${domainLabel} data.`}
                  </AppText>
                </View>
              )}

              {messages.map((msg) => (
                <MessageItem key={msg.id} msg={msg} onApply={handleApplyAction} onDismiss={dismissAction} />
              ))}

              {isSending && (
                <View style={[styles.bubble, styles.aiBubble, styles.typing]}>
                  <ActivityIndicator size="small" color={colors.textSecondary} />
                </View>
              )}
            </ScrollView>

            {/* Composer, sitting just above the floating tab bar */}
            <View style={[styles.composerWrap, { paddingBottom: barSpace + space.sm }]}>
              <View style={styles.composer}>
                <TextInput
                  style={styles.input}
                  placeholder={remaining > 0 ? 'Ask a question' : 'No questions left today'}
                  placeholderTextColor={colors.textMuted}
                  selectionColor={colors.accent}
                  value={inputText}
                  onChangeText={setInputText}
                  multiline
                  maxLength={500}
                  editable={remaining > 0}
                  onSubmitEditing={handleSend}
                  blurOnSubmit={false}
                  accessibilityLabel="Message"
                />
                <PressScale
                  onPress={handleSend}
                  disabled={!canSend}
                  accessibilityRole="button"
                  accessibilityLabel="Send"
                  style={[styles.send, !canSend && styles.sendDisabled]}
                >
                  <ArrowUp size={icon.small} color={colors.primaryButtonText} strokeWidth={2} />
                </PressScale>
              </View>
            </View>
          </KeyboardAvoidingView>
        )}
      </View>
    </Screen>
  );
}

// ─── Mode card ───────────────────────────────────────────────────────────────

function ModeCard({
  title,
  body,
  Icon,
  selected,
  onPress,
}: {
  title: string;
  body: string;
  Icon: typeof ChartLine;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <PressScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={title}
      style={styles.modeFlex}
    >
      <GlassPanel radius={radii.tile} style={[styles.mode, selected && styles.modeSelected]}>
        <Icon size={icon.row} color={selected ? colors.accent : colors.textSecondary} strokeWidth={icon.stroke} />
        <View style={styles.modeText}>
          <AppText variant="rowMedium">{title}</AppText>
          <AppText variant="caption" tone="secondary">
            {body}
          </AppText>
        </View>
      </GlassPanel>
    </PressScale>
  );
}

// ─── Message + proposed actions ──────────────────────────────────────────────

const MessageItem = memo(function MessageItem({
  msg,
  onApply,
  onDismiss,
}: {
  msg: ChatMessage;
  onApply: (action: AiActionResponse) => void;
  onDismiss: (action: AiActionResponse) => void;
}) {
  const isUser = msg.role === 'user';
  return (
    <View>
      <View style={[styles.bubble, isUser ? styles.userBubble : styles.aiBubble]}>
        <AppText tone={isUser ? 'onAccent' : 'primary'}>{msg.content}</AppText>
      </View>

      {msg.actions && msg.actions.length > 0 && (
        <View style={styles.actions}>
          {msg.actions.map((action, idx) => (
            <GlassPanel key={idx} strong style={styles.action}>
              <View style={styles.actionHead}>
                <Zap size={14} color={colors.accent} strokeWidth={icon.stroke} />
                <AppText variant="captionMedium" tone="secondary">
                  {action.type.replace('_', ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}
                </AppText>
              </View>
              <AppText>{action.description}</AppText>
              <View style={styles.actionButtons}>
                <GlassButton label="Apply" compact onPress={() => onApply(action)} />
                <GlassButton label="Dismiss" variant="text" compact onPress={() => onDismiss(action)} />
              </View>
            </GlassPanel>
          ))}
        </View>
      )}
    </View>
  );
});

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
    paddingHorizontal: space.gutter,
    paddingBottom: space.lg,
  },
  headerText: {
    flex: 1,
    gap: space.xs,
  },
  remaining: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    minHeight: 32,
    borderRadius: radii.round,
    backgroundColor: colors.glassFill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassBorder,
  },
  setup: {
    paddingHorizontal: space.gutter,
  },
  stepLabel: {
    marginTop: space.lg,
    marginBottom: space.md,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
  },
  modes: {
    gap: space.md,
  },
  modeFlex: {
    alignSelf: 'stretch',
  },
  mode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
  },
  modeText: {
    flex: 1,
    gap: 2,
  },
  modeSelected: {
    backgroundColor: colors.glassSelected,
    borderColor: colors.glassTopEdge,
  },
  chatBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.gutter,
    paddingBottom: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
  },
  modeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  messages: {
    paddingHorizontal: space.gutter,
    paddingVertical: space.lg,
    gap: space.md,
  },
  emptyChat: {
    marginTop: space.huge,
    gap: space.sm,
    paddingHorizontal: space.lg,
  },
  bubble: {
    maxWidth: '86%',
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radii.tile,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: colors.primaryButtonBg,
    borderBottomRightRadius: space.sm,
  },
  aiBubble: {
    alignSelf: 'flex-start',
    backgroundColor: colors.glassFillStrong,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassBorder,
    borderBottomLeftRadius: space.sm,
  },
  typing: {
    paddingHorizontal: space.xl,
  },
  actions: {
    marginTop: space.sm,
    gap: space.sm,
  },
  action: {
    gap: space.sm,
  },
  actionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.xs,
  },
  composerWrap: {
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    paddingLeft: space.lg,
    paddingRight: space.xs + 2,
    paddingVertical: space.xs + 2,
    borderRadius: radii.button,
    backgroundColor: colors.glassFillStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderTopColor: colors.glassTopEdge,
  },
  input: {
    flex: 1,
    ...type.body,
    fontFamily: fonts.regular,
    color: colors.text,
    maxHeight: 120,
    paddingTop: space.sm + 2,
    paddingBottom: space.sm + 2,
  },
  send: {
    width: touch.min - 4,
    height: touch.min - 4,
    borderRadius: radii.round,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryButtonBg,
  },
  sendDisabled: {
    opacity: 0.35,
  },
});
