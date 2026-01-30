# If Sound

Plays a sound when you type `if (` in VS Code.

## Features
- Sound feedback on typing `if (`
- Configurable trigger pattern
- Configurable cooldown
- Custom sound file support

## Settings
- `ifSound.enabled` — enable or disable sound
- `ifSound.triggerPattern` — regex trigger (default: `\bif\s$`)
- `ifSound.cooldownMs` — cooldown between sounds
- `ifSound.soundPath` — custom sound file path

## Platform notes
- Windows: WAV files recommended
- macOS: uses `afplay`
- Linux: uses `paplay` or `aplay`

## License
MIT
