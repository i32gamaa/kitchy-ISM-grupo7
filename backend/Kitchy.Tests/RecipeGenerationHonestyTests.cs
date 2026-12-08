using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;
using Kitchy.Core.Models;
using Kitchy.Services.Implementations;

namespace Kitchy.Tests
{
    /// <summary>
    /// El generador de recetas devolvía siempre lo mismo (p. ej. pasta con tomate aunque el usuario no tuviera
    /// ni pasta ni tomate). Estas pruebas fijan que solo se proponen platos con lo disponible o pedido.
    /// </summary>
    public class RecipeGenerationHonestyTests
    {
        private readonly Guid _houseId = Guid.NewGuid();
        private const string UserId = "tester";

        private static InventoryItem Item(Guid houseId, string name, decimal qty, string unit) => new()
        {
            HouseId = houseId,
            Name = name,
            Quantity = qty,
            Unit = unit,
            ExpirationDate = DateTime.UtcNow.AddDays(10)
        };

        private static GeminiRecipeService NoKeyService() =>
            new(new HttpClient(), new ConfigurationBuilder().AddInMemoryCollection().Build(), NullLogger<GeminiRecipeService>.Instance);

        [Fact]
        public async Task SinPastaNiTomate_NuncaProponePasta()
        {
            var pantry = new List<InventoryItem>
            {
                Item(_houseId, "Pechuga de pollo", 500, "g"),
                Item(_houseId, "Huevos L", 6, "ud"),
                Item(_houseId, "Patatas", 1, "kg")
            };

            var options = await NoKeyService().GenerateRecipeOptionsAsync(_houseId, UserId, pantry);

            Assert.DoesNotContain(options, r => r.Title.Contains("asta", StringComparison.OrdinalIgnoreCase));
        }

        [Fact]
        public async Task IngredienteElegidoSinReceta_NoRellenaConPlatosAjenos()
        {
            var pantry = new List<InventoryItem> { Item(_houseId, "Pechuga de pollo", 500, "g") };

            var options = await NoKeyService().GenerateRecipeOptionsAsync(
                _houseId, UserId, pantry, forcedIngredients: new List<string> { "Calabacín" });

            // Vacío: el cliente aplica su propio motor; lo que no se hace es devolver platos que ignoran lo elegido
            Assert.All(options, r => Assert.Contains(r.Ingredients, i => i.Name.Contains("alabac", StringComparison.OrdinalIgnoreCase)));
        }

        [Fact]
        public async Task AntojoDePasta_ProponePastaYMarcaLoQueFalta()
        {
            var pantry = new List<InventoryItem> { Item(_houseId, "Huevos L", 6, "ud") };

            var options = await NoKeyService().GenerateRecipeOptionsAsync(
                _houseId, UserId, pantry, cravingPrompt: "quiero pasta");

            var pasta = options.FirstOrDefault(r => r.Title.Contains("asta", StringComparison.OrdinalIgnoreCase));
            Assert.NotNull(pasta);
            Assert.Contains(pasta!.Ingredients, i => i.Status == "Faltante");
        }

        [Fact]
        public async Task ComparaUnidades_KilosContraGramos()
        {
            var enough = new List<InventoryItem>
            {
                Item(_houseId, "Pechuga de pollo", 1, "kg"),
                Item(_houseId, "Huevos L", 6, "ud"),
                Item(_houseId, "Tomate frito", 1, "kg")
            };
            var recipe = (await NoKeyService().GenerateRecipeOptionsAsync(_houseId, UserId, enough))
                .First(r => r.Title.Contains("Pollo con tomate"));
            var chicken = recipe.Ingredients.First(i => i.Name.Contains("pollo", StringComparison.OrdinalIgnoreCase));
            Assert.NotEqual("Faltante", chicken.Status);

            var short200 = new List<InventoryItem>
            {
                Item(_houseId, "Pechuga de pollo", 200, "g"),
                Item(_houseId, "Huevos L", 6, "ud")
            };
            var recipe2 = (await NoKeyService().GenerateRecipeOptionsAsync(_houseId, UserId, short200))
                .First(r => r.Title.Contains("Pollo con tomate"));
            var chicken2 = recipe2.Ingredients.First(i => i.Name.Contains("pollo", StringComparison.OrdinalIgnoreCase));
            Assert.Equal("Faltante", chicken2.Status);
            Assert.Equal(300m, chicken2.DeficitQuantity);
        }

        [Fact]
        public void NombresSeComparanPorPalabras_PanNoEsPanceta()
        {
            Assert.False(GeminiRecipeService.NamesOverlap("Panceta ahumada", "Pan"));
            Assert.False(GeminiRecipeService.NamesOverlap("Lechuga", "Leche"));
            Assert.True(GeminiRecipeService.NamesOverlap("Huevos L", "Huevos"));
            Assert.True(GeminiRecipeService.NamesOverlap("Mini Taquitos Jamon", "Jamón serrano"));
            // Una marca compartida no debe emparejar productos distintos
            Assert.False(GeminiRecipeService.NamesOverlap("Queso curado Hacendado", "Tomate frito Hacendado"));
        }

        [Fact]
        public void BasicosDeCocina_NoSeMarcanComoFaltantes()
        {
            Assert.True(GeminiRecipeService.IsStaple("Aceite de oliva"));
            Assert.True(GeminiRecipeService.IsStaple("Sal"));
            Assert.False(GeminiRecipeService.IsStaple("Aceitunas"));
            Assert.False(GeminiRecipeService.IsStaple("Harina de maíz con queso"));
        }

        private sealed class StubHandler : HttpMessageHandler
        {
            private readonly string _body;
            public StubHandler(string body) => _body = body;
            protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct) =>
                Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(_body, Encoding.UTF8, "application/json")
                });
        }

        private static string GeminiBody(params (string title, string ingredient)[] recipes)
        {
            var arr = recipes.Select(r => new
            {
                title = r.title,
                subtitle = "2 personas",
                description = "d",
                servings = 2,
                totalTimeMinutes = 15,
                difficulty = "Fácil",
                caloriesKcal = 400,
                ingredients = new[] { new { name = r.ingredient, quantity = 200, unit = "g" } },
                steps = new[] { new { step = 1, title = "Paso", text = "Cocinar", timeSeconds = 60, tip = "t" } }
            });
            var inner = JsonSerializer.Serialize(arr);
            return JsonSerializer.Serialize(new
            {
                candidates = new[] { new { content = new { parts = new[] { new { text = inner } } } } }
            });
        }

        private sealed class SlowFirstHandler : HttpMessageHandler
        {
            private readonly string _slowBody;
            private readonly string _fastBody;
            public SlowFirstHandler(string slowBody, string fastBody) { _slowBody = slowBody; _fastBody = fastBody; }
            protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
            {
                var slow = request.RequestUri!.AbsoluteUri.Contains("slow-model");
                if (slow) await Task.Delay(TimeSpan.FromSeconds(20), ct); // no llega a terminar: lo cancela el ganador
                return new HttpResponseMessage(HttpStatusCode.OK)
                {
                    Content = new StringContent(slow ? _slowBody : _fastBody, Encoding.UTF8, "application/json")
                };
            }
        }

        [Fact]
        public async Task Gemini_SiElPrimerModeloSeCuelga_GanaElSiguienteEnRelevo()
        {
            var slowBody = GeminiBody(("Receta lenta", "Pollo"));
            var fastBody = GeminiBody(("Receta rápida", "Pollo"));
            var config = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["Gemini:ApiKey"] = "test-key",
                    ["Gemini:Models:0"] = "slow-model",
                    ["Gemini:Models:1"] = "fast-model",
                    ["Gemini:HedgeSeconds"] = "0.3"
                })
                .Build();
            var service = new GeminiRecipeService(new HttpClient(new SlowFirstHandler(slowBody, fastBody)), config, NullLogger<GeminiRecipeService>.Instance);

            var sw = System.Diagnostics.Stopwatch.StartNew();
            var options = await service.GenerateRecipeOptionsAsync(
                _houseId, UserId, new List<InventoryItem> { Item(_houseId, "Pollo", 500, "g") });
            sw.Stop();

            Assert.Equal("Receta rápida", options.Single().Title);
            Assert.True(sw.Elapsed < TimeSpan.FromSeconds(5), $"Tardó {sw.Elapsed.TotalSeconds:F1}s: no esperó al modelo lento");
        }

        [Fact]
        public async Task Gemini_DescartaRepetidasYLasQueIgnoranLoElegido()
        {
            var body = GeminiBody(
                ("Pollo al limón", "Pechuga de pollo"),
                ("Pollo al limón", "Pechuga de pollo"),          // título repetido
                ("Pasta al pesto", "Espaguetis"),                 // no usa lo elegido
                ("Pollo a la plancha", "Pollo"));
            var config = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?> { ["Gemini:ApiKey"] = "test-key" })
                .Build();
            var service = new GeminiRecipeService(new HttpClient(new StubHandler(body)), config, NullLogger<GeminiRecipeService>.Instance);

            var options = await service.GenerateRecipeOptionsAsync(
                _houseId, UserId, new List<InventoryItem> { Item(_houseId, "Pollo", 500, "g") },
                forcedIngredients: new List<string> { "Pollo" });

            Assert.Equal(2, options.Count);
            Assert.Equal(options.Count, options.Select(o => o.Title).Distinct().Count());
            Assert.DoesNotContain(options, o => o.Title.Contains("pesto", StringComparison.OrdinalIgnoreCase));
        }
    }
}
