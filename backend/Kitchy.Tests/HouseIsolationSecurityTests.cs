using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Moq;
using Xunit;
using Kitchy.API.Controllers;
using Kitchy.Core.DTOs;
using Kitchy.Core.Interfaces;
using Kitchy.Core.Models;
using Kitchy.Infrastructure.Data;
using Kitchy.Infrastructure.Repositories;
using Kitchy.Services.Implementations;
using Kitchy.Services.Interfaces;

namespace Kitchy.Tests
{
    /// <summary>
    /// Regresiones de aislamiento multihogar (RNF6): ninguna receta, delta o dato de un hogar es accesible
    /// desde otro, y los usuarios nuevos ya no se añaden automáticamente al hogar demo compartido.
    /// </summary>
    public class HouseIsolationSecurityTests
    {
        private static readonly Guid HouseA = Guid.NewGuid();
        private static readonly Guid HouseB = Guid.NewGuid();

        private static KitchyDbContext NewDb()
        {
            var options = new DbContextOptionsBuilder<KitchyDbContext>()
                .UseInMemoryDatabase(Guid.NewGuid().ToString())
                .Options;
            return new KitchyDbContext(options);
        }

        private static async Task<(KitchyDbContext db, RecipeService service, Recipe recipeOfB, Recipe globalRecipe)> SeedAsync()
        {
            var db = NewDb();
            db.Houses.Add(new House { Id = HouseA, Name = "Casa A", InviteCode = "AAAAAA" });
            db.Houses.Add(new House { Id = HouseB, Name = "Casa B", InviteCode = "BBBBBB" });

            var recipeOfB = new Recipe
            {
                Id = Guid.NewGuid(),
                HouseId = HouseB,
                Title = "Receta secreta de B",
                Ingredients = new List<RecipeIngredient> { new() { Name = "Huevos", Quantity = 2, Unit = "ud" } }
            };
            var globalRecipe = new Recipe
            {
                Id = Guid.NewGuid(),
                HouseId = null,
                Title = "Receta global del sistema",
                Ingredients = new List<RecipeIngredient> { new() { Name = "Arroz", Quantity = 100, Unit = "g" } }
            };
            db.Recipes.AddRange(recipeOfB, globalRecipe);
            await db.SaveChangesAsync();

            var service = new RecipeService(new RecipeRepository(db), new InventoryRepository(db));
            return (db, service, recipeOfB, globalRecipe);
        }

        // ---------- Recetas: lectura ----------

        [Fact]
        public async Task GetRecipeById_RecipeOfAnotherHouse_ReturnsNull()
        {
            var (db, service, recipeOfB, _) = await SeedAsync();
            using var _ = db;

            Assert.Null(await service.GetRecipeByIdAsync(recipeOfB.Id, HouseA, "userA"));
            Assert.NotNull(await service.GetRecipeByIdAsync(recipeOfB.Id, HouseB, "userB"));
        }

        [Fact]
        public async Task GetRecipeById_GlobalRecipe_IsReadableByAnyHouse()
        {
            var (db, service, _, globalRecipe) = await SeedAsync();
            using var _ = db;

            Assert.NotNull(await service.GetRecipeByIdAsync(globalRecipe.Id, HouseA, "userA"));
            Assert.NotNull(await service.GetRecipeByIdAsync(globalRecipe.Id, HouseB, "userB"));
        }

        // ---------- Recetas: escritura ----------

        [Fact]
        public async Task UpdateRecipe_RecipeOfAnotherHouse_IsRejectedAndNotModified()
        {
            var (db, service, recipeOfB, _) = await SeedAsync();
            using var _ = db;

            var result = await service.UpdateRecipeAsync(recipeOfB.Id, HouseA, "userA",
                new UpdateRecipeDto(Title: "Hackeada por A", Subtitle: null, Description: null, Servings: null, TotalTimeMinutes: null, Difficulty: null, CaloriesKcal: null, ImageUrl: null, Steps: null, Ingredients: null));

            Assert.Null(result);
            Assert.Equal("Receta secreta de B", (await db.Recipes.FindAsync(recipeOfB.Id))!.Title);
        }

        [Fact]
        public async Task UpdateRecipe_GlobalRecipe_IsReadOnlyForEveryHouse()
        {
            var (db, service, _, globalRecipe) = await SeedAsync();
            using var _ = db;

            var result = await service.UpdateRecipeAsync(globalRecipe.Id, HouseA, "userA",
                new UpdateRecipeDto(Title: "Global alterada", Subtitle: null, Description: null, Servings: null, TotalTimeMinutes: null, Difficulty: null, CaloriesKcal: null, ImageUrl: null, Steps: null, Ingredients: null));

            Assert.Null(result);
            Assert.Equal("Receta global del sistema", (await db.Recipes.FindAsync(globalRecipe.Id))!.Title);
        }

        [Fact]
        public async Task UpdateRecipe_OwnRecipe_StillWorks()
        {
            var (db, service, recipeOfB, _) = await SeedAsync();
            using var _ = db;

            var result = await service.UpdateRecipeAsync(recipeOfB.Id, HouseB, "userB",
                new UpdateRecipeDto(Title: "Titulo nuevo", Subtitle: null, Description: null, Servings: null, TotalTimeMinutes: null, Difficulty: null, CaloriesKcal: null, ImageUrl: null, Steps: null, Ingredients: null));

            Assert.NotNull(result);
            Assert.Equal("Titulo nuevo", result!.Title);
        }

        // ---------- Recetas: favoritos y cocinado ----------

        [Fact]
        public async Task ToggleFavorite_RecipeOfAnotherHouse_ThrowsNotFoundAndStoresNothing()
        {
            var (db, service, recipeOfB, _) = await SeedAsync();
            using var _ = db;

            await Assert.ThrowsAsync<KeyNotFoundException>(() => service.ToggleFavoriteAsync(recipeOfB.Id, HouseA, "userA"));
            Assert.Empty(db.RecipeFavorites);
        }

        [Fact]
        public async Task CompleteCooking_RecipeOfAnotherHouse_ThrowsNotFound()
        {
            var (db, service, recipeOfB, _) = await SeedAsync();
            using var _ = db;

            await Assert.ThrowsAsync<KeyNotFoundException>(() =>
                service.CompleteCookingAsync(recipeOfB.Id, HouseA, "userA", new CompleteCookingRequestDto(1)));
        }

        // ---------- Delta ----------

        [Fact]
        public async Task Delta_RecipeOfAnotherHouse_ThrowsNotFound()
        {
            var (db, _, recipeOfB, _) = await SeedAsync();
            using var _ = db;
            var deltaService = new DeltaService(new RecipeRepository(db), new InventoryRepository(db), new ShoppingListRepository(db));

            await Assert.ThrowsAsync<KeyNotFoundException>(() => deltaService.CalculateDeltaAsync(HouseA, recipeOfB.Id));
        }

        [Fact]
        public async Task RecipeDelta_RecipeOfAnotherHouse_ThrowsNotFound()
        {
            var (db, _, recipeOfB, _) = await SeedAsync();
            using var _ = db;
            var deltaService = new RecipeDeltaService(new RecipeRepository(db), new InventoryRepository(db), new ShoppingListRepository(db));

            await Assert.ThrowsAsync<KeyNotFoundException>(() => deltaService.CalculateDeltaAsync(HouseA, recipeOfB.Id));
        }

        // ---------- Controladores: la pertenencia se valida en BD, no en el token ----------

        private static void Authenticate(ControllerBase controller, string userId, params Guid[] staleTokenHouseClaims)
        {
            var claims = new List<Claim> { new(ClaimTypes.NameIdentifier, userId) };
            claims.AddRange(staleTokenHouseClaims.Select(h => new Claim("house_id", h.ToString())));
            controller.ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity(claims, "test")) }
            };
        }

        private static RecipesController BuildRecipesController(IHouseRepository houseRepo)
        {
            var recipeService = new Mock<IRecipeService>();
            recipeService.Setup(s => s.GetRecipesAsync(It.IsAny<Guid>(), It.IsAny<string?>()))
                .ReturnsAsync(new List<RecipeDto>());
            return new RecipesController(
                recipeService.Object,
                new Mock<IGeminiRecipeService>().Object,
                new Mock<IInventoryRepository>().Object,
                new Mock<IHouseSocialService>().Object,
                new Mock<IUserRepository>().Object,
                houseRepo);
        }

        [Fact]
        public async Task RecipesController_UserJoinedHouseAfterLogin_HasAccessEvenWithoutTokenClaim()
        {
            var houseRepo = new Mock<IHouseRepository>();
            houseRepo.Setup(h => h.IsUserInHouseAsync("nuevo", HouseA)).ReturnsAsync(true);
            var controller = BuildRecipesController(houseRepo.Object);
            Authenticate(controller, "nuevo"); // el token NO trae house_id (se unió después de iniciar sesión)

            var result = await controller.GetRecipes(HouseA);

            Assert.IsType<OkObjectResult>(result.Result);
        }

        [Fact]
        public async Task RecipesController_StaleTokenClaimDoesNotGrantAccess()
        {
            var houseRepo = new Mock<IHouseRepository>();
            houseRepo.Setup(h => h.IsUserInHouseAsync("expulsado", HouseA)).ReturnsAsync(false);
            var controller = BuildRecipesController(houseRepo.Object);
            Authenticate(controller, "expulsado", HouseA); // el token aún lleva el hogar, la BD ya no

            var result = await controller.GetRecipes(HouseA);

            Assert.IsType<ForbidResult>(result.Result);
        }

        [Fact]
        public async Task DeltaController_NonMember_IsForbidden()
        {
            var houseRepo = new Mock<IHouseRepository>();
            houseRepo.Setup(h => h.IsUserInHouseAsync("intruso", HouseA)).ReturnsAsync(false);
            var controller = new DeltaController(
                new Mock<IDeltaService>().Object,
                new Mock<Microsoft.AspNetCore.SignalR.IHubContext<Kitchy.API.Hubs.KitchyHub, Kitchy.API.Hubs.IKitchyClient>>().Object,
                houseRepo.Object);
            Authenticate(controller, "intruso", HouseA);

            var result = await controller.CalculateDelta(HouseA, Guid.NewGuid());

            Assert.IsType<ForbidResult>(result.Result);
        }

        // ---------- Alta de usuarios: sin hogar demo compartido ----------

        private static (KitchyDbContext db, AuthService auth) BuildAuth()
        {
            var db = NewDb();
            var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
            {
                { "Jwt:Key", "kitchy-tests-only-signing-key-0123456789abcdef" }
            }).Build();
            return (db, new AuthService(new UserRepository(db), new HouseRepository(db), config));
        }

        [Fact]
        public async Task Register_NewUser_StartsWithoutAnyHouse()
        {
            var (db, auth) = BuildAuth();
            using var _ = db;
            var demoHouse = Guid.Parse("a0000000-0000-0000-0000-000000000001");
            db.Houses.Add(new House { Id = demoHouse, Name = "Piso Ciudad Jardín", InviteCode = "UCO2026" });
            await db.SaveChangesAsync();

            var response = await auth.RegisterAsync(new RegisterRequest("nuevo1@uco.es", "ClaveSegura123!", "Nuevo Uno"));

            Assert.Null(response.DefaultHouseId);
            Assert.Empty(db.UserHouses.Where(uh => uh.UserId == response.UserId));
        }

        [Fact]
        public async Task Login_UserWithoutHouses_IsNotAutoJoinedToDemoHouse()
        {
            var (db, auth) = BuildAuth();
            using var _ = db;
            var demoHouse = Guid.Parse("a0000000-0000-0000-0000-000000000001");
            db.Houses.Add(new House { Id = demoHouse, Name = "Piso Ciudad Jardín", InviteCode = "UCO2026" });
            await db.SaveChangesAsync();
            var reg = await auth.RegisterAsync(new RegisterRequest("nuevo2@uco.es", "ClaveSegura123!", "Nuevo Dos"));

            var login = await auth.AuthenticateAsync(new LoginRequest("nuevo2@uco.es", "ClaveSegura123!"));

            Assert.Null(login.DefaultHouseId);
            Assert.Empty(db.UserHouses.Where(uh => uh.UserId == reg.UserId));
        }

        [Fact]
        public async Task Login_UserWithHouse_ReturnsItAsDefault()
        {
            var (db, auth) = BuildAuth();
            using var _ = db;
            var reg = await auth.RegisterAsync(new RegisterRequest("conhogar@uco.es", "ClaveSegura123!", "Con Hogar"));
            db.Houses.Add(new House { Id = HouseA, Name = "Casa A", InviteCode = "AAAAAA" });
            db.UserHouses.Add(new UserHouse { HouseId = HouseA, UserId = reg.UserId, Role = "Admin" });
            await db.SaveChangesAsync();

            var login = await auth.AuthenticateAsync(new LoginRequest("conhogar@uco.es", "ClaveSegura123!"));

            Assert.Equal(HouseA, login.DefaultHouseId);
        }
    }
}
