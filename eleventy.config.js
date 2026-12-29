import { readFileSync } from "node:fs";
import markdownIt from "markdown-it";

// Texty z administrace: **tučně**, odrážky "- ", nový řádek = nový řádek, prázdný řádek = nový odstavec.
const md = markdownIt({ html: false, breaks: true, typographer: false });

function render(text, { listClass, nextParagraphClass } = {}) {
  const tokens = md.parse(String(text ?? ""), {});
  let paragraphs = 0;
  for (const token of tokens) {
    if (listClass && token.type === "bullet_list_open") token.attrJoin("class", listClass);
    if (token.type === "paragraph_open" && token.level === 0 && paragraphs++ > 0 && nextParagraphClass) {
      token.attrJoin("class", nextParagraphClass);
    }
  }
  return md.renderer.render(tokens, md.options, {});
}

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({
    "src/img": "img",
    "src/favicon.png": "favicon.png",
    "src/sitemap.xml": "sitemap.xml",
  });

  // Vzhled a skript se vkládají přímo do stránky, aby po úpravě nezůstala v prohlížeči stará verze.
  eleventyConfig.addWatchTarget("src/css/");
  eleventyConfig.addWatchTarget("src/js/");
  eleventyConfig.addShortcode("inline", (path) => readFileSync(path, "utf8"));

  // Odstavce
  eleventyConfig.addFilter("md", (text) => render(text));
  // Odstavce v kartě: druhý a další mají nad sebou mezeru
  eleventyConfig.addFilter("mdCard", (text) => render(text, { nextParagraphClass: "has-accent-marker" }));
  // Podrobnosti workshopu: odrážky, případně jako dlaždice
  eleventyConfig.addFilter("mdWorkshop", (text, tiles) =>
    render(text, { listClass: tiles ? "workshop-bullets workshop-tools" : "workshop-bullets" }),
  );
  // Jen tučné písmo a konce řádků uvnitř odstavce
  eleventyConfig.addFilter("mdi", (text) => md.renderInline(String(text ?? "")));

  // "602 676 482" → "+420602676482"
  eleventyConfig.addFilter("tel", (phone) => {
    const number = String(phone ?? "").replace(/[^\d+]/g, "");
    return number.startsWith("+") ? number : `+420${number}`;
  });

  return {
    dir: { input: "src", output: "_site" },
    htmlTemplateEngine: "njk",
  };
}
