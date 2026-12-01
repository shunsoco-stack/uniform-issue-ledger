const { registerHooks } = require("node:module");
const { extname, join, sep } = require("node:path");
const { pathToFileURL } = require("node:url");

const libraryUrl = pathToFileURL(join(__dirname, "..", "src", "lib") + sep).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    const extensionless =
      context.parentURL?.startsWith(libraryUrl) && specifier.startsWith(".") && !extname(specifier);
    const resolved = nextResolve(extensionless ? `${specifier}.ts` : specifier, context);
    if (resolved.url.startsWith(libraryUrl) && resolved.url.endsWith(".ts")) {
      // These source files use ESM, even when the Node test entrypoint loads them with require().
      return { ...resolved, format: "module-typescript" };
    }

    return resolved;
  },
});

function load(path) {
  require(path);
}

load("./dates.test.js");
load("./master.test.js");
load("./issues.test.js");
load("./seed.test.js");
load("./data.test.js");
load("./csv.test.js");
load("./sw.test.js");
