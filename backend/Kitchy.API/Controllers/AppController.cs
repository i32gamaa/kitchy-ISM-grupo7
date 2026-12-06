using Kitchy.Core.DTOs;
using Kitchy.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Kitchy.API.Controllers
{
    /// <summary>
    /// Versión publicada de la app. Es anónimo a propósito: se consulta antes de iniciar sesión (pantalla de login) y
    /// solo expone números de versión y el enlace de descarga del APK.
    /// </summary>
    [ApiController]
    [Route("api/app")]
    public class AppController : ControllerBase
    {
        private readonly IAppUpdateService _appUpdateService;

        public AppController(IAppUpdateService appUpdateService)
        {
            _appUpdateService = appUpdateService;
        }

        [HttpGet("version")]
        [AllowAnonymous]
        public ActionResult<AppVersionDto> GetVersion() => Ok(_appUpdateService.GetVersionInfo());
    }
}
