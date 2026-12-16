import { readFile } from "node:fs/promises";
import Ajv2020 from "ajv/dist/2020.js";

const readJson = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
const publications = await readJson("../data/publications.json");
const schema = await readJson("../data/publications.schema.json");
const research = await readJson("../src/_data/research.json");
const researchExtras = await readJson("../src/_data/researchExtras.json");
const news = await readJson("../src/_data/news.json");
const site = await readJson("../src/_data/site.json");
const software = await readJson("../src/_data/software.json");
const cv = await readJson("../src/_data/cv.json");

const ajv = new Ajv2020({ allErrors: true });
ajv.addSchema(schema);
const validatePublications = ajv.getSchema(schema.$id);
const validatePublication = ajv.compile({ $ref: `${schema.$id}#/$defs/publication` });
const errors = [];

if (!validatePublications(publications)) {
  errors.push(...validatePublications.errors.map((error) => `publications${error.instancePath}: ${error.message}`));
}

for (const [index, item] of researchExtras.entries()) {
  if (!validatePublication(item)) {
    errors.push(...validatePublication.errors.map((error) => `researchExtras[${index}]${error.instancePath}: ${error.message}`));
  }
}

const publicItems = publications.categories.flatMap((category) => category.items);
const allItems = [...publicItems, ...researchExtras];
const ids = new Set();
const urlPattern = /^(https?:\/\/|mailto:)/;

if (publicItems.length < 88) errors.push(`Expected at least 88 public publications, found ${publicItems.length}.`);
if (publicItems.filter((item) => item.is_first_author).length < 22) errors.push("Expected at least 22 first-author publications.");
if (publicItems.filter((item) => !item.is_first_author).length < 66) errors.push("Expected at least 66 co-author publications.");

for (const item of allItems) {
  if (ids.has(item.id)) errors.push(`Duplicate publication id across catalogs: ${item.id}`);
  ids.add(item.id);

  const expectedFirstAuthor = item.authors.startsWith("<b>Z. Wang</b>");
  if (item.is_first_author !== expectedFirstAuthor) {
    errors.push(`${item.id}: is_first_author does not match the author order.`);
  }
  if ((item.authors.match(/<b>Z\. Wang<\/b>/g) ?? []).length !== 1) {
    errors.push(`${item.id}: authors must mark Z. Wang exactly once.`);
  }
  if (item.authors.replaceAll("<b>", "").replaceAll("</b>", "").includes("<")) {
    errors.push(`${item.id}: authors contains unsupported HTML.`);
  }
}

const directionIds = new Set();
for (const direction of research.directions ?? []) {
  if (!direction.id || !direction.title || !direction.summary) {
    errors.push(`Research direction ${direction.id || "(missing id)"} is incomplete.`);
  }
  if (direction.image && !direction.image_alt) errors.push(`${direction.id}: research image needs alt text.`);
  if (!direction.image && (direction.image_alt || direction.poster)) {
    errors.push(`${direction.id}: image_alt and poster require an image.`);
  }
  if (directionIds.has(direction.id)) errors.push(`Duplicate research direction: ${direction.id}`);
  directionIds.add(direction.id);
  for (const id of direction.software_ids ?? []) {
    const project = software.projects.find((item) => item.id === id);
    if (!project) errors.push(`${direction.id}: unknown software project ${id}.`);
    else if (!direction.summary?.includes(project.name)) errors.push(`${direction.id}: mention ${project.name} in the summary to link it.`);
  }
  const papers = new Set();
  for (const group of direction.groups ?? []) {
    for (const id of group.publication_ids ?? []) {
      if (!ids.has(id)) errors.push(`Research group ${group.title} references unknown publication id: ${id}`);
      if (papers.has(id)) errors.push(`${direction.id}: duplicate paper ${id}.`);
      papers.add(id);
    }
  }
  const selected = new Set();
  for (const { id, label, venue } of direction.selected_publications ?? []) {
    if (!papers.has(id)) errors.push(`${direction.id}: selected paper ${id} must belong to a topic.`);
    if (selected.has(id)) errors.push(`${direction.id}: duplicate selected paper ${id}.`);
    if (!label || !venue) errors.push(`${direction.id}: selected paper ${id} needs a label and venue.`);
    selected.add(id);
  }
}

for (let index = 0; index < news.length; index += 1) {
  const item = news[index];
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(item.date_iso)) errors.push(`News item ${index} has an invalid date.`);
  if (index > 0 && news[index - 1].date_iso < item.date_iso) errors.push("News items must be sorted newest first.");
  for (const segment of item.segments ?? []) {
    if (!segment.text && !segment.label) errors.push(`News item ${index} contains an empty segment.`);
    if (segment.label && segment.label !== segment.label.trim()) errors.push(`News item ${index} has an untrimmed link label.`);
    if (segment.url && !urlPattern.test(segment.url) && !segment.url.startsWith("/")) {
      errors.push(`News item ${index} has an invalid URL: ${segment.url}`);
    }
  }
}

for (const item of [...site.navigation, ...site.profiles]) {
  if (!item.url.startsWith("/") && !urlPattern.test(item.url)) errors.push(`Site data has an invalid URL: ${item.url}`);
}

for (const project of software.projects ?? []) {
  if (!project.id || !project.name || !project.tagline || !project.description || !project.image || !project.logo_light || !project.logo_dark || !project.version) {
    errors.push(`Software project ${project.id || "(missing id)"} is incomplete.`);
  }
  for (const field of ["repository", "release"]) {
    if (!urlPattern.test(project[field] ?? "")) errors.push(`Software project ${project.id || "(missing id)"} has an invalid ${field} URL.`);
  }
  for (const field of ["website", "architecture"]) {
    if (project[field] !== undefined && !urlPattern.test(project[field])) {
      errors.push(`Software project ${project.id || "(missing id)"} has an invalid ${field} URL.`);
    }
  }
  if (!Array.isArray(project.links) || project.links.length === 0) {
    errors.push(`Software project ${project.id || "(missing id)"} must define non-empty links.`);
  } else {
    for (const [index, link] of project.links.entries()) {
      if (!link.label || !urlPattern.test(link.url ?? "")) {
        errors.push(`Software project ${project.id || "(missing id)"} has an invalid link at index ${index}.`);
      }
    }
  }
  if (!Array.isArray(project.programming_languages) || project.programming_languages.length === 0 || project.programming_languages.some((lang) => typeof lang !== "string" || !lang.trim())) {
    errors.push(`Software project ${project.id || "(missing id)"} must define non-empty programming_languages.`);
  }
}

for (const section of ["appointments", "education", "awards", "teaching", "talks", "service_groups"]) {
  if (!Array.isArray(cv[section]) || cv[section].length === 0) {
    errors.push(`CV section ${section} must be a non-empty array.`);
  }
}

function findUntrimmedStrings(value, path = "data") {
  if (typeof value === "string" && value !== value.trim()) errors.push(`${path} contains surrounding whitespace.`);
  if (Array.isArray(value)) value.forEach((item, index) => findUntrimmedStrings(item, `${path}[${index}]`));
  if (value && typeof value === "object" && !Array.isArray(value)) {
    Object.entries(value).forEach(([key, item]) => findUntrimmedStrings(item, `${path}.${key}`));
  }
}

findUntrimmedStrings(publications, "publications");
findUntrimmedStrings(research, "research");
findUntrimmedStrings(researchExtras, "researchExtras");
findUntrimmedStrings(site, "site");
findUntrimmedStrings(software, "software");
findUntrimmedStrings(cv, "cv");

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Validated ${publicItems.length} public publications, ${researchExtras.length} research-only references, and ${news.length} news items.`);
}
