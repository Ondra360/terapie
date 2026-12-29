import { readFileSync } from "node:fs";
import markdownIt from "markdown-it";
import { zeSouboru } from "./lib/soubory.js";
import { vytvorFiltry } from "./lib/texty.js";

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({
    "src/img": "img",
    "src/favicon.png": "favicon.png",
    "src/sitemap.xml": "sitemap.xml",
  });

  eleventyConfig.addWatchTarget("src/css/");
  eleventyConfig.addWatchTarget("src/js/");

  eleventyConfig.addDataExtension("json", zeSouboru);

  const filtry = vytvorFiltry({ markdownIt, soubor: (cesta) => readFileSync(cesta, "utf8") });
  for (const [nazev, filtr] of Object.entries(filtry)) eleventyConfig.addFilter(nazev, filtr);

  return {
    dir: { input: "src", output: "_site" },
    htmlTemplateEngine: "njk",
  };
}
