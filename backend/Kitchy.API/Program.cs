using System;
using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Builder;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Kitchy.API.Hubs;
using Kitchy.Core.Interfaces;
using Kitchy.Infrastructure.Data;
using Kitchy.Infrastructure.Repositories;
using Kitchy.Services.Implementations;
using Kitchy.Services.Interfaces;

var builder = WebApplication.CreateBuilder(args);

// 1. Database Configuration
var postgresConn = builder.Configuration.GetConnectionString("PostgreSQL");
var sqliteConn = builder.Configuration.GetConnectionString("SQLite") ?? "Data Source=kitchy_local.db";

// Use SQLite/In-Memory with PostgreSQL readiness
builder.Services.AddDbContext<KitchyDbContext>(options =>
{
    // If PG host is configured and reachable in production:
    if (!string.IsNullOrEmpty(postgresConn) && !postgresConn.Contains("YourPasswordHere"))
    {
        options.UseNpgsql(postgresConn);
    }
    else
    {
        options.UseSqlite(sqliteConn);
    }
});

// 2. Dependency Injection: Repositories
builder.Services.AddScoped<IInventoryRepository, InventoryRepository>();
builder.Services.AddScoped<IShoppingListRepository, ShoppingListRepository>();
builder.Services.AddScoped<IRecipeRepository, RecipeRepository>();
builder.Services.AddScoped<IHouseRepository, HouseRepository>();
builder.Services.AddScoped<IMasterProductRepository, MasterProductRepository>();
builder.Services.AddScoped<IPriceHistoryRepository, PriceHistoryRepository>();
builder.Services.AddScoped<IUserRepository, UserRepository>();
builder.Services.AddScoped<IHouseMessageRepository, HouseMessageRepository>();

// 3. Dependency Injection: Services
builder.Services.AddHttpClient();
builder.Services.AddScoped<IInventoryService, InventoryService>();
builder.Services.AddScoped<IShoppingListService, ShoppingListService>();
builder.Services.AddScoped<IDeltaService, DeltaService>();
builder.Services.AddScoped<IRecipeDeltaService, RecipeDeltaService>();
builder.Services.AddScoped<IRecipeService, RecipeService>();
builder.Services.AddScoped<IGeminiRecipeService, GeminiRecipeService>();
builder.Services.AddScoped<IOcrService, OcrService>();
builder.Services.AddScoped<IOpenFoodFactsService, OpenFoodFactsService>();
builder.Services.AddScoped<IImageMatchingService, ImageMatchingService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IUserService, UserService>();
builder.Services.AddScoped<IHouseSocialService, HouseSocialService>();
builder.Services.AddScoped<IHouseCollaborationNotifier, HouseCollaborationNotifier>();
builder.Services.AddSingleton<IAppUpdateService, AppUpdateService>();

// 4. SignalR Realtime Hub
builder.Services.AddSignalR();

// 5. JWT Authentication & Cybersecurity By Design (RNF5)
// Fail-fast: la API no arranca sin una clave JWT válida fuera del repositorio.
var jwtKey = AuthService.ResolveSigningKey(builder.Configuration);
var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "KitchyApi";
var jwtAudience = builder.Configuration["Jwt:Audience"] ?? "KitchyMobileClient";

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        ValidIssuer = jwtIssuer,
        ValidAudience = jwtAudience,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey))
    };

    // Allow JWT in SignalR WebSocket handshake
    options.Events = new JwtBearerEvents
    {
        OnMessageReceived = context =>
        {
            var accessToken = context.Request.Query["access_token"];
            var path = context.HttpContext.Request.Path;
            if (!string.IsNullOrEmpty(accessToken) && (path.StartsWithSegments("/hubs/kitchy") || path.StartsWithSegments("/hubs/house-collaboration")))
            {
                context.Token = accessToken;
            }
            return System.Threading.Tasks.Task.CompletedTask;
        }
    };
});

builder.Services.AddAuthorization();
builder.Services.AddControllers();

// 6. CORS Policy for React Native Mobile App
builder.Services.AddCors(options =>
{
    // La app móvil nativa no envía cabecera Origin, así que no necesita CORS. Solo se admiten los orígenes
    // web listados en Cors:AllowedOrigins (p. ej. un panel web); en desarrollo se permite cualquiera.
    var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? Array.Empty<string>();
    options.AddPolicy("KitchyCors", policy =>
    {
        if (builder.Environment.IsDevelopment())
        {
            policy.SetIsOriginAllowed(_ => true).AllowAnyMethod().AllowAnyHeader().AllowCredentials();
        }
        else if (allowedOrigins.Length > 0)
        {
            policy.WithOrigins(allowedOrigins).AllowAnyMethod().AllowAnyHeader().AllowCredentials();
        }
    });
});

// 6b. Rate limiting contra fuerza bruta en login/registro (por IP)
var authPermitLimit = builder.Configuration.GetValue<int?>("RateLimiting:AuthPermitPerMinute") ?? 20;
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("auth", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = authPermitLimit,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
});

// 7. Swagger Documentation with JWT Bearer Support
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "Kitchy API - Cerebro N-Capas",
        Version = "v1",
        Description = "API REST de Kitchy para la gestión inteligente de inventario y recetario con fricción cero (UCO Grupo 7)"
    });

    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "JWT Authorization header using the Bearer scheme. Enter 'Bearer' [space] and your token.",
        Name = "Authorization",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.ApiKey,
        Scheme = "Bearer"
    });

    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

// Seed Database automatically on startup
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<KitchyDbContext>();
    // Los datos y cuentas de demostración (contraseña pública en el repo) solo se crean en desarrollo
    // o si se activa a propósito con Seed:DemoData=true; en producción no existen.
    var seedDemo = app.Environment.IsDevelopment() || builder.Configuration.GetValue<bool>("Seed:DemoData");
    await DataSeeder.SeedAsync(db, seedDemo);

    if (!seedDemo)
    {
        var insecure = await DataSeeder.FindDemoAccountsWithDefaultPasswordAsync(db);
        if (insecure.Length > 0)
        {
            scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger("Startup").LogWarning(
                "SEGURIDAD: {Count} cuenta(s) de demostración conservan la contraseña pública del repositorio: {Accounts}. Cámbiala o elimínalas.",
                insecure.Length, string.Join(", ", insecure));
        }
    }
}

// Swagger solo en desarrollo (o si se activa explícitamente con Swagger:Enabled=true)
if (app.Environment.IsDevelopment() || builder.Configuration.GetValue<bool>("Swagger:Enabled"))
{
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "Kitchy API v1");
    });
}

// Redirect root / directly to Swagger UI
if (app.Environment.IsDevelopment() || builder.Configuration.GetValue<bool>("Swagger:Enabled"))
{
    app.MapGet("/", () => Results.Redirect("/swagger"));
}

// Detrás de un proxy inverso (Render, etc.) todas las peticiones llegan desde la IP del proxy. Sin esto el límite de
// intentos de login/registro (por IP) se compartiría entre TODOS los usuarios y una clase entera registrándose a la vez
// recibiría 429. Se confía en la cabecera X-Forwarded-For porque la API solo es accesible a través del proxy del host.
app.UseForwardedHeaders(new Microsoft.AspNetCore.Builder.ForwardedHeadersOptions
{
    ForwardedHeaders = Microsoft.AspNetCore.HttpOverrides.ForwardedHeaders.XForwardedFor
                       | Microsoft.AspNetCore.HttpOverrides.ForwardedHeaders.XForwardedProto,
    KnownNetworks = { },
    KnownProxies = { }
});

app.UseRouting();
app.UseCors("KitchyCors");
app.UseRateLimiter();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHub<KitchyHub>("/hubs/kitchy");
app.MapHub<HouseCollaborationHub>("/hubs/house-collaboration");

app.Run();

// Required for WebApplicationFactory in tests
public partial class Program { }
