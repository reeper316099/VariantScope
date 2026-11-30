package dispatcher

import (
	"errors"

	"github.com/wailsapp/wails/v2/internal/frontend"
)

// processBrowserMessage processing browser messages
func (d *Dispatcher) processBrowserMessage(message string, sender frontend.Frontend) (string, error) {
	if len(message) < 2 {
		return "", errors.New("Invalid Browser Message: " + message)
	}
	switch message[1] {
	case 'O':
		// VariantScope patch (see desktop/third_party/PATCHES.md): the page may not open any URL
		// in the system browser this way. The app's own OpenExternal binding checks its allowlist.
		d.log.Error("blocked BrowserOpenURL from the page: %s", message[3:])
	default:
		d.log.Error("unknown Browser message: %s", message)
	}

	return "", nil
}
