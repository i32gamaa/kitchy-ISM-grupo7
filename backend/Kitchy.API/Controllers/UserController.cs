using System;
using System.IO;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Kitchy.Core.DTOs;
using Kitchy.Core.Security;
using Kitchy.Services.Interfaces;

namespace Kitchy.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class UserController : BaseKitchyController
    {
        private readonly IUserService _userService;
        private readonly string _avatarRoot;

        public UserController(IUserService userService, IWebHostEnvironment? env = null)
        {
            _userService = userService;
            _avatarRoot = Path.Combine(env?.ContentRootPath ?? Path.GetTempPath(), "App_Data", "avatars");
        }

        /// <summary>
        /// Obtiene el perfil completo del usuario autenticado (requiere Bearer Token).
        /// </summary>
        [HttpGet("profile")]
        public async Task<ActionResult<UserProfileDto>> GetProfile()
        {
            var profile = await _userService.GetProfileAsync(CurrentUserId);
            if (profile == null)
            {
                return NotFound(new { message = "Usuario no encontrado." });
            }
            return Ok(profile);
        }

        /// <summary>
        /// Actualiza los datos de perfil (nombre, avatar) del usuario autenticado.
        /// </summary>
        [HttpPut("profile")]
        public async Task<ActionResult<UserProfileDto>> UpdateProfile([FromBody] UpdateProfileDto dto)
        {
            var updated = await _userService.UpdateProfileAsync(CurrentUserId, dto);
            if (updated == null)
            {
                return NotFound(new { message = "Usuario no encontrado." });
            }
            return Ok(updated);
        }

        /// <summary>
        /// Cambia la contraseña del usuario verificando criptográficamente la actual con BCrypt.
        /// </summary>
        [HttpPost("change-password")]
        public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.NewPassword) || dto.NewPassword.Length < 6)
            {
                return BadRequest(new { message = "La nueva contraseña debe tener al menos 6 caracteres." });
            }

            var success = await _userService.ChangePasswordAsync(CurrentUserId, dto);
            if (!success)
            {
                return BadRequest(new { message = "La contraseña actual no es válida o no se pudo actualizar." });
            }

            return Ok(new { message = "Contraseña actualizada exitosamente." });
        }

        /// <summary>
        /// Sube la foto de perfil: se guarda en el servidor y queda como AvatarUrl del usuario, para que el resto de
        /// miembros del hogar vean la imagen actualizada (una ruta local del móvil solo la vería su dueño).
        /// </summary>
        [HttpPost("profile/avatar")]
        [RequestSizeLimit(12 * 1024 * 1024)]
        [Consumes("multipart/form-data")]
        public async Task<ActionResult<UserProfileDto>> UploadAvatar(IFormFile file)
        {
            if (file == null || file.Length == 0)
            {
                return BadRequest(new { message = "No se ha subido ninguna imagen." });
            }

            var ext = Path.GetExtension(file.FileName ?? "").ToLowerInvariant();
            if (ext != ".jpg" && ext != ".jpeg" && ext != ".png" && ext != ".webp")
            {
                return BadRequest(new { message = "Solo se admiten imágenes JPG, PNG o WEBP." });
            }

            using var ms = new MemoryStream();
            await file.CopyToAsync(ms);
            ms.Position = 0;
            if (!MediaValidator.ValidateMedia(ms, file.FileName!, file.ContentType, out var error))
            {
                return BadRequest(new { message = error });
            }

            // Nombre con GUID: cada cambio de foto genera una URL nueva y así ninguna caché muestra la anterior
            Directory.CreateDirectory(_avatarRoot);
            var storedName = $"{Guid.NewGuid():N}{ext}";
            ms.Position = 0;
            await using (var fs = System.IO.File.Create(Path.Combine(_avatarRoot, storedName)))
            {
                await ms.CopyToAsync(fs);
            }

            var updated = await _userService.UpdateProfileAsync(CurrentUserId, new UpdateProfileDto(null, $"/api/user/avatar/{storedName}"));
            if (updated == null)
            {
                return NotFound(new { message = "Usuario no encontrado." });
            }
            return Ok(updated);
        }

        /// <summary>Sirve una foto de perfil. Anónimo: el componente Image no envía JWT; protege el nombre con GUID.</summary>
        [HttpGet("avatar/{fileName}")]
        [AllowAnonymous]
        public IActionResult GetAvatar(string fileName)
        {
            if (!System.Text.RegularExpressions.Regex.IsMatch(fileName, @"^[0-9a-f]{32}\.(jpg|jpeg|png|webp)$"))
            {
                return NotFound();
            }
            var path = Path.Combine(_avatarRoot, fileName);
            if (!System.IO.File.Exists(path))
            {
                return NotFound();
            }
            var contentType = Path.GetExtension(fileName) switch
            {
                ".png" => "image/png",
                ".webp" => "image/webp",
                _ => "image/jpeg",
            };
            Response.Headers["X-Content-Type-Options"] = "nosniff";
            return PhysicalFile(path, contentType);
        }
    }
}

