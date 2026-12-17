import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const script = join(import.meta.dirname, 'publish-package.sh')

describe('publish-package.sh', () => {
  /** @type {string} */
  let binDir

  beforeEach(() => {
    binDir = mkdtempSync(join(tmpdir(), 'publish-package-'))

    // Stand-ins for npm and npx, so that the script never reaches the registry.
    // `npm view <name> dist-tags.latest` answers with $LATEST_VERSION.
    writeFileSync(
      join(binDir, 'npm'),
      `#!/bin/bash
case "$1 $2" in
  "pkg get") echo '"@defra/forms-engine-plugin"' ;;
  "view @defra/forms-engine-plugin")
    if [ "$3" = "dist-tags.latest" ]; then echo "$LATEST_VERSION"; fi ;;
  view*) echo '[]' ;;
esac
`
    )
    writeFileSync(join(binDir, 'npx'), '#!/bin/bash\nexit 1\n')
    chmodSync(join(binDir, 'npm'), 0o755)
    chmodSync(join(binDir, 'npx'), 0o755)
  })

  afterEach(() => {
    rmSync(binDir, { recursive: true, force: true })
  })

  /**
   * @param {string} tagName
   * @param {string} latestVersion
   */
  function dryRun(tagName, latestVersion) {
    const result = spawnSync('bash', [script, tagName, 'false', 'true'], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${binDir}:${process.env.PATH}`,
        LATEST_VERSION: latestVersion
      }
    })

    expect(result.status).toBe(0)

    return result.stdout
  }

  it('publishes a release of the newest major version as latest', () => {
    expect(dryRun('v6.0.0', '5.0.3')).toContain(
      'npm publish --access public --tag=latest'
    )
  })

  it('publishes a release of an older major version with its own tag, so that it does not replace latest', () => {
    expect(dryRun('v5.0.4', '6.0.0')).toContain(
      'npm publish --access public --tag=5x'
    )
  })

  it('publishes a pre-release with the pre-release tag', () => {
    expect(dryRun('v6.0.0-alpha.2', '5.0.3')).toContain(
      'npm publish --access public --tag=pre-release'
    )
  })
})
