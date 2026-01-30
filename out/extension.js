"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
const path = __importStar(require("path"));
const child_process_1 = require("child_process");
let lastPlayAt = 0;
function escapeShellArg(p) {
    // простая защита от пробелов/кавычек
    return `"${p.replace(/"/g, '\\"')}"`;
}
function playSound(soundFile) {
    const platform = process.platform;
    // Важно: VS Code расширения не умеют играть звук “внутри себя”,
    // поэтому вызываем системную команду.
    let cmd = null;
    if (platform === "win32") {
        // PowerShell: проиграть WAV
        // (MP3 можно, но сложнее; WAV проще всего)
        cmd = `powershell -NoProfile -Command (New-Object Media.SoundPlayer ${escapeShellArg(soundFile)}).PlaySync();`;
    }
    else if (platform === "darwin") {
        // macOS
        cmd = `afplay ${escapeShellArg(soundFile)}`;
    }
    else {
        // Linux: пробуем paplay, если нет — aplay
        cmd = `bash -lc "command -v paplay >/dev/null 2>&1 && paplay ${escapeShellArg(soundFile)} || aplay ${escapeShellArg(soundFile)}"`;
    }
    if (!cmd)
        return;
    (0, child_process_1.exec)(cmd, (err) => {
        // молча игнорируем ошибки, чтобы не бесить пользователя всплывашками
        // но можно раскомментировать для дебага:
        // if (err) console.error(err);
    });
}
function getTextBeforeCursor(doc, pos, maxChars = 50) {
    const line = doc.lineAt(pos.line).text;
    const end = pos.character;
    const start = Math.max(0, end - maxChars);
    return line.slice(start, end);
}
function activate(context) {
    vscode.window.showInformationMessage("ifff запущен");
    const config = vscode.workspace.getConfiguration();
    let enabled = config.get("ifSound.enabled", true);
    let triggerPattern = config.get("ifSound.triggerPattern", "\\bif\\s*\\($");
    let cooldownMs = config.get("ifSound.cooldownMs", 250);
    let soundPathSetting = config.get("ifSound.soundPath", "");
    const defaultSound = context.asAbsolutePath(path.join("sounds", "if.wav"));
    const reloadConfig = () => {
        const c = vscode.workspace.getConfiguration();
        enabled = c.get("ifSound.enabled", true);
        triggerPattern = c.get("ifSound.triggerPattern", "\\bif\\s*\\($");
        cooldownMs = c.get("ifSound.cooldownMs", 250);
        soundPathSetting = c.get("ifSound.soundPath", "");
    };
    context.subscriptions.push(vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration("ifSound.enabled") ||
            e.affectsConfiguration("ifSound.soundPath") ||
            e.affectsConfiguration("ifSound.triggerPattern") ||
            e.affectsConfiguration("ifSound.cooldownMs")) {
            reloadConfig();
        }
    }));
    const onChange = vscode.workspace.onDidChangeTextDocument((event) => {
        if (!enabled)
            return;
        if (!event.contentChanges.length)
            return;
        const editor = vscode.window.activeTextEditor;
        if (!editor)
            return;
        if (editor.document.uri.toString() !== event.document.uri.toString())
            return;
        // Берём последнюю правку (обычно это то, что ты только что ввёл)
        const change = event.contentChanges[event.contentChanges.length - 1];
        // Реагируем только на "ввод", а не на удаление
        if (!change.text || change.text.length === 0)
            return;
        const now = Date.now();
        if (now - lastPlayAt < cooldownMs)
            return;
        // Проверяем текст прямо перед курсором
        const lineText = event.document.lineAt(change.range.start.line).text;
        const end = change.range.start.character + change.text.length;
        const before = lineText.slice(Math.max(0, end - 60), end);
        let re;
        try {
            re = new RegExp(triggerPattern);
        }
        catch {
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
function deactivate() { }
//# sourceMappingURL=extension.js.map