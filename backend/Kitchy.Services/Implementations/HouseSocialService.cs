using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using Kitchy.Core.DTOs;
using Kitchy.Core.Interfaces;
using Kitchy.Core.Models;
using Kitchy.Core.Security;
using Kitchy.Services.Interfaces;

namespace Kitchy.Services.Implementations
{
    public class HouseSocialService : IHouseSocialService
    {
        private readonly IHouseMessageRepository _messageRepo;
        private readonly IHouseRepository _houseRepo;
        private readonly IUserRepository _userRepo;
        private readonly IHouseCollaborationNotifier _notifier;

        public HouseSocialService(
            IHouseMessageRepository messageRepo,
            IHouseRepository houseRepo,
            IUserRepository userRepo,
            IHouseCollaborationNotifier notifier)
        {
            _messageRepo = messageRepo;
            _houseRepo = houseRepo;
            _userRepo = userRepo;
            _notifier = notifier;
        }

        public async Task<List<HouseMemberDto>> GetMembersAsync(Guid houseId, string currentUserId)
        {
            var isMember = await _houseRepo.IsUserInHouseAsync(currentUserId, houseId);
            if (!isMember)
            {
                throw new UnauthorizedAccessException("El usuario no pertenece a este hogar.");
            }

            var house = await _houseRepo.GetByIdAsync(houseId);
            if (house == null) return new List<HouseMemberDto>();

            var members = new List<HouseMemberDto>();
            foreach (var uh in house.UserHouses)
            {
                var user = await _userRepo.GetByIdAsync(uh.UserId);
                var fullName = user?.FullName ?? uh.UserId;
                var avatarUrl = user?.AvatarUrl;

                members.Add(new HouseMemberDto(
                    UserId: uh.UserId,
                    FullName: fullName,
                    AvatarUrl: avatarUrl,
                    Role: uh.Role,
                    IsOnline: true, // Active collaboration state
                    JoinedAt: uh.JoinedAt
                ));
            }

            return members;
        }

        private const int ReplySnippetMaxLength = 140;

        /// <summary>
        /// La referencia a la respuesta se guarda en la columna de metadatos existente ({"ReplyToMessageId": "..."}) en vez de
        /// una columna nueva: la base de datos se crea con EnsureCreated (sin migraciones) y una columna nueva rompería
        /// las bases ya existentes.
        /// </summary>
        private static Guid? ReadReplyId(HouseMessage m)
        {
            if (m.MessageType != "TEXT" || string.IsNullOrEmpty(m.ActionMetadataJson)) return null;
            try
            {
                using var doc = JsonDocument.Parse(m.ActionMetadataJson);
                if (doc.RootElement.ValueKind == JsonValueKind.Object &&
                    doc.RootElement.TryGetProperty("ReplyToMessageId", out var p) &&
                    p.ValueKind == JsonValueKind.String &&
                    Guid.TryParse(p.GetString(), out var id))
                {
                    return id;
                }
            }
            catch
            {
                // metadatos que no son de una respuesta
            }
            return null;
        }

        private async Task<HouseMessageReplyDto> BuildReplyAsync(HouseMessage target)
        {
            var author = target.Sender ?? await _userRepo.GetByIdAsync(target.SenderId);
            var text = (target.Content ?? string.Empty).Trim();
            if (string.IsNullOrEmpty(text))
            {
                text = target.MessageType == "IMAGE" ? "Foto" : target.MessageType == "VIDEO" ? "Vídeo" : "Acción";
            }
            if (text.Length > ReplySnippetMaxLength) text = text.Substring(0, ReplySnippetMaxLength).TrimEnd() + "…";
            return new HouseMessageReplyDto(target.Id, author?.FullName ?? target.SenderId, text);
        }

        public async Task<List<HouseMessageDto>> GetMessagesAsync(Guid houseId, string currentUserId, DateTime? cursor, int limit = 30)
        {
            var isMember = await _houseRepo.IsUserInHouseAsync(currentUserId, houseId);
            if (!isMember)
            {
                throw new UnauthorizedAccessException("El usuario no pertenece a este hogar.");
            }

            var messages = await _messageRepo.GetMessagesAsync(houseId, cursor, limit);
            var dtos = new List<HouseMessageDto>();

            var replyIds = messages.Select(ReadReplyId).Where(id => id.HasValue).Select(id => id!.Value).ToList();
            var replyTargets = (await _messageRepo.GetByIdsAsync(houseId, replyIds)).ToDictionary(t => t.Id);

            foreach (var m in messages)
            {
                var sender = m.Sender ?? await _userRepo.GetByIdAsync(m.SenderId);
                HouseMessageActionMetadataDto? metadata = null;
                var replyId = ReadReplyId(m);
                HouseMessageReplyDto? replyTo = null;
                if (replyId.HasValue && replyTargets.TryGetValue(replyId.Value, out var replyTarget))
                {
                    replyTo = await BuildReplyAsync(replyTarget);
                }
                if (!replyId.HasValue && !string.IsNullOrEmpty(m.ActionMetadataJson))
                {
                    try
                    {
                        metadata = JsonSerializer.Deserialize<HouseMessageActionMetadataDto>(m.ActionMetadataJson, new JsonSerializerOptions
                        {
                            PropertyNameCaseInsensitive = true
                        });
                    }
                    catch
                    {
                        // Fallback tolerante
                    }
                }

                dtos.Add(new HouseMessageDto(
                    Id: m.Id,
                    HouseId: m.HouseId,
                    SenderId: m.SenderId,
                    SenderName: sender?.FullName ?? m.SenderId,
                    SenderAvatar: sender?.AvatarUrl,
                    MessageType: m.MessageType,
                    Content: m.Content,
                    MediaUrl: m.MediaUrl,
                    MediaThumbnailUrl: m.MediaThumbnailUrl,
                    ActionMetadata: metadata,
                    CreatedAt: m.CreatedAt,
                    ReplyTo: replyTo
                ));
            }

            return dtos;
        }

        public async Task<HouseMessageDto> PostMessageAsync(Guid houseId, string currentUserId, CreateHouseMessageDto dto)
        {
            var isMember = await _houseRepo.IsUserInHouseAsync(currentUserId, houseId);
            if (!isMember)
            {
                throw new UnauthorizedAccessException("El usuario no pertenece a este hogar.");
            }

            var user = await _userRepo.GetByIdAsync(currentUserId);
            var sanitizedContent = InputSanitizer.Sanitize(dto.Content ?? string.Empty);

            // Respuesta a otro mensaje: solo si existe y es de ESTE hogar (nunca se cita un mensaje de otro hogar)
            HouseMessage? replyTarget = null;
            if (dto.ReplyToMessageId.HasValue && (dto.MessageType ?? "TEXT") == "TEXT")
            {
                replyTarget = (await _messageRepo.GetByIdsAsync(houseId, new[] { dto.ReplyToMessageId.Value })).FirstOrDefault();
            }

            var message = new HouseMessage
            {
                HouseId = houseId,
                SenderId = currentUserId,
                MessageType = dto.MessageType ?? "TEXT",
                Content = sanitizedContent,
                MediaUrl = dto.MediaUrl,
                MediaThumbnailUrl = dto.MediaThumbnailUrl,
                ActionMetadataJson = replyTarget != null
                    ? JsonSerializer.Serialize(new { ReplyToMessageId = replyTarget.Id })
                    : (dto.ActionMetadata != null ? JsonSerializer.Serialize(dto.ActionMetadata) : null),
                CreatedAt = DateTime.UtcNow
            };

            var added = await _messageRepo.AddMessageAsync(message);
            var replyDto = replyTarget != null ? await BuildReplyAsync(replyTarget) : null;

            var resultDto = new HouseMessageDto(
                Id: added.Id,
                HouseId: added.HouseId,
                SenderId: added.SenderId,
                SenderName: user?.FullName ?? added.SenderId,
                SenderAvatar: user?.AvatarUrl,
                MessageType: added.MessageType,
                Content: added.Content,
                MediaUrl: added.MediaUrl,
                MediaThumbnailUrl: added.MediaThumbnailUrl,
                ActionMetadata: replyTarget != null ? null : dto.ActionMetadata,
                CreatedAt: added.CreatedAt,
                ReplyTo: replyDto
            );

            // Emit live via SignalR
            await _notifier.BroadcastChatMessageAsync(houseId, resultDto);

            return resultDto;
        }

        public async Task<HouseMessageDto> CreateSystemActionAsync(
            Guid houseId,
            string userId,
            string actionType,
            string content,
            HouseMessageActionMetadataDto actionMetadata)
        {
            var user = await _userRepo.GetByIdAsync(userId);
            var metadataJson = JsonSerializer.Serialize(actionMetadata);

            var message = new HouseMessage
            {
                HouseId = houseId,
                SenderId = userId,
                MessageType = "SYSTEM_ACTION",
                Content = InputSanitizer.Sanitize(content),
                ActionMetadataJson = metadataJson,
                CreatedAt = DateTime.UtcNow
            };

            var added = await _messageRepo.AddMessageAsync(message);

            var resultDto = new HouseMessageDto(
                Id: added.Id,
                HouseId: added.HouseId,
                SenderId: added.SenderId,
                SenderName: user?.FullName ?? userId,
                SenderAvatar: user?.AvatarUrl,
                MessageType: "SYSTEM_ACTION",
                Content: added.Content,
                MediaUrl: null,
                MediaThumbnailUrl: null,
                ActionMetadata: actionMetadata,
                CreatedAt: added.CreatedAt
            );

            // Broadcast to all connected house members
            await _notifier.BroadcastChatMessageAsync(houseId, resultDto);

            return resultDto;
        }
    }
}

