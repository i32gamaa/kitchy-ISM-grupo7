using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;
using Xunit;
using Kitchy.API.Controllers;
using Kitchy.Core.DTOs;
using Kitchy.Services.Interfaces;

namespace Kitchy.Tests
{
    /// <summary>La foto de perfil se guarda en el servidor para que los demás miembros la vean actualizada.</summary>
    public class AvatarUploadTests
    {
        private static (UserController c, Mock<IUserService> svc) New()
        {
            var svc = new Mock<IUserService>();
            svc.Setup(s => s.UpdateProfileAsync("u1", It.IsAny<UpdateProfileDto>()))
                .ReturnsAsync((string id, UpdateProfileDto d) =>
                    new UserProfileDto(id, "u1@x.es", "Uno", d.AvatarUrl, DateTime.UtcNow, new List<HouseSummaryDto>()));
            var c = new UserController(svc.Object)
            {
                ControllerContext = new ControllerContext
                {
                    HttpContext = new DefaultHttpContext
                    {
                        User = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim(ClaimTypes.NameIdentifier, "u1") }, "mock"))
                    }
                }
            };
            return (c, svc);
        }

        private static IFormFile File(string name, byte[] bytes) =>
            new FormFile(new MemoryStream(bytes), 0, bytes.Length, "file", name) { Headers = new HeaderDictionary(), ContentType = "image/jpeg" };

        private static byte[] Jpeg() { var b = new byte[300]; b[0] = 0xFF; b[1] = 0xD8; b[2] = 0xFF; return b; }

        [Fact]
        public async Task Upload_SavesImage_SetsAvatarUrl_AndServesIt()
        {
            var (c, svc) = New();
            var result = await c.UploadAvatar(File("yo.jpg", Jpeg()));
            var profile = Assert.IsType<UserProfileDto>(Assert.IsType<OkObjectResult>(result.Result).Value);

            Assert.StartsWith("/api/user/avatar/", profile.AvatarUrl);
            svc.Verify(s => s.UpdateProfileAsync("u1", It.Is<UpdateProfileDto>(d => d.AvatarUrl == profile.AvatarUrl)), Times.Once);

            var served = Assert.IsType<PhysicalFileResult>(c.GetAvatar(profile.AvatarUrl!.Split('/').Last()));
            Assert.Equal("image/jpeg", served.ContentType);
        }

        [Fact]
        public async Task Upload_RejectsNonImages()
        {
            var (c, _) = New();
            var result = await c.UploadAvatar(File("virus.exe", Jpeg()));
            Assert.IsType<BadRequestObjectResult>(result.Result);

            var fake = await c.UploadAvatar(File("falsa.jpg", new byte[300]));
            Assert.IsType<BadRequestObjectResult>(fake.Result);
        }

        [Theory]
        [InlineData("../appsettings.json")]
        [InlineData("cualquiera.jpg")]
        public void GetAvatar_RejectsForeignNames(string name)
        {
            var (c, _) = New();
            Assert.IsType<NotFoundResult>(c.GetAvatar(name));
        }
    }
}
