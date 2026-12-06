using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Net.Http.Json;
using System.Threading.Tasks;
using Kitchy.Core.DTOs;
using Kitchy.Services.Implementations;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace Kitchy.Tests
{
    /// <summary>Actualización obligatoria de la app: versión publicada y endpoint anónimo que la expone.</summary>
    // Estos tests arrancan la API completa y usan variables de entorno: no pueden ejecutarse en paralelo entre sí
    [Collection("ApiHostEnv")]
    public class AppUpdateTests : IDisposable
    {
        private static IConfiguration Config(Dictionary<string, string?> values) =>
            new ConfigurationBuilder().AddInMemoryCollection(values).Build();

        [Fact]
        public void SinConfiguracion_LaVersionPorDefectoEsLaUno()
        {
            var info = new AppUpdateService(Config(new())).GetVersionInfo();
            Assert.Equal(1, info.LatestVersionCode);
            Assert.Equal(1, info.MinSupportedVersionCode);
            Assert.Equal(string.Empty, info.DownloadUrl);
        }

        [Fact]
        public void LaMinimaPorDefectoEsLaUltima_ParaForzarCualquierActualizacion()
        {
            var info = new AppUpdateService(Config(new()
            {
                ["AppUpdate:LatestVersionCode"] = "7",
                ["AppUpdate:DownloadUrl"] = "https://ejemplo.test/app.apk",
                ["AppUpdate:VersionName"] = "2.3"
            })).GetVersionInfo();

            Assert.Equal(7, info.LatestVersionCode);
            Assert.Equal(7, info.MinSupportedVersionCode);
            Assert.Equal("2.3", info.VersionName);
            Assert.Equal("https://ejemplo.test/app.apk", info.DownloadUrl);
        }

        [Fact]
        public void LaMinimaNuncaSuperaLaUltima()
        {
            var info = new AppUpdateService(Config(new()
            {
                ["AppUpdate:LatestVersionCode"] = "3",
                ["AppUpdate:MinSupportedVersionCode"] = "9"
            })).GetVersionInfo();
            Assert.Equal(3, info.MinSupportedVersionCode);
        }

        [Fact]
        public void LaMinimaPuedeBajarseParaUnaMejoraOpcional()
        {
            var info = new AppUpdateService(Config(new()
            {
                ["AppUpdate:LatestVersionCode"] = "5",
                ["AppUpdate:MinSupportedVersionCode"] = "4"
            })).GetVersionInfo();
            Assert.Equal(4, info.MinSupportedVersionCode);
        }

        [Fact]
        public void UnValorNoNumerico_SeIgnora()
        {
            var info = new AppUpdateService(Config(new() { ["AppUpdate:LatestVersionCode"] = "abc" })).GetVersionInfo();
            Assert.Equal(1, info.LatestVersionCode);
        }

        // --- Endpoint HTTP (anónimo: se consulta antes de iniciar sesión) ---
        private readonly string _dbPath = Path.Combine(Path.GetTempPath(), $"kitchy_upd_{Guid.NewGuid():N}.db");
        private readonly Dictionary<string, string?> _previous = new();

        private void SetEnv(string key, string value)
        {
            if (!_previous.ContainsKey(key)) _previous[key] = Environment.GetEnvironmentVariable(key);
            Environment.SetEnvironmentVariable(key, value);
        }

        public void Dispose()
        {
            foreach (var kv in _previous) Environment.SetEnvironmentVariable(kv.Key, kv.Value);
            try { File.Delete(_dbPath); } catch { /* archivo temporal: no afecta */ }
        }

        [Fact]
        public async Task GetVersion_EsAnonimoYDevuelveLaVersionConfigurada()
        {
            SetEnv("Jwt__Key", new string('k', 64));
            SetEnv("ConnectionStrings__SQLite", $"Data Source={_dbPath}");
            SetEnv("ConnectionStrings__PostgreSQL", "");
            SetEnv("AppUpdate__LatestVersionCode", "42");
            // appsettings.json ya fija una mínima; se sobrescribe para que el test no dependa de ese valor
            SetEnv("AppUpdate__MinSupportedVersionCode", "42");
            SetEnv("AppUpdate__DownloadUrl", "https://ejemplo.test/kitchy.apk");

            await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b => b.UseEnvironment("Testing"));
            var client = factory.CreateClient();

            var response = await client.GetAsync("/api/app/version"); // sin token
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);

            var info = await response.Content.ReadFromJsonAsync<AppVersionDto>();
            Assert.NotNull(info);
            Assert.Equal(42, info!.LatestVersionCode);
            Assert.Equal(42, info.MinSupportedVersionCode);
            Assert.Equal("https://ejemplo.test/kitchy.apk", info.DownloadUrl);
        }
    }
}
