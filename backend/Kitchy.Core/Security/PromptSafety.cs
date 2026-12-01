using System.Text;

namespace Kitchy.Core.Security
{
    /// <summary>
    /// Limpieza de texto de usuario antes de incrustarlo en un prompt de IA (mitiga prompt injection):
    /// sin saltos de línea ni caracteres de control (no pueden "cerrar" el bloque y abrir instrucciones nuevas),
    /// sin comillas ni comillas invertidas, espacios colapsados y longitud acotada.
    /// </summary>
    public static class PromptSafety
    {
        public static string Clean(string? input, int maxLength)
        {
            if (string.IsNullOrWhiteSpace(input)) return string.Empty;

            var sb = new StringBuilder(input.Length);
            var lastWasSpace = false;
            foreach (var c in input)
            {
                if (c == '"' || c == '`' || c == '“' || c == '”' || c == '{' || c == '}' || c == '[' || c == ']')
                {
                    continue;
                }
                var isSpaceLike = char.IsWhiteSpace(c) || char.IsControl(c);
                if (isSpaceLike)
                {
                    if (!lastWasSpace && sb.Length > 0) sb.Append(' ');
                    lastWasSpace = true;
                    continue;
                }
                sb.Append(c);
                lastWasSpace = false;
            }

            var result = sb.ToString().Trim();
            return result.Length > maxLength ? result.Substring(0, maxLength).TrimEnd() : result;
        }
    }
}
