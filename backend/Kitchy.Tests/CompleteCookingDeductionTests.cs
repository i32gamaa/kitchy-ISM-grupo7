using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Moq;
using Xunit;
using Kitchy.Core.DTOs;
using Kitchy.Core.Interfaces;
using Kitchy.Core.Models;
using Kitchy.Services.Implementations;

namespace Kitchy.Tests
{
    /// <summary>Descuento de inventario al terminar una receta: coincidencia por palabras y conversión de unidades.</summary>
    public class CompleteCookingDeductionTests
    {
        private static readonly Guid House = Guid.NewGuid();

        private static async Task<(Mock<IInventoryRepository> inv, CompleteCookingResultDto result)> RunAsync(
            List<RecipeIngredient> ingredients, List<InventoryItem> stock, decimal multiplier = 1)
        {
            var recipe = new Recipe { Id = Guid.NewGuid(), HouseId = House, Title = "Test", Ingredients = ingredients };
            var recipes = new Mock<IRecipeRepository>();
            recipes.Setup(r => r.GetByIdAsync(recipe.Id)).ReturnsAsync(recipe);
            var inv = new Mock<IInventoryRepository>();
            inv.Setup(i => i.GetByHouseAsync(House)).ReturnsAsync(stock);
            var service = new RecipeService(recipes.Object, inv.Object, null!, null!);
            var result = await service.CompleteCookingAsync(recipe.Id, House, "u1", new CompleteCookingRequestDto(multiplier));
            return (inv, result);
        }

        private static InventoryItem Item(string name, decimal qty, string unit) =>
            new() { Id = Guid.NewGuid(), HouseId = House, Name = name, Quantity = qty, Unit = unit };

        private static RecipeIngredient Ing(string name, decimal qty, string unit) =>
            new() { Name = name, Quantity = qty, Unit = unit };

        [Fact]
        public async Task Salt_DoesNotMatch_Salmon()
        {
            var salmon = Item("Salmón", 400, "g");
            var (inv, result) = await RunAsync(new() { Ing("Sal", 5, "g") }, new() { salmon });

            Assert.Equal(0, result.ItemsDeductedCount);
            Assert.Equal(400, salmon.Quantity);
            inv.Verify(i => i.UpdateAsync(It.IsAny<InventoryItem>()), Times.Never);
        }

        [Fact]
        public async Task Match_IgnoresAccentsAndCase()
        {
            var tomate = Item("TOMATE", 10, "ud");
            var (_, result) = await RunAsync(new() { Ing("tomaté", 2, "ud") }, new() { tomate });

            Assert.Equal(1, result.ItemsDeductedCount);
            Assert.Equal(8, tomate.Quantity);
        }

        [Fact]
        public async Task Match_ByWholeWords_PolloMatchesPechugaDePollo()
        {
            var pollo = Item("Pechuga de pollo", 500, "g");
            var (_, result) = await RunAsync(new() { Ing("Pollo", 200, "g") }, new() { pollo });

            Assert.Equal(1, result.ItemsDeductedCount);
            Assert.Equal(300, pollo.Quantity);
        }

        [Fact]
        public async Task Units_AreConverted_GramsToKilos()
        {
            var arroz = Item("Arroz", 1, "kg");
            var (_, result) = await RunAsync(new() { Ing("Arroz", 250, "g") }, new() { arroz });

            Assert.Equal(1, result.ItemsDeductedCount);
            Assert.Equal(0.75m, arroz.Quantity);
        }

        [Fact]
        public async Task IncompatibleUnits_AreNotDeducted_AndReported()
        {
            var huevos = Item("Huevos", 6, "ud");
            var (inv, result) = await RunAsync(new() { Ing("Huevos", 100, "g") }, new() { huevos });

            Assert.Equal(0, result.ItemsDeductedCount);
            Assert.Equal(6, huevos.Quantity);
            Assert.Contains(result.DeductedItemsSummary, s => s.Contains("no descontado"));
            inv.Verify(i => i.UpdateAsync(It.IsAny<InventoryItem>()), Times.Never);
        }

        [Fact]
        public async Task Multiplier_ScalesDeduction()
        {
            var leche = Item("Leche", 2, "l");
            var (_, result) = await RunAsync(new() { Ing("Leche", 250, "ml") }, new() { leche }, multiplier: 2);

            Assert.Equal(1, result.ItemsDeductedCount);
            Assert.Equal(1.5m, leche.Quantity);
        }

        [Fact]
        public async Task FractionalMultiplier_HalvesTheRecipe()
        {
            var arroz = Item("Arroz", 1000, "g");
            var (_, result) = await RunAsync(new() { Ing("Arroz", 200, "g") }, new() { arroz }, multiplier: 0.5m);

            Assert.Equal(1, result.ItemsDeductedCount);
            Assert.Equal(900, arroz.Quantity);
        }

        [Fact]
        public async Task AbsurdMultiplier_IsClamped()
        {
            var arroz = Item("Arroz", 100000, "g");
            await RunAsync(new() { Ing("Arroz", 100, "g") }, new() { arroz }, multiplier: 1000m);

            Assert.Equal(100000 - 100 * 50, arroz.Quantity);
        }

        [Fact]
        public async Task CookRecipe_WithClientIngredients_DeductsWithoutServerRecipe()
        {
            // Receta creada en el móvil (id local): el servidor no la tiene, solo recibe sus ingredientes
            var huevos = Item("Huevos", 6, "ud");
            var pollo = Item("Pechuga de pollo", 1, "kg");
            var inv = new Mock<IInventoryRepository>();
            inv.Setup(i => i.GetByHouseAsync(House)).ReturnsAsync(new List<InventoryItem> { huevos, pollo });
            var service = new RecipeService(new Mock<IRecipeRepository>().Object, inv.Object, null!, null!);

            var result = await service.CookRecipeAsync(House, "u1", new CookRecipeRequestDto(
                "Tortilla Prueba1", 0.5m,
                new List<CookIngredientDto> { new("Huevos", 2, "ud"), new("Pechuga de pollo", 300, "g") }));

            Assert.Equal("Tortilla Prueba1", result.RecipeTitle);
            Assert.Equal(2, result.ItemsDeductedCount);
            Assert.Equal(5, huevos.Quantity);          // 6 - 2 * 0,5
            Assert.Equal(0.85m, pollo.Quantity);       // 1 kg - 300 g * 0,5
        }

        [Fact]
        public async Task CookRecipe_IgnoresInvalidIngredients()
        {
            var huevos = Item("Huevos", 6, "ud");
            var inv = new Mock<IInventoryRepository>();
            inv.Setup(i => i.GetByHouseAsync(House)).ReturnsAsync(new List<InventoryItem> { huevos });
            var service = new RecipeService(new Mock<IRecipeRepository>().Object, inv.Object, null!, null!);

            var result = await service.CookRecipeAsync(House, "u1", new CookRecipeRequestDto(
                "  ", 1m,
                new List<CookIngredientDto> { new("", 5, "ud"), new("Huevos", -3, "ud"), new("Huevos", 1, "ud") }));

            Assert.Equal("Receta", result.RecipeTitle);
            Assert.Equal(1, result.ItemsDeductedCount);
            Assert.Equal(5, huevos.Quantity);
        }
    }
}
