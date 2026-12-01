using System;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Mvc;
using Kitchy.Core.Interfaces;

namespace Kitchy.API.Controllers
{
    [ApiController]
    public abstract class BaseKitchyController : ControllerBase
    {
        protected string CurrentUserId =>
            User.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? User.FindFirst("sub")?.Value
            ?? string.Empty; // sin identidad => ninguna comprobación de hogar pasa (403), nunca se suplanta a otro usuario

        /// <summary>
        /// Blindaje de Seguridad RLS: verifica en base de datos (user_houses) que el usuario autenticado
        /// pertenece al hogar solicitado. No se confia en los claims "house_id" del JWT: quedan obsoletos en cuanto
        /// el usuario crea, se une a o abandona un hogar (el token vive 30 dias), y darian 403 o accesos indebidos.
        /// </summary>
        protected async Task<bool> ValidateHouseAccessAsync(IHouseRepository houseRepo, Guid houseId)
        {
            if (houseRepo == null || string.IsNullOrEmpty(CurrentUserId)) return false;
            return await houseRepo.IsUserInHouseAsync(CurrentUserId, houseId);
        }
    }
}
