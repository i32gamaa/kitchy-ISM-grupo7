import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { resolveRecipeImage } from '../../utils/recipeImage';
import { Colors, Typography } from '../../theme';
import { VectorIcon } from '../../components/VectorIcon';
import { useState } from 'react';
import { HouseMember, HouseMessage, Recipe } from '../../types';
import { SystemActivityCard } from '../../components/SystemActivityCard';
import { SwipeToReply } from './SwipeToReply';

const ChatMediaImage: React.FC<{ uri: string }> = ({ uri }) => {
  const [sourceUri, setSourceUri] = useState(uri);
  return (
    <Image
      source={{ uri: sourceUri }}
      style={styles.chatMediaImage}
      resizeMode="cover"
      onError={() => {
        setSourceUri(
          'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600',
        );
      }}
    />
  );
};

/** Los mensajes antiguos con foto/vídeo traen el pie automático «Foto compartida»; no aporta nada y se oculta. */
const AUTO_CAPTIONS = ['Foto compartida', 'Vídeo compartido'];
/** Texto corto de un mensaje para citarlo: el pie automático de una foto/vídeo antiguo se sustituye por «Foto»/«Vídeo». */
export const quotePreview = (m: {
  messageType?: string;
  content?: string;
}): string => {
  const text = (m.content || '').trim();
  if (m.messageType === 'IMAGE' && (!text || AUTO_CAPTIONS.includes(text)))
    return 'Foto';
  if (m.messageType === 'VIDEO' && (!text || AUTO_CAPTIONS.includes(text)))
    return 'Vídeo';
  return text;
};

export const isAutoMediaCaption = (m: HouseMessage): boolean =>
  (m.messageType === 'IMAGE' || m.messageType === 'VIDEO') &&
  AUTO_CAPTIONS.includes((m.content || '').trim());

/** Burbuja de mensaje del chat (texto, foto, vídeo, cita, receta compartida) o tarjeta de actividad del sistema. */
const ChatMessageItemBase: React.FC<{
  item: HouseMessage;
  userId: string;
  members: HouseMember[];
  onReply: (m: HouseMessage) => void;
  onOpenMedia: (media: {
    url: string;
    isVideo?: boolean;
    caption?: string;
  }) => void;
  onSelectMember: (m: HouseMember) => void;
  onOpenRecipe: (r: Recipe) => void;
}> = ({
  item,
  userId,
  members,
  onReply,
  onOpenMedia,
  onSelectMember,
  onOpenRecipe,
}) => {
  if (item.messageType === 'SYSTEM_ACTION') {
    return (
      <SystemActivityCard
        content={item.content}
        metadata={item.actionMetadata}
        createdAt={item.createdAt}
      />
    );
  }

  const isMine = item.senderId === userId;
  const isVideo = item.messageType === 'VIDEO';
  const isImage = item.messageType === 'IMAGE';
  return (
    <SwipeToReply onReply={() => onReply(item)}>
      <View
        style={[
          styles.messageRow,
          isMine ? styles.messageRowMine : styles.messageRowOther,
        ]}
        testID={`chat-message-${item.id}`}
      >
        {!isMine && (
          <TouchableOpacity
            style={styles.senderAvatar}
            onPress={() => {
              const mem = members.find(m => m.userId === item.senderId) ||
                members.find(
                  m =>
                    m.fullName.toLowerCase() === item.senderName.toLowerCase(),
                ) || {
                  userId: item.senderId,
                  fullName: item.senderName,
                  email: '',
                  role: 'Miembro del Hogar',
                  isOnline: true,
                  joinedAt: new Date().toISOString(),
                  birthDate: 'No especificada',
                  bio: 'Miembro activo del hogar.',
                };
              onSelectMember(mem);
            }}
            activeOpacity={0.7}
          >
            <Text style={styles.senderAvatarText}>
              {item.senderName ? item.senderName.charAt(0).toUpperCase() : 'U'}
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          activeOpacity={0.9}
          onLongPress={() => onReply(item)}
          delayLongPress={280}
          style={[
            styles.messageBubble,
            isMine ? styles.bubbleMine : styles.bubbleOther,
          ]}
        >
          {!isMine && (
            <Text style={styles.senderNameText}>{item.senderName}</Text>
          )}

          {/* Cita de Respuesta Estilo WhatsApp */}
          {item.replyToMessage && (
            <View
              style={[
                styles.quotedWrap,
                isMine ? styles.quotedWrapMine : styles.quotedWrapOther,
              ]}
            >
              <View style={styles.quotedAccentLine} />
              <View style={styles.quotedContentBox}>
                <Text style={styles.quotedAuthor}>
                  {item.replyToMessage.senderName}
                </Text>
                <Text style={styles.quotedText} numberOfLines={2}>
                  {quotePreview(item.replyToMessage)}
                </Text>
              </View>
            </View>
          )}

          {/* Renderizado Multimedia: Foto */}
          {isImage && item.mediaUrl && (
            <TouchableOpacity
              onPress={() =>
                onOpenMedia({
                  url: item.mediaUrl!,
                  isVideo: false,
                  caption: item.content,
                })
              }
              activeOpacity={0.85}
              style={styles.mediaThumbnailWrap}
            >
              <ChatMediaImage uri={item.mediaThumbnailUrl || item.mediaUrl} />
            </TouchableOpacity>
          )}

          {/* Renderizado Multimedia: Vídeo */}
          {isVideo && (
            <TouchableOpacity
              onPress={() =>
                onOpenMedia({
                  url:
                    item.mediaUrl ||
                    'https://www.w3schools.com/html/mov_bbb.mp4',
                  isVideo: true,
                  caption: item.content,
                })
              }
              activeOpacity={0.85}
              style={styles.mediaThumbnailWrap}
            >
              <ChatMediaImage
                uri={
                  item.mediaThumbnailUrl ||
                  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400'
                }
              />
              <View style={styles.videoPlayOverlay}>
                <View style={styles.playButtonCircle}>
                  <VectorIcon name="play" size={16} color="#000000" />
                </View>
              </View>
            </TouchableOpacity>
          )}

          {item.content && !isAutoMediaCaption(item) ? (
            <Text
              style={[styles.messageText, isMine && styles.messageTextMine]}
            >
              {item.content}
            </Text>
          ) : null}

          {/* Tarjeta Interactiva de Receta Compartida */}
          {item.recipeData && (
            <View
              style={styles.sharedRecipeCard}
              testID={`chat-recipe-card-${item.recipeData.id}`}
            >
              {item.recipeData ? (
                <Image
                  source={{ uri: resolveRecipeImage(item.recipeData) }}
                  style={styles.sharedRecipeImage}
                  resizeMode="cover"
                />
              ) : null}
              <View style={styles.sharedRecipeBody}>
                <Text style={styles.sharedRecipeTitle} numberOfLines={2}>
                  {item.recipeData.title}
                </Text>
                <View style={styles.sharedRecipeMetaRow}>
                  <View style={styles.sharedRecipePill}>
                    <VectorIcon name="users" size={11} color="#00E676" />
                    <Text style={styles.sharedRecipePillText}>
                      {item.recipeData.servings} pers
                    </Text>
                  </View>
                  <View style={styles.sharedRecipePill}>
                    <VectorIcon name="clock" size={11} color="#FFA000" />
                    <Text style={styles.sharedRecipePillText}>
                      {item.recipeData.totalTimeMinutes} min
                    </Text>
                  </View>
                  <View style={styles.sharedRecipePill}>
                    <Text style={styles.sharedRecipePillText}>
                      {item.recipeData.difficulty}
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.sharedRecipeCookBtn}
                  onPress={() => {
                    onOpenRecipe(item.recipeData!);
                  }}
                  activeOpacity={0.8}
                  testID={`btn-cook-shared-recipe-${item.recipeData.id}`}
                  accessibilityLabel="Ver receta y cocinar"
                >
                  <VectorIcon name="restaurant" size={15} color="#000000" />
                  <Text style={styles.sharedRecipeCookBtnText}>
                    Ver Receta y Cocinar
                  </Text>
                  <VectorIcon name="chevron-right" size={13} color="#000000" />
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Meta: Hora y Estado Optimista (reloj o tick) */}
          <View style={styles.messageMetaRow}>
            <Text style={styles.messageTimeText}>
              {new Date(item.createdAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
            {isMine && (
              <View style={styles.statusIconWrap}>
                {item.status === 'sending' ? (
                  <VectorIcon name="clock" size={11} color="#9CA3AF" />
                ) : (
                  <VectorIcon
                    name="check"
                    size={11}
                    color={Colors.primaryGreen}
                  />
                )}
              </View>
            )}
          </View>
        </TouchableOpacity>
      </View>
    </SwipeToReply>
  );
};

/** Memoizada: al escribir en el campo del chat no se vuelven a dibujar todas las burbujas. */
export const ChatMessageItem = React.memo(ChatMessageItemBase);

const styles = StyleSheet.create({
  messageRow: {
    flexDirection: 'row',
    marginVertical: 4,
    maxWidth: '85%',
  },
  messageRowMine: {
    alignSelf: 'flex-end',
    justifyContent: 'flex-end',
  },
  messageRowOther: {
    alignSelf: 'flex-start',
    alignItems: 'flex-end',
  },
  senderAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#2C2C2E',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    marginBottom: 4,
  },
  senderAvatarText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: 'Poppins-SemiBold',
  },
  messageBubble: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: '100%',
  },
  bubbleMine: {
    backgroundColor: 'rgba(0, 230, 118, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.35)',
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    backgroundColor: '#1C1C1E',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderBottomLeftRadius: 4,
  },
  senderNameText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primaryGreen,
    fontFamily: 'Poppins-SemiBold',
    marginBottom: 4,
  },
  messageText: {
    fontSize: 14,
    color: '#FFFFFF',
    fontFamily: 'Inter-Regular',
    lineHeight: 20,
  },
  messageTextMine: {
    color: '#E8F5E9',
  },
  messageMetaRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: 4,
    gap: 4,
  },
  messageTimeText: {
    fontSize: 10,
    color: '#8E8E93',
    fontFamily: 'Inter-Regular',
  },
  statusIconWrap: {
    marginLeft: 2,
  },
  mediaThumbnailWrap: {
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 6,
    position: 'relative',
  },
  chatMediaImage: {
    width: 220,
    height: 150,
    borderRadius: 14,
    backgroundColor: '#2C2C2E',
  },
  videoPlayOverlay: {
    ...(StyleSheet.absoluteFill as any),
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButtonCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.primaryGreen,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quotedWrap: {
    flexDirection: 'row',
    // Ancho mínimo: la burbuja se ajusta al texto y, sin esto, la cita de una respuesta corta quedaba aplastada
    // en una columna de 1-3 letras ("Jua/n")
    minWidth: 180,
    alignSelf: 'stretch',
    borderRadius: 8,
    padding: 6,
    marginBottom: 6,
    overflow: 'hidden',
  },
  quotedWrapMine: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
  },
  quotedWrapOther: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  quotedAccentLine: {
    width: 3,
    backgroundColor: Colors.primaryGreen,
    borderRadius: 2,
    marginRight: 6,
  },
  quotedContentBox: {
    flexShrink: 1,
    minWidth: 0,
  },
  quotedAuthor: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primaryGreen,
    fontFamily: 'Poppins-Bold',
  },
  quotedText: {
    fontSize: 11.5,
    color: '#D1D5DB',
    fontFamily: 'Inter-Regular',
    marginTop: 1,
  },
  sharedRecipeCard: {
    backgroundColor: '#1E1E22',
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 8,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: '#2A2A2E',
    width: '100%',
  },
  sharedRecipeImage: {
    width: '100%',
    height: 120,
    backgroundColor: '#27272A',
  },
  sharedRecipeBody: {
    padding: 10,
    gap: 8,
  },
  sharedRecipeTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: Typography.family,
    lineHeight: 18,
  },
  sharedRecipeMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  sharedRecipePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#2A2A30',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  sharedRecipePillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#D1D5DB',
  },
  sharedRecipeCookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#00E676',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginTop: 4,
  },
  sharedRecipeCookBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#000000',
    fontFamily: Typography.family,
  },
});
