import { Config } from "@stencil/core";
import { sass } from "@stencil/sass-baseline";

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
