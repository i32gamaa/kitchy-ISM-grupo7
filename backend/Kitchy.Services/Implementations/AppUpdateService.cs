using System.Globalization;
using Kitchy.Core.DTOs;
using Kitchy.Services.Interfaces;
using Microsoft.Extensions.Configuration;

namespace Kitchy.Services.Implementations
{
    /// <summary>
    /// Publica qué versión de la app es la vigente. La app instalada la consulta al abrirse y, si su versión es menor
    /// que la mínima admitida, obliga a actualizar. Los valores salen de la configuración (AppUpdate:*) para poder
    /// publicar una versión nueva cambiando solo variables de entorno, sin tocar código.
    /// </summary>
    public class AppUpdateService : IAppUpdateService
    {
        private readonly IConfiguration _config;

        public AppUpdateService(IConfiguration config)
        {
            _config = config;
        }

        public AppVersionDto GetVersionInfo()
        {
            var latest = ReadInt("AppUpdate:LatestVersionCode") ?? 1;

            // Por defecto la mínima admitida es la última: cualquier versión nueva obliga a actualizar. Se puede
            // bajar expresamente (p. ej. para una mejora opcional) configurando MinSupportedVersionCode.
            var min = ReadInt("AppUpdate:MinSupportedVersionCode") ?? latest;
            if (min > latest) min = latest;

            return new AppVersionDto(
                latest,
                min,
                _config["AppUpdate:VersionName"],
                _config["AppUpdate:DownloadUrl"] ?? string.Empty,
                _config["AppUpdate:Notes"]);
        }

        private int? ReadInt(string key)
        {
            return int.TryParse(_config[key], NumberStyles.Integer, CultureInfo.InvariantCulture, out var value)
                ? value
                : null;
        }
    }
}
