import { Config } from "@stencil/core";
import { sass } from "@stencil/sass-current";

export const config: Config = {
  namespace: "SassProcessFanoutRepro",
  srcDir: "src",
  enableCache: false,
  plugins: [
    sass({
      injectGlobalPaths: ["src/styles/_tokens.scss"],
    }),
  ],
  outputTargets: [{ type: "dist-custom-elements" }],
};
