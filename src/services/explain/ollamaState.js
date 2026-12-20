import { ASSUMPTIONS } from '../config.js'

// The local Ollama model is optional. It is only contacted when enabled (always in the dev
// server, and in a production build only if VITE_OLLAMA_URL was set), and after the first
// failed attempt it is not contacted again until the page is reloaded, so a site opened on a
// machine without Ollama makes at most one failing request.
let down = false

export function ollamaAvailable() {
  return ASSUMPTIONS.ollamaEnabled && !down
}

export function markOllamaDown() {
  down = true
}
