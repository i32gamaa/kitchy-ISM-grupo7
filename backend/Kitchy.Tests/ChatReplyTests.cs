using System;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Xunit;
using Kitchy.Core.DTOs;
using Kitchy.Core.Models;
using Kitchy.Infrastructure.Data;
using Kitchy.Infrastructure.Repositories;
using Kitchy.Services.Implementations;

namespace Kitchy.Tests
{
    /// <summary>Responder a un mensaje del chat: la cita la calcula y persiste el servidor (no solo el cliente).</summary>
    public class ChatReplyTests
    {
        private static KitchyDbContext NewDb() =>
            new(new DbContextOptionsBuilder<KitchyDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);

        private static async Task<(KitchyDbContext db, HouseSocialService service, Guid houseA, Guid houseB)> SeedAsync()
        {
            var db = NewDb();
            var houseA = Guid.NewGuid();
            var houseB = Guid.NewGuid();
            db.Users.Add(new User { Id = "ana", Email = "ana@t.es", FullName = "Ana López", PasswordHash = "h" });
            db.Users.Add(new User { Id = "beto", Email = "beto@t.es", FullName = "Beto Ruiz", PasswordHash = "h" });
            db.Houses.Add(new House { Id = houseA, Name = "A", InviteCode = "AAA111" });
            db.Houses.Add(new House { Id = houseB, Name = "B", InviteCode = "BBB222" });
            db.UserHouses.Add(new UserHouse { HouseId = houseA, UserId = "ana", Role = "Admin" });
            db.UserHouses.Add(new UserHouse { HouseId = houseA, UserId = "beto", Role = "Member" });
            db.UserHouses.Add(new UserHouse { HouseId = houseB, UserId = "ana", Role = "Admin" });
            await db.SaveChangesAsync();

            var service = new HouseSocialService(new HouseMessageRepository(db), new HouseRepository(db), new UserRepository(db), new MockHouseCollaborationNotifier());
            return (db, service, houseA, houseB);
        }

        [Fact]
        public async Task Reply_ReturnsTheQuotedMessageWithAuthorAndText()
        {
            var (_, service, houseA, _) = await SeedAsync();
            var original = await service.PostMessageAsync(houseA, "beto", new CreateHouseMessageDto("¿Quién compra el pan?"));

            var reply = await service.PostMessageAsync(houseA, "ana", new CreateHouseMessageDto("Yo mismo", ReplyToMessageId: original.Id));

            Assert.NotNull(reply.ReplyTo);
            Assert.Equal(original.Id, reply.ReplyTo!.Id);
            Assert.Equal("Beto Ruiz", reply.ReplyTo.SenderName);
            Assert.Equal("¿Quién compra el pan?", reply.ReplyTo.Content);
        }

        [Fact]
        public async Task Reply_SurvivesReloadingTheHistory_ForEveryMember()
        {
            var (_, service, houseA, _) = await SeedAsync();
            var original = await service.PostMessageAsync(houseA, "beto", new CreateHouseMessageDto("Hola"));
            await service.PostMessageAsync(houseA, "ana", new CreateHouseMessageDto("Respuesta", ReplyToMessageId: original.Id));

            var history = await service.GetMessagesAsync(houseA, "beto", null);

            var answer = history.Single(m => m.Content == "Respuesta");
            Assert.NotNull(answer.ReplyTo);
            Assert.Equal("Hola", answer.ReplyTo!.Content);
            Assert.Null(answer.ActionMetadata); // la referencia interna no se expone como metadatos
            Assert.Null(history.Single(m => m.Content == "Hola").ReplyTo);
        }

        [Fact]
        public async Task Reply_ToAMessageOfAnotherHouse_IsIgnored()
        {
            var (_, service, houseA, houseB) = await SeedAsync();
            var foreign = await service.PostMessageAsync(houseB, "ana", new CreateHouseMessageDto("Secreto de la casa B"));

            var reply = await service.PostMessageAsync(houseA, "ana", new CreateHouseMessageDto("Intento citar", ReplyToMessageId: foreign.Id));

            Assert.Null(reply.ReplyTo); // no se filtra contenido de otro hogar
            var history = await service.GetMessagesAsync(houseA, "ana", null);
            Assert.All(history, m => Assert.Null(m.ReplyTo));
        }

        [Fact]
        public async Task Reply_ToAnUnknownMessage_IsIgnoredWithoutFailing()
        {
            var (_, service, houseA, _) = await SeedAsync();

            var reply = await service.PostMessageAsync(houseA, "ana", new CreateHouseMessageDto("Hola", ReplyToMessageId: Guid.NewGuid()));

            Assert.Equal("Hola", reply.Content);
            Assert.Null(reply.ReplyTo);
        }

        [Fact]
        public async Task Reply_LongQuotesAreTruncatedAndImagesShowAsPhoto()
        {
            var (db, service, houseA, _) = await SeedAsync();
            var longMsg = await service.PostMessageAsync(houseA, "beto", new CreateHouseMessageDto(new string('x', 400)));
            var photo = new HouseMessage { HouseId = houseA, SenderId = "beto", MessageType = "IMAGE", Content = "", MediaUrl = "https://x/y.jpg" };
            db.HouseMessages.Add(photo);
            await db.SaveChangesAsync();

            var r1 = await service.PostMessageAsync(houseA, "ana", new CreateHouseMessageDto("a", ReplyToMessageId: longMsg.Id));
            var r2 = await service.PostMessageAsync(houseA, "ana", new CreateHouseMessageDto("b", ReplyToMessageId: photo.Id));

            Assert.True(r1.ReplyTo!.Content.Length <= 141);
            Assert.EndsWith("…", r1.ReplyTo.Content);
            Assert.Equal("Foto", r2.ReplyTo!.Content);
        }
    }
}
