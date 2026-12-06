using System;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Http.Json;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace Kitchy.Tests
{
    /// <summary>
    /// Detrás de un proxy inverso (Render y similares) todas las peticiones llegan desde la IP del proxy. Estos tests
    /// comprueban que la API toma la IP real de X-Forwarded-For para el límite de intentos de login: si no, una clase
    /// entera registrándose a la vez compartiría un único contador y recibiría 429.
    /// </summary>
    // Estos tests arrancan la API completa y usan variables de entorno: no pueden ejecutarse en paralelo entre sí
    [Collection("ApiHostEnv")]
    public class ReverseProxyRateLimitTests : IDisposable
    {
        private readonly string _dbPath = Path.Combine(Path.GetTempPath(), $"kitchy_rl_{Guid.NewGuid():N}.db");
        private readonly string?[] _previous;
        private static readonly string[] Vars =
        {
            "Jwt__Key", "ConnectionStrings__SQLite", "ConnectionStrings__PostgreSQL", "RateLimiting__AuthPermitPerMinute"
        };

        public ReverseProxyRateLimitTests()
        {
            _previous = new string?[Vars.Length];
            for (var i = 0; i < Vars.Length; i++) _previous[i] = Environment.GetEnvironmentVariable(Vars[i]);

            // Variables de entorno (y no user-secrets) para que la prueba nunca llegue a la base de datos real.
            Environment.SetEnvironmentVariable("Jwt__Key", new string('k', 64));
            Environment.SetEnvironmentVariable("ConnectionStrings__SQLite", $"Data Source={_dbPath}");
            Environment.SetEnvironmentVariable("ConnectionStrings__PostgreSQL", "");
            Environment.SetEnvironmentVariable("RateLimiting__AuthPermitPerMinute", "3");
        }

        public void Dispose()
        {
            for (var i = 0; i < Vars.Length; i++) Environment.SetEnvironmentVariable(Vars[i], _previous[i]);
            try { File.Delete(_dbPath); } catch { /* el archivo temporal puede seguir bloqueado; no afecta */ }
        }

        private static async Task<HttpStatusCode> LoginFrom(HttpClient client, string forwardedFor)
        {
            var request = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login")
            {
                Content = JsonContent.Create(new { email = "nadie@uco.es", password = "incorrecta" })
            };
            request.Headers.Add("X-Forwarded-For", forwardedFor);
            return (await client.SendAsync(request)).StatusCode;
        }

        [Fact]
        public async Task RateLimit_CuentaCadaIpRealPorSeparadoDetrasDeUnProxy()
        {
            await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b => b.UseEnvironment("Testing"));
            var client = factory.CreateClient();

            // La primera IP agota su cupo (3 intentos por minuto en esta prueba)...
            for (var i = 0; i < 3; i++)
            {
                Assert.Equal(HttpStatusCode.Unauthorized, await LoginFrom(client, "203.0.113.10"));
            }
            Assert.Equal(HttpStatusCode.TooManyRequests, await LoginFrom(client, "203.0.113.10"));

            // ...pero otra persona detrás del mismo proxy sigue pudiendo intentarlo.
            Assert.Equal(HttpStatusCode.Unauthorized, await LoginFrom(client, "203.0.113.20"));
        }
    }
}
