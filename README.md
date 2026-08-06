# Stencil Sass embedded compiler process fan-out reproduction

This repository reproduces excessive process and memory fan-out when Stencil
transforms many component Sass files with `@stencil/sass` 3.3.2.

The fixture is generated from scratch and contains no application code. It
compares the current plugin with 3.0.12, the last release before the plugin
switched from `sass` to `sass-embedded`.

## Reproduce

Requirements: Node.js 22 or newer, npm, and a system that provides `ps`.

```sh
npm install
npm run benchmark:baseline
npm run benchmark:current
```

Both commands generate 50 small Stencil components and run the same uncached
build. The benchmark samples the build process tree every 20 ms and reports:

- peak Dart Sass embedded process count
- peak combined RSS of the Dart Sass embedded processes
- peak RSS for the complete build process tree
- build duration

Set `COMPONENT_COUNT` to select a fixture size between 1 and 500:

```sh
COMPONENT_COUNT=100 npm run benchmark:current
```

## Why this happens

Stencil may invoke plugin transforms concurrently. `@stencil/sass` 3.3.2 calls
the legacy asynchronous `render()` API from `sass-embedded` for each transform.
That API delegates to a module-level asynchronous compile call, which creates
and disposes an `AsyncCompiler` for each invocation. Each compiler owns a Dart
Sass embedded child process.

As a result, a build with many Sass components can create many Dart processes
at once. Version 3.0.12 uses the pure JavaScript `sass` implementation and does
not create these child processes.

## Observed result

One run on an Apple M4 Pro with 24 GB RAM, macOS 26.5, Node.js 24.19.0,
Stencil 4.43.5, and `sass-embedded` 1.100.0 produced:

| `@stencil/sass` | Peak Dart processes | Peak Dart RSS | Build result |
| --------------- | ------------------: | ------------: | ------------ |
| 3.0.12          |                   0 |         0 MiB | Passed       |
| 3.3.2           |                  30 |      85.0 MiB | Passed       |

The precise peak depends on process scheduling. The relevant behavior is that
the current plugin creates many concurrent Dart processes for one Stencil
build, while the baseline creates none.
