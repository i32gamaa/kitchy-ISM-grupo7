import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  ScrollView,
  Platform,
  Keyboard,
  Animated,
  useWindowDimensions,
} from 'react-native';
import { useAppDispatch, useAppSelector } from '../store';
import { setCurrentTab } from '../store/hardwareSlice';
import { setActiveRecipe, openRecipeDetail } from '../store/recipesSlice';
import { markHouseAsRead, setDraftMessage } from '../store/houseSocialSlice';
import { HouseMember, HouseMessage } from '../types';
import { SocialCollaborationService } from '../services/socialCollaborationService';
import { HapticFeedback } from '../services/haptics';
import { useKeyboard } from '../hooks/useKeyboard';
import { ChatHeader } from './social/ChatHeader';
import { MemberPill } from './social/MemberPill';
import { ChatMessageItem } from './social/ChatMessageItem';
import { ReplyBar } from './social/ReplyBar';
import { ChatInputBar } from './social/ChatInputBar';
import { MediaMenu } from './social/MediaMenu';
import { MediaViewerModal, ViewerMedia } from './social/MediaViewerModal';
import { InviteModal } from './social/InviteModal';
import { MemberProfileModal } from './social/MemberProfileModal';
import { useChatMedia } from './social/useChatMedia';

/** Chat colaborativo del hogar. La parte visual vive en ./social/*. */
export const HouseSocialScreen: React.FC = () => {
  const dispatch = useAppDispatch();
  const auth = useAppSelector(state => state.auth);
  const socialState = useAppSelector(state => state.houseSocial);

  const [inputText, setInputText] = useState(socialState.draftMessage || '');
  const [selectedMediaViewer, setSelectedMediaViewer] =
    useState<ViewerMedia | null>(null);
  const [isInviteModalVisible, setIsInviteModalVisible] = useState(false);
  const [isMediaMenuOpen, setIsMediaMenuOpen] = useState(false);
  const [replyingTo, setReplyingTo] = useState<HouseMessage | null>(null);
  const [selectedMemberProfile, setSelectedMemberProfile] =
    useState<HouseMember | null>(null);

  const flatListRef = useRef<FlatList<HouseMessage>>(null);
  const activeHouse = auth.activeHouse;

  // El array del slice puede contener mensajes de varios hogares: solo se muestran los del hogar activo
  const visibleMessages = React.useMemo(
    () => socialState.messages.filter(m => m.houseId === activeHouse.id),
    [socialState.messages, activeHouse.id],
  );
  const keyboardHeight = useRef(new Animated.Value(0)).current;

  // Teclado y espacio libre: en una tablet en horizontal el teclado ocupa más de la mitad de la pantalla y la tira
  // de miembros + la barra de respuesta + el campo dejaban la lista de mensajes sin altura. Con poco espacio libre
  // la tira de miembros se oculta mientras se escribe.
  const { height: keyboardOpenHeight } = useKeyboard();
  const { height: windowHeight } = useWindowDimensions();
  const isKeyboardOpen = keyboardOpenHeight > 0;
  const hideMembersStrip =
    isKeyboardOpen && windowHeight - keyboardOpenHeight < 640;

  // Pegado al final: mientras el usuario no se desplace hacia arriba, los mensajes nuevos (y el teclado al
  // abrirse o escribir) llevan la lista al último mensaje.
  const stickToBottom = useRef(true);
  const scrollToLatest = (animated = true) => {
    requestAnimationFrame(() => flatListRef.current?.scrollToEnd({ animated }));
  };

  // Marcar mensajes del hogar activo como leídos
  useEffect(() => {
    if (activeHouse?.id) {
      dispatch(markHouseAsRead(activeHouse.id));
    }
  }, [activeHouse?.id, socialState.messages.length, dispatch]);

  // Hidratar borrador de receta compartida o mensaje preparado
  useEffect(() => {
    if (socialState.draftMessage) {
      setInputText(socialState.draftMessage);
      dispatch(setDraftMessage(''));
    }
  }, [socialState.draftMessage, dispatch]);

  // Manejo de teclado estilo Telegram / WhatsApp: Desplaza el chat y la barra de input
  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, e => {
      const h = e.endCoordinates.height;
      Animated.timing(keyboardHeight, {
        toValue: h,
        duration: Platform.OS === 'ios' ? e.duration || 250 : 120,
        useNativeDriver: false,
      }).start();

      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 80);
    });

    const hideSub = Keyboard.addListener(hideEvent, e => {
      Animated.timing(keyboardHeight, {
        toValue: 0,
        duration: Platform.OS === 'ios' ? e?.duration || 250 : 120,
        useNativeDriver: false,
      }).start();
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [keyboardHeight]);

  // Inicializar conexión SignalR en tiempo real al montar
  useEffect(() => {
    if (activeHouse?.id) {
      SocialCollaborationService.initConnection(activeHouse.id);
      SocialCollaborationService.fetchMembers(activeHouse.id);
      SocialCollaborationService.fetchMessages(activeHouse.id);
    }

    return () => {
      // Defer clean disconnect
    };
  }, [activeHouse?.id]);

  // Scroll automático hacia el mensaje más reciente
  useEffect(() => {
    if ((globalThis as any).process?.env?.NODE_ENV === 'test') {
      return;
    }
    let isMounted = true;
    let timer: any = null;
    if (socialState.messages.length > 0) {
      timer = setTimeout(() => {
        if (isMounted && flatListRef.current) {
          try {
            flatListRef.current?.scrollToEnd({ animated: false });
          } catch {
            // ignore
          }
        }
      }, 50);
    }
    return () => {
      isMounted = false;
      if (timer) clearTimeout(timer);
    };
  }, [socialState.messages.length]);

  const inputRef = useRef<any>(null);

  // Mientras se escribe, la conversación permanece pegada al final (se ve lo último enviado encima del teclado)
  useEffect(() => {
    if (isKeyboardOpen) {
      stickToBottom.current = true;
      scrollToLatest();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputText, isKeyboardOpen, replyingTo?.id, hideMembersStrip]);

  const handleStartReply = React.useCallback((msg: HouseMessage) => {
    HapticFeedback.impactAsync();
    setReplyingTo(msg);
    // Como en WhatsApp: tras elegir el mensaje, el cursor pasa al campo para escribir la respuesta
    setTimeout(() => inputRef.current?.focus(), 50);
  }, []);

  // Callbacks estables para que las burbujas memoizadas no se redibujen en cada tecla
  const handleOpenRecipe = React.useCallback(
    (recipe: any) => {
      HapticFeedback.impactAsync();
      dispatch(setActiveRecipe(recipe));
      dispatch(openRecipeDetail(recipe));
      dispatch(setCurrentTab('cook'));
    },
    [dispatch],
  );
  const renderChatItem = React.useCallback(
    ({ item }: { item: HouseMessage }) => (
      <ChatMessageItem
        item={item}
        userId={auth.userId}
        members={socialState.members}
        onReply={handleStartReply}
        onOpenMedia={setSelectedMediaViewer}
        onSelectMember={setSelectedMemberProfile}
        onOpenRecipe={handleOpenRecipe}
      />
    ),
    [auth.userId, socialState.members, handleStartReply, handleOpenRecipe],
  );

  const handleSendTextMessage = async () => {
    const text = inputText.trim();
    if (!text) return;

    const replyData = replyingTo
      ? {
          id: replyingTo.id,
          senderName: replyingTo.senderName,
          content:
            replyingTo.content ||
            (replyingTo.messageType === 'IMAGE' ? 'Foto' : 'Acción'),
        }
      : undefined;

    setInputText('');
    setReplyingTo(null);
    stickToBottom.current = true;
    scrollToLatest();

    await SocialCollaborationService.sendTextMessage(
      activeHouse.id,
      text,
      auth.userId,
      auth.fullName,
      undefined,
      replyData,
    );
  };

  const { pickFromGallery, captureWithCamera } = useChatMedia({
    houseId: activeHouse.id,
    userId: auth.userId,
    fullName: auth.fullName,
    caption: inputText,
    clearInput: () => setInputText(''),
    closeMenu: () => setIsMediaMenuOpen(false),
  });

  return (
    <View style={styles.container}>
      <ChatHeader
        houseName={activeHouse?.name}
        onlineCount={socialState.members.filter(m => m.isOnline).length}
        onBack={() => dispatch(setCurrentTab('houses'))}
        onInvite={() => setIsInviteModalVisible(true)}
      />

      {!hideMembersStrip && (
        <View style={styles.membersStrip}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.membersScrollContent}
          >
            {socialState.members.map(member => (
              <MemberPill
                key={member.userId}
                member={member}
                onPress={setSelectedMemberProfile}
              />
            ))}
          </ScrollView>
        </View>
      )}

      <Animated.View
        style={[styles.chatArea, { marginBottom: keyboardHeight }]}
      >
        <FlatList
          ref={flatListRef}
          onContentSizeChange={() => {
            if (stickToBottom.current) scrollToLatest(false);
          }}
          onScroll={e => {
            const { contentOffset, contentSize, layoutMeasurement } =
              e.nativeEvent;
            const distanceFromBottom =
              contentSize.height - (contentOffset.y + layoutMeasurement.height);
            stickToBottom.current = distanceFromBottom < 120;
          }}
          scrollEventThrottle={64}
          data={visibleMessages}
          keyExtractor={item => item.id}
          renderItem={renderChatItem}
          initialNumToRender={12}
          maxToRenderPerBatch={8}
          windowSize={9}
          removeClippedSubviews={Platform.OS === 'android'}
          contentContainerStyle={styles.chatListContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        />

        {replyingTo && (
          <ReplyBar message={replyingTo} onCancel={() => setReplyingTo(null)} />
        )}

        <ChatInputBar
          inputRef={inputRef}
          value={inputText}
          onChange={setInputText}
          onSend={handleSendTextMessage}
          onToggleMenu={() => setIsMediaMenuOpen(!isMediaMenuOpen)}
        />
      </Animated.View>

      {isMediaMenuOpen && (
        <MediaMenu
          onCamera={captureWithCamera}
          onGallery={pickFromGallery}
          keyboardHeight={keyboardOpenHeight}
        />
      )}

      {selectedMediaViewer && (
        <MediaViewerModal
          media={selectedMediaViewer}
          onClose={() => setSelectedMediaViewer(null)}
        />
      )}

      <InviteModal
        visible={isInviteModalVisible}
        code={activeHouse?.inviteCode || '------'}
        onClose={() => setIsInviteModalVisible(false)}
      />

      <MemberProfileModal
        member={selectedMemberProfile}
        onClose={() => setSelectedMemberProfile(null)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  membersStrip: {
    backgroundColor: '#161618',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  membersScrollContent: {
    paddingHorizontal: 16,
    gap: 16,
  },
  chatArea: {
    flex: 1,
  },
  chatListContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
});
