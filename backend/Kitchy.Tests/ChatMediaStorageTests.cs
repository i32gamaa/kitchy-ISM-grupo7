using System;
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
using Kitchy.Core.Interfaces;
using Kitchy.Services.Interfaces;

namespace Kitchy.Tests
{
    /// <summary>Las fotos del chat se guardan de verdad y se pueden descargar (antes la URL devuelta era inventada).</summary>
    public class ChatMediaStorageTests
    {
        private static (HouseSocialController controller, Mock<IHouseSocialService> social) NewController(Guid houseId)
        {
            var social = new Mock<IHouseSocialService>();
            social.Setup(s => s.PostMessageAsync(It.IsAny<Guid>(), It.IsAny<string>(), It.IsAny<CreateHouseMessageDto>()))
                .ReturnsAsync((Guid h, string u, CreateHouseMessageDto d) => new HouseMessageDto(
                    Guid.NewGuid(), h, u, "u", null, d.MessageType ?? "TEXT", d.Content ?? "", d.MediaUrl, d.MediaThumbnailUrl, d.ActionMetadata, DateTime.UtcNow));
            var houses = new Mock<IHouseRepository>();
            houses.Setup(h => h.IsUserInHouseAsync("u1", houseId)).ReturnsAsync(true);

            var controller = new HouseSocialController(social.Object, houses.Object)
            {
                ControllerContext = new ControllerContext
                {
                    HttpContext = new DefaultHttpContext
                    {
                        User = new ClaimsPrincipal(new ClaimsIdentity(new[] { new Claim(ClaimTypes.NameIdentifier, "u1") }, "mock"))
                    }
                }
            };
            return (controller, social);
        }

        private static IFormFile FakeJpeg()
        {
            var bytes = new byte[200];
            bytes[0] = 0xFF; bytes[1] = 0xD8; bytes[2] = 0xFF;
            var ms = new MemoryStream(bytes);
            return new FormFile(ms, 0, bytes.Length, "file", "foto.jpg") { Headers = new HeaderDictionary(), ContentType = "image/jpeg" };
        }

        [Fact]
        public async Task Upload_StoresFile_AndServesItBack()
        {
            var house = Guid.NewGuid();
            var (controller, _) = NewController(house);

            var result = await controller.UploadMediaMessage(house, FakeJpeg());
            var dto = Assert.IsType<HouseMessageDto>(Assert.IsType<OkObjectResult>(result.Result).Value);

            Assert.StartsWith($"/api/houses/{house}/media/", dto.MediaUrl);
            Assert.DoesNotContain("supabase.kitchy.local", dto.MediaUrl);

            var name = dto.MediaUrl!.Split('/').Last();
            var served = Assert.IsType<PhysicalFileResult>(controller.GetMedia(house, name));
            Assert.Equal("image/jpeg", served.ContentType);
            Assert.Equal(200, new FileInfo(served.FileName).Length);
        }

        [Theory]
        [InlineData("../../appsettings.json")]
        [InlineData("..%2f..%2fsecreto.jpg")]
        [InlineData("cualquiera.jpg")]
        public void GetMedia_RejectsNamesNotGeneratedByUs(string name)
        {
            var house = Guid.NewGuid();
            var (controller, _) = NewController(house);
            Assert.IsType<NotFoundResult>(controller.GetMedia(house, name));
        }

        [Fact]
        public async Task GetMedia_OtherHouseCannotReadFile()
        {
            var house = Guid.NewGuid();
            var (controller, _) = NewController(house);
            var result = await controller.UploadMediaMessage(house, FakeJpeg());
            var dto = Assert.IsType<HouseMessageDto>(Assert.IsType<OkObjectResult>(result.Result).Value);
            var name = dto.MediaUrl!.Split('/').Last();

            Assert.IsType<NotFoundResult>(controller.GetMedia(Guid.NewGuid(), name));
        }
    }
}
