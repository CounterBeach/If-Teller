import * as vscode from "vscode";
import * as path from "path";
import { exec } from "child_process";

let lastPlayAt = 0;

function escapeShellArg(p: string) {
  // простая защита от пробелов/кавычек
  return `"${p.replace(/"/g, '\\"')}"`;
}

function playSound(soundFile: string) {
  const platform = process.platform;

  // Важно: VS Code расширения не умеют играть звук “внутри себя”,
  // поэтому вызываем системную команду.
  let cmd: string | null = null;

  if (platform === "win32") {
    // PowerShell: проиграть WAV
    // (MP3 можно, но сложнее; WAV проще всего)
    cmd = `powershell -NoProfile -Command (New-Object Media.SoundPlayer ${escapeShellArg(
      soundFile
    )}).PlaySync();`;
  } else if (platform === "darwin") {
    // macOS
    cmd = `afplay ${escapeShellArg(soundFile)}`;
  } else {
    // Linux: пробуем paplay, если нет — aplay
    cmd = `bash -lc "command -v paplay >/dev/null 2>&1 && paplay ${escapeShellArg(
      soundFile
    )} || aplay ${escapeShellArg(soundFile)}"`;
  }

  if (!cmd) return;

  exec(cmd, (err) => {
    // молча игнорируем ошибки, чтобы не бесить пользователя всплывашками
    // но можно раскомментировать для дебага:
    // if (err) console.error(err);
  });
}

function getTextBeforeCursor(
  doc: vscode.TextDocument,
  pos: vscode.Position,
  maxChars = 50
) {
  const line = doc.lineAt(pos.line).text;
  const end = pos.character;
  const start = Math.max(0, end - maxChars);
  return line.slice(start, end);
}

export function activate(context: vscode.ExtensionContext) {
  vscode.window.showInformationMessage("ifff запущен");
  const config = vscode.workspace.getConfiguration();
  let enabled = config.get<boolean>("ifSound.enabled", true);
  let triggerPattern = config.get<string>("ifSound.triggerPattern", "\\bif\\s*\\($");
  let cooldownMs = config.get<number>("ifSound.cooldownMs", 250);
  let soundPathSetting = config.get<string>("ifSound.soundPath", "");

  const defaultSound = context.asAbsolutePath(path.join("sounds", "if.wav"));

  const reloadConfig = () => {
    const c = vscode.workspace.getConfiguration();
    enabled = c.get<boolean>("ifSound.enabled", true);
    triggerPattern = c.get<string>("ifSound.triggerPattern", "\\bif\\s*\\($");
    cooldownMs = c.get<number>("ifSound.cooldownMs", 250);
    soundPathSetting = c.get<string>("ifSound.soundPath", "");
  };

  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (
        e.affectsConfiguration("ifSound.enabled") ||
        e.affectsConfiguration("ifSound.soundPath") ||
        e.affectsConfiguration("ifSound.triggerPattern") ||
        e.affectsConfiguration("ifSound.cooldownMs")
      ) {
        reloadConfig();
      }
    })
  );

  const onChange = vscode.workspace.onDidChangeTextDocument((event) => {
    if (!enabled) return;
    if (!event.contentChanges.length) return;

    const editor = vscode.window.activeTextEditor;
    if (!editor) return;
    if (editor.document.uri.toString() !== event.document.uri.toString()) return;

    // Берём последнюю правку (обычно это то, что ты только что ввёл)
    const change = event.contentChanges[event.contentChanges.length - 1];

    // Реагируем только на "ввод", а не на удаление
    if (!change.text || change.text.length === 0) return;

    const now = Date.now();
    if (now - lastPlayAt < cooldownMs) return;

    // Проверяем текст прямо перед курсором
    const lineText = event.document.lineAt(change.range.start.line).text;
    const end = change.range.start.character + change.text.length;
    const before = lineText.slice(Math.max(0, end - 60), end);


    let re: RegExp;
    try {
      re = new RegExp(triggerPattern);
    } catch {
      // если пользователь сломал regex в настройках
      re = /\bif\s$/;
    }

    // Триггер: по умолчанию \bif\s*\($  => "if(" или "if ("
    if (re.test(before)) {
      const soundFile = soundPathSetting && soundPathSetting.trim().length > 0
        ? soundPathSetting.trim()
        : defaultSound;

      lastPlayAt = now;
      playSound(soundFile);
    }
  });

  context.subscriptions.push(onChange);
}

export function deactivate() {}
