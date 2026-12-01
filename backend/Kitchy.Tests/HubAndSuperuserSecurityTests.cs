using System;
using System.Collections.Generic;
using System.Reflection;
using System.Security.Claims;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Moq;
using Xunit;
using Kitchy.API.Hubs;
using Kitchy.Core.Interfaces;
using Kitchy.Core.Models;
using Kitchy.Infrastructure.Data;
using Kitchy.Infrastructure.Repositories;
using Kitchy.Services.Implementations;

namespace Kitchy.Tests
{
    /// <summary>
    /// Regresiones de seguridad: los hubs SignalR exigen autenticación y pertenencia al hogar,
    /// y ya no existe ningún usuario con privilegios especiales ("aleja").
    /// </summary>
    public class HubAndSuperuserSecurityTests
    {
        private static readonly Guid HouseId = Guid.Parse("a0000000-0000-0000-0000-000000000001");

        private static ClaimsPrincipal PrincipalFor(string? userId) =>
            userId == null
                ? new ClaimsPrincipal(new ClaimsIdentity())
                : new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim(ClaimTypes.NameIdentifier, userId) }, "test"));

        private static Mock<HubCallerContext> ContextFor(string? userId)
        {
            var ctx = new Mock<HubCallerContext>();
            ctx.SetupGet(c => c.User).Returns(PrincipalFor(userId));
            ctx.SetupGet(c => c.ConnectionId).Returns("conn-1");
            return ctx;
        }

        private static (KitchyHub hub, Mock<IGroupManager> groups, Mock<IKitchyClient> groupClient) CreateKitchyHub(
            string? userId, bool isMember)
        {
            var houseRepo = new Mock<IHouseRepository>();
            houseRepo.Setup(r => r.IsUserInHouseAsync(It.IsAny<string>(), HouseId)).ReturnsAsync(isMember);

            var groups = new Mock<IGroupManager>();
            var groupClient = new Mock<IKitchyClient>();
            var clients = new Mock<IHubCallerClients<IKitchyClient>>();
            clients.Setup(c => c.Group(It.IsAny<string>())).Returns(groupClient.Object);

            var hub = new KitchyHub(houseRepo.Object)
            {
                Context = ContextFor(userId).Object,
                Groups = groups.Object,
                Clients = clients.Object
            };
            return (hub, groups, groupClient);
        }

        [Fact]
        public void KitchyHub_RequiresAuthentication()
        {
            Assert.NotNull(typeof(KitchyHub).GetCustomAttribute<AuthorizeAttribute>());
        }

        [Fact]
        public void HouseCollaborationHub_RequiresAuthentication()
        {
            Assert.NotNull(typeof(HouseCollaborationHub).GetCustomAttribute<AuthorizeAttribute>());
        }

        [Fact]
        public async Task KitchyHub_JoinHouseGroup_NonMember_IsDeniedAndNeverJoinsGroup()
        {
            var (hub, groups, groupClient) = CreateKitchyHub("intruso", isMember: false);

            await Assert.ThrowsAsync<HubException>(() => hub.JoinHouseGroup(HouseId.ToString()));

            groups.Verify(g => g.AddToGroupAsync(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<CancellationToken>()), Times.Never);
            groupClient.Verify(c => c.UserJoined(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task KitchyHub_JoinHouseGroup_Member_JoinsGroupAndAnnouncesRealUser()
        {
            var (hub, groups, groupClient) = CreateKitchyHub("jp", isMember: true);

            await hub.JoinHouseGroup(HouseId.ToString());

            groups.Verify(g => g.AddToGroupAsync("conn-1", $"house_{HouseId}", It.IsAny<CancellationToken>()), Times.Once);
            groupClient.Verify(c => c.UserJoined("jp"), Times.Once);
        }

        [Fact]
        public async Task KitchyHub_JoinHouseGroup_WithoutIdentity_IsDenied()
        {
            var (hub, groups, _) = CreateKitchyHub(userId: null, isMember: true);

            await Assert.ThrowsAsync<HubException>(() => hub.JoinHouseGroup(HouseId.ToString()));
            groups.Verify(g => g.AddToGroupAsync(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<CancellationToken>()), Times.Never);
        }

        [Fact]
        public async Task KitchyHub_JoinHouseGroup_InvalidHouseId_IsDenied()
        {
            var (hub, _, _) = CreateKitchyHub("jp", isMember: true);
            await Assert.ThrowsAsync<HubException>(() => hub.JoinHouseGroup("no-es-un-guid"));
        }

        [Fact]
        public async Task KitchyHub_BroadcastStepChange_NonMember_CannotInjectEvents()
        {
            var (hub, _, groupClient) = CreateKitchyHub("intruso", isMember: false);

            await Assert.ThrowsAsync<HubException>(() => hub.BroadcastStepChange(HouseId.ToString(), 3));

            groupClient.Verify(c => c.RecipeStepAdvanced(It.IsAny<int>()), Times.Never);
        }

        [Fact]
        public async Task KitchyHub_BroadcastStepChange_Member_Broadcasts()
        {
            var (hub, _, groupClient) = CreateKitchyHub("jp", isMember: true);

            await hub.BroadcastStepChange(HouseId.ToString(), 3);

            groupClient.Verify(c => c.RecipeStepAdvanced(3), Times.Once);
        }

        [Fact]
        public async Task HouseCollaborationHub_JoinHouse_AlejaNonMember_IsDenied_NoSuperuser()
        {
            var houseRepo = new Mock<IHouseRepository>();
            houseRepo.Setup(r => r.IsUserInHouseAsync("aleja", HouseId)).ReturnsAsync(false);
            var groups = new Mock<IGroupManager>();

            var hub = new HouseCollaborationHub(houseRepo.Object, new Mock<IUserRepository>().Object)
            {
                Context = ContextFor("aleja").Object,
                Groups = groups.Object
            };

            await Assert.ThrowsAsync<HubException>(() => hub.JoinHouse(HouseId.ToString()));
            groups.Verify(g => g.AddToGroupAsync(It.IsAny<string>(), It.IsAny<string>(), It.IsAny<CancellationToken>()), Times.Never);
        }

        [Fact]
        public async Task HouseCollaborationHub_JoinHouse_WithoutIdentity_IsDeniedAndDoesNotImpersonateAleja()
        {
            var houseRepo = new Mock<IHouseRepository>();
            // Aunque "aleja" fuese miembro, un token sin identidad no debe suplantarla.
            houseRepo.Setup(r => r.IsUserInHouseAsync("aleja", HouseId)).ReturnsAsync(true);

            var hub = new HouseCollaborationHub(houseRepo.Object, new Mock<IUserRepository>().Object)
            {
                Context = ContextFor(null).Object,
                Groups = new Mock<IGroupManager>().Object
            };

            await Assert.ThrowsAsync<HubException>(() => hub.JoinHouse(HouseId.ToString()));
        }

        [Fact]
        public async Task HouseSocialService_AlejaNonMember_IsDeniedOnEveryOperation()
        {
            var options = new DbContextOptionsBuilder<KitchyDbContext>()
                .UseInMemoryDatabase(Guid.NewGuid().ToString())
                .Options;
            using var db = new KitchyDbContext(options);
            db.Houses.Add(new House { Id = HouseId, Name = "Casa ajena", InviteCode = "AJENA1" });
            db.Users.Add(new User { Id = "aleja", Email = "aleja@uco.es", FullName = "Alejandro", PasswordHash = "x" });
            await db.SaveChangesAsync();

            var service = new HouseSocialService(
                new HouseMessageRepository(db),
                new HouseRepository(db),
                new UserRepository(db),
                new Mock<IHouseCollaborationNotifier>().Object);

            await Assert.ThrowsAsync<UnauthorizedAccessException>(() => service.GetMembersAsync(HouseId, "aleja"));
            await Assert.ThrowsAsync<UnauthorizedAccessException>(() => service.GetMessagesAsync(HouseId, "aleja", null));
            await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
                service.PostMessageAsync(HouseId, "aleja", new Kitchy.Core.DTOs.CreateHouseMessageDto("hola", "TEXT", null, null, null)));
        }
    }
}
