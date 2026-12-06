# Imagen de la API de Kitchy para desplegarla en un host (Render, Railway, Fly.io...).
# Contexto de construcción: la carpeta backend/.

FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY . .
RUN dotnet publish Kitchy.API/Kitchy.API.csproj -c Release -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish .

# El host indica el puerto en la variable PORT (Render usa 10000 por defecto). Se escucha en todas las interfaces.
# Los secretos (Jwt__Key y ConnectionStrings__PostgreSQL) se definen como variables de entorno en el panel del host.
ENV ASPNETCORE_ENVIRONMENT=Production
CMD ["sh", "-c", "ASPNETCORE_URLS=http://0.0.0.0:${PORT:-10000} exec dotnet Kitchy.API.dll"]
