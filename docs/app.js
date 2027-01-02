import { colorByGene, selectRegion, startBrainPanel } from "./brain-panel.js";

const GWAS_CATALOG_URL = "https://www.ebi.ac.uk/gwas/genes/";
const BRAIN_HASH = "#explore-brain";
const TOP_GENES = 10;
const TOP_REGIONS = 10;
const MAX_SUGGESTIONS = 8;

const byId = (id) => document.getElementById(id);

let genes = [];
let regions = [];
let expressionData;

async function loadJson(name) {
  const response = await fetch(`data/${name}.json`);
  if (!response.ok) throw new Error(`Could not load ${name}.json`);
  return response.json();
}

function loadExpression() {
  expressionData ??= loadJson("expression");
  return expressionData;
}

function findGene(symbol) {
  return genes.find(({ gene }) => gene.toUpperCase() === symbol.toUpperCase());
}

function isKnown({ p_value }) {
  return p_value === null ? "No" : "Yes";
}

function createRow(cells) {
  const row = document.createElement("tr");
  for (const content of cells) {
    const cell = document.createElement("td");
    cell.append(content);
    row.append(cell);
  }
  return row;
}

function createGeneLink(symbol) {
  const link = document.createElement("a");
  link.href = `#${symbol}`;
  link.textContent = symbol;
  return link;
}

function createBar(value) {
  const bar = document.createElement("span");
  bar.className = "bar";
  bar.style.setProperty("--value", `${value}%`);

  const cell = document.createDocumentFragment();
  cell.append(bar, (value / 100).toFixed(2));
  return cell;
}

function createRegionButton(name, index) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "link";
  button.textContent = name;
  button.addEventListener("click", () => {
    selectRegion(index);
    byId("brain-title").scrollIntoView({ behavior: "smooth" });
  });
  return button;
}

function renderTopGenes() {
  const rows = genes
    .slice(0, TOP_GENES)
    .map((gene) => createRow([gene.rank, createGeneLink(gene.gene), isKnown(gene)]));
  byId("top-genes").replaceChildren(...rows);
}

function renderSummary(gene) {
  const percentile = Math.max((100 * gene.rank) / genes.length, 0.1);
  byId("gene-name").textContent = gene.gene;
  byId("gene-rank").textContent = `${gene.rank.toLocaleString("en")} of ${genes.length.toLocaleString("en")}`;
  byId("gene-percentile").textContent = `${percentile.toFixed(1)}%`;
  byId("gene-known").textContent = isKnown(gene);
  byId("gene-p-value").textContent = gene.p_value === null ? "–" : gene.p_value.toExponential(0);
  byId("gwas-link").href = GWAS_CATALOG_URL + gene.gene;
}

function renderRegions(values) {
  const rows = regions
    .map((region, index) => ({ ...region, index, value: values[index] }))
    .sort((a, b) => b.value - a.value)
    .map(({ region, index, hemisphere, structure, value }) =>
      createRow([createRegionButton(region, index), hemisphere, structure, createBar(value)])
    );
  rows.slice(TOP_REGIONS).forEach((row) => (row.hidden = true));
  byId("regions").replaceChildren(...rows);
  byId("show-all").hidden = false;
}

function showSection(id) {
  byId("home").hidden = id !== "home";
  byId("gene").hidden = id !== "gene";
  byId("gene-regions").hidden = id !== "gene";
}

async function showGene(gene) {
  renderSummary(gene);
  byId("regions").replaceChildren();
  byId("show-all").hidden = true;
  showSection("gene");

  const expression = await loadExpression();
  if (location.hash.slice(1).toUpperCase() !== gene.gene.toUpperCase()) return;
  const values = expression[gene.gene];
  renderRegions(values);
  byId("brain-title").textContent = `Where the brain expresses ${gene.gene}`;
  colorByGene({ name: gene.gene, values });
}

async function showPage() {
  const showsBrain = location.hash === BRAIN_HASH;
  const symbol = showsBrain ? "" : decodeURIComponent(location.hash.slice(1));
  const gene = findGene(symbol);
  byId("gene-input").value = symbol;
  byId("message").textContent = symbol && !gene ? `No data for "${symbol}". Check the gene symbol.` : "";

  if (gene) {
    await showGene(gene);
  } else {
    showSection("home");
    byId("brain-title").textContent = "Explore the brain";
    colorByGene(null);
    if (showsBrain) byId("explore-brain").scrollIntoView();
  }
}

function suggestGenes(event) {
  const text = event.target.value.trim().toUpperCase();
  const matches = text ? genes.filter(({ gene }) => gene.toUpperCase().startsWith(text)) : [];
  const options = matches.slice(0, MAX_SUGGESTIONS).map(({ gene }) => new Option(gene, gene));
  byId("suggestions").replaceChildren(...options);
}

function searchGene(event) {
  event.preventDefault();
  location.hash = byId("gene-input").value.trim();
}

function showAllRegions() {
  byId("regions").querySelectorAll("tr").forEach((row) => (row.hidden = false));
  byId("show-all").hidden = true;
}

function showError(error) {
  console.error(error);
  byId("message").textContent = "The data could not be loaded. Refresh the page to try again.";
}

function showBrainError(error) {
  console.error(error);
  byId("brain-message").textContent = "The 3D brain could not be loaded in this browser.";
}

async function start() {
  [genes, regions] = await Promise.all([loadJson("genes"), loadJson("regions")]);
  renderTopGenes();
  startBrainPanel(regions).catch(showBrainError);
  await showPage();
}

byId("gene-input").addEventListener("input", suggestGenes);
byId("search").addEventListener("submit", searchGene);
byId("show-all").addEventListener("click", showAllRegions);
window.addEventListener("hashchange", () => {
  showPage().catch(showError);
  if (!byId("gene").hidden) byId("brain-title").scrollIntoView({ behavior: "smooth" });
});
start().catch(showError);
