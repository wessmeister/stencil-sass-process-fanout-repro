import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

const count = Number.parseInt(process.env.COMPONENT_COUNT ?? "50", 10);

if (!Number.isInteger(count) || count < 1 || count > 500) {
  throw new Error("COMPONENT_COUNT must be an integer between 1 and 500");
}

const componentsDir = join(process.cwd(), "src", "components");
await rm(componentsDir, { recursive: true, force: true });
await mkdir(componentsDir, { recursive: true });

const exports = [];

for (let index = 0; index < count; index += 1) {
  const suffix = index.toString().padStart(3, "0");
  const tag = `repro-component-${suffix}`;
  const className = `ReproComponent${suffix}`;
  const componentDir = join(componentsDir, tag);

  await mkdir(componentDir, { recursive: true });
  await writeFile(
    join(componentDir, `${tag}.tsx`),
    `import { Component, h } from '@stencil/core';

@Component({
  tag: '${tag}',
  styleUrl: '${tag}.scss',
  shadow: true,
})
export class ${className} {
  render() {
    return <div class="card">Component ${suffix}</div>;
  }
}
`,
  );
  await writeFile(
    join(componentDir, `${tag}.scss`),
    `:host {
  display: block;
  padding: $space * 2;
}

.card {
  @include card-surface;

  @for $step from 1 through 100 {
    &.step-#{$step} {
      padding: $space * $step;
    }
  }
}
`,
  );
  exports.push(`export { ${className} } from './components/${tag}/${tag}';`);
}

await writeFile(
  join(process.cwd(), "src", "index.ts"),
  `${exports.join("\n")}\n`,
);
console.log(`Generated ${count} synthetic Stencil components.`);
