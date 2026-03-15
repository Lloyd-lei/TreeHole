/**
 * Rebuild better-sqlite3 for Electron's Node.js version.
 * Uses prebuild-install to download the correct pre-built binary.
 */
const { execSync } = require('child_process')
const path = require('path')

const electronVersion = require('electron/package.json').version
const sqlitePath = path.join(__dirname, '..', 'node_modules', 'better-sqlite3')

console.log(`Rebuilding better-sqlite3 for Electron ${electronVersion}...`)
execSync(`npx prebuild-install -r electron -t ${electronVersion}`, {
  cwd: sqlitePath,
  stdio: 'inherit',
})
console.log('Done.')
