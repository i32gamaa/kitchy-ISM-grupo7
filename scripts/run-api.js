/**
 * Arranca la API (`dotnet run`) desde cualquier terminal, también la integrada de VS Code.
 *
 * Por qué: la extensión C# Dev Kit de VS Code define en sus terminales las variables
 * CustomAfterMicrosoftCommonTargets / CSDEVKIT_PROJECTDATA_TASKS_ASSEMBLY, que hacen que MSBuild cargue una tarea
 * compilada para .NET 10 y falle con MSB4062 ("System.Runtime 10.0.0.0") al compilar con el SDK 8. Se quitan (las de Dev Kit) solo para este
 * proceso; las demás variables y el SDK se dejan como están.
 */
const { spawn } = require('child_process');
const path = require('path');

const env = { ...process.env };
for (const key of Object.keys(env)) {
  const fromDevKit =
    /^CSDEVKIT_/i.test(key) ||
    /ProjectData/i.test(key) ||
    (/^Custom(After|Before)Microsoft/i.test(key) &&
      /ms-dotnettools/i.test(env[key] || ''));
  if (fromDevKit) delete env[key];
}

const apiDir = path.join(__dirname, '..', 'backend', 'Kitchy.API');
const child = spawn('dotnet', ['run', ...process.argv.slice(2)], {
  cwd: apiDir,
  env,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
child.on('exit', code => process.exit(code ?? 0));
