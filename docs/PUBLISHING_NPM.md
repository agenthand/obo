# Publishing The NPM Package

The CLI/server package is published as:

```text
@agenthand/obo
```

The current published `latest` version is `0.2.4`. This repo is prepared for the next patch release, `0.2.5`.

## Prerequisites

- npm account with publish access to `@agenthand/obo`
- Node.js 20.19+ or 22.12+ recommended for the current Vite toolchain
- Clean git working tree for the release commit

Check the active npm account:

```bash
npm whoami
npm owner ls @agenthand/obo
```

At the time this document was written, `@agenthand/obo` is owned by `lynnzc`. If `npm whoami` is not `lynnzc`, run `npm login` with the publishing account or use a publish token for that account.

## Release Checklist

From the repository root:

```bash
pnpm install
pnpm --filter @agenthand/obo test
pnpm --filter @agenthand/obo build
```

Inspect the package contents before publishing:

```bash
cd packages/server
npm pack --dry-run
```

Publish:

```bash
npm publish --access public
```

Verify:

```bash
npm view @agenthand/obo version dist-tags --json
npx @agenthand/obo --help
```

## Versioning

Use patch releases for backwards-compatible CLI/API additions and fixes.

Use minor releases when changing user-facing behavior in a way that agents or scripts may need to notice.

Use major releases for breaking CLI/API changes.
