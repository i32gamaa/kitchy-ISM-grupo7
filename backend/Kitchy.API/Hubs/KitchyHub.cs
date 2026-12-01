using System;
using System.Security.Claims;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Kitchy.Core.Interfaces;

namespace Kitchy.API.Hubs
{
    public interface IKitchyClient
    {
        Task InventoryUpdated(string action, object? data);
        Task ShoppingListUpdated(string action, object? data);
        Task RecipeStepAdvanced(int stepNumber);
        Task UserJoined(string userId);
        Task ShoppingListUrgencyChanged(object? data);
    }

    /// <summary>
    /// Hub legado de eventos por hogar. Solo usuarios autenticados y miembros del hogar pueden unirse a su
    /// grupo o emitir en él; antes era anónimo y cualquiera podía escuchar o inyectar eventos de cualquier hogar.
    /// </summary>
    [Authorize]
    public class KitchyHub : Hub<IKitchyClient>
    {
        private readonly IHouseRepository _houseRepo;

        public KitchyHub(IHouseRepository houseRepo)
        {
            _houseRepo = houseRepo;
        }

        private string CurrentUserId =>
            Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? Context.User?.FindFirst("sub")?.Value
            ?? string.Empty;

        /// <summary>Lanza HubException si el usuario no es miembro del hogar (RNF6: aislamiento estricto).</summary>
        private async Task EnsureMemberAsync(string houseIdString)
        {
            var userId = CurrentUserId;
            if (string.IsNullOrEmpty(userId)
                || !Guid.TryParse(houseIdString, out var houseId)
                || !await _houseRepo.IsUserInHouseAsync(userId, houseId))
            {
                throw new HubException("Access denied: You are not a member of this household.");
            }
        }

        public async Task JoinHouseGroup(string houseId)
        {
            await EnsureMemberAsync(houseId);
            await Groups.AddToGroupAsync(Context.ConnectionId, $"house_{houseId}");
            await Clients.Group($"house_{houseId}").UserJoined(CurrentUserId);
        }

        public async Task LeaveHouseGroup(string houseId)
        {
            // Salir de un grupo nunca expone datos: no exige pertenencia.
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"house_{houseId}");
        }

        public async Task BroadcastStepChange(string houseId, int stepNumber)
        {
            await EnsureMemberAsync(houseId);
            await Clients.Group($"house_{houseId}").RecipeStepAdvanced(stepNumber);
        }
    }
}
