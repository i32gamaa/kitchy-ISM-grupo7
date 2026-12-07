using System;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Xunit;
using Kitchy.Infrastructure.Data;

namespace Kitchy.Tests
{
    /// <summary>
    /// Las cuentas de demostración llevan una contraseña pública (está en el repositorio): en producción
    /// no deben crearse nunca. Estos tests fijan ese comportamiento.
    /// </summary>
    public class DemoSeedSecurityTests
    {
        private static KitchyDbContext NewDb() =>
            new(new DbContextOptionsBuilder<KitchyDbContext>()
                .UseInMemoryDatabase(Guid.NewGuid().ToString())
                .Options);

        [Fact]
        public async Task SeedAsync_PorDefecto_NoCreaCuentasNiCasaDeDemostracion()
        {
            using var db = NewDb();

            await DataSeeder.SeedAsync(db);

            Assert.Empty(db.Users);
            Assert.Empty(db.Houses);
        }

        [Fact]
        public async Task SeedAsync_ConDemoActivado_CreaLasCuentasDeDemostracion()
        {
            using var db = NewDb();

            await DataSeeder.SeedAsync(db, seedDemoData: true);

            Assert.Equal(3, await db.Users.CountAsync());
        }

        [Fact]
        public async Task Detector_EncuentraCuentasConLaContrasenaPublica()
        {
            using var db = NewDb();
            await DataSeeder.SeedAsync(db, seedDemoData: true);

            var insecure = await DataSeeder.FindDemoAccountsWithDefaultPasswordAsync(db);

            Assert.Equal(3, insecure.Length);
        }

        [Fact]
        public async Task Detector_IgnoraLasCuentasQueYaCambiaronLaContrasena()
        {
            using var db = NewDb();
            await DataSeeder.SeedAsync(db, seedDemoData: true);
            foreach (var u in db.Users)
                u.PasswordHash = BCrypt.Net.BCrypt.HashPassword("UnaClaveNuevaYSegura1!");
            await db.SaveChangesAsync();

            var insecure = await DataSeeder.FindDemoAccountsWithDefaultPasswordAsync(db);

            Assert.Empty(insecure);
        }

        [Fact]
        public async Task EnableRowLevelSecurity_NoHaceNadaFueraDePostgres()
        {
            using var db = NewDb();

            // Con el proveedor en memoria no debe lanzar ni intentar ejecutar SQL
            await DataSeeder.EnableRowLevelSecurityAsync(db);
        }
    }
}
