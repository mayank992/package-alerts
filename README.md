# package-alerts

Checks every npm package a Yarn project installs, direct and transitive, and reports:

- **Missing packages:** the exact version you depend on can no longer be downloaded, so a clean install would fail.
- **Private-only packages:** a package you treat as public exists only in your private registry.
- **Claimed private names:** a private package's name also exists on the public npm registry. If a machine or CI job is misconfigured, it could install someone else's package instead ([dependency confusion](https://medium.com/@alex.birsan/dependency-confusion-4a5d60fec610)).

It has no runtime dependencies.

## Usage

Requires Node 22.18+ (it runs the TypeScript directly) and a project that uses Yarn 2 or later.

```bash
git clone https://github.com/mayank992/package-alerts.git
node package-alerts/src/cli.ts path/to/your/project
```

With a private registry:

```bash
PRIVATE_PREFIXES="@acme/" \
PRIVATE_REGISTRY_URL="https://npm.acme.example" \
PRIVATE_REGISTRY_AUTH="Bearer $NPM_TOKEN" \
node package-alerts/src/cli.ts path/to/your/project
```

Example output, with made-up packages:

```
Checking 312 packages...
  ✗ left-behind@1.2.0: missing from the public registry
  ✗ @acme/ui@4.1.0: private name also exists on the public registry
2 problems, 0 not checked
```

## Configuration

| Variable | Default | Meaning |
|---|---|---|
| `PRIVATE_PREFIXES` | none | Comma-separated name prefixes of your private packages |
| `PRIVATE_REGISTRY_URL` | none | Required when `PRIVATE_PREFIXES` is set |
| `PRIVATE_REGISTRY_AUTH` | none | Full `Authorization` header value for the private registry |
| `PUBLIC_REGISTRY_URL` | `https://registry.npmjs.org` | Public registry to check |
| `CONCURRENCY` | `10` | Packages checked at once |

## Exit codes

| Code | Meaning |
|---|---|
| 0 | Everything was checked and is fine |
| 1 | At least one problem was found |
| 2 | Some packages could not be checked, or the tool could not run |

A registry error is reported as "could not check", never as a missing package.

## Limitations

- Private packages you also publish publicly on purpose are reported as claimed names.
- Tarball URLs follow the npm registry layout, which some private registries don't use.
- Only packages that Yarn resolves through `npm:` are checked, not git, patched or workspace packages.

## Development

```bash
npm ci
npm test
npm run typecheck
```

## License

[MIT](LICENSE)
