import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  ScrollView,
  Platform,
  Keyboard,
  Animated,
} from 'react-native';
import { useAppDispatch, useAppSelector } from '../store';
import { setCurrentTab } from '../store/hardwareSlice';
import { setActiveRecipe, openRecipeDetail } from '../store/recipesSlice';
import { markHouseAsRead, setDraftMessage } from '../store/houseSocialSlice';
import { HouseMember, HouseMessage } from '../types';
import { SocialCollaborationService } from '../services/socialCollaborationService';
import { HapticFeedback } from '../services/haptics';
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

  const handleStartReply = (msg: HouseMessage) => {
    HapticFeedback.impactAsync();
    setReplyingTo(msg);
    // Como en WhatsApp: tras elegir el mensaje, el cursor pasa al campo para escribir la respuesta
    setTimeout(() => inputRef.current?.focus(), 50);
  };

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

      <Animated.View
        style={[styles.chatArea, { marginBottom: keyboardHeight }]}
      >
        <FlatList
          ref={flatListRef}
          data={visibleMessages}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <ChatMessageItem
              item={item}
              userId={auth.userId}
              members={socialState.members}
              onReply={handleStartReply}
              onOpenMedia={setSelectedMediaViewer}
              onSelectMember={setSelectedMemberProfile}
              onOpenRecipe={recipe => {
                HapticFeedback.impactAsync();
                dispatch(setActiveRecipe(recipe));
                dispatch(openRecipeDetail(recipe));
                dispatch(setCurrentTab('cook'));
              }}
            />
          )}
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
        <MediaMenu onCamera={captureWithCamera} onGallery={pickFromGallery} />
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
