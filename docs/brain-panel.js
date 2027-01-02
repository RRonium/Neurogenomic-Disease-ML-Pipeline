const LOW_COLOR = [219, 231, 247];
const HIGH_COLOR = [11, 42, 91];
const STRUCTURE_COLORS = { cortex: "#9fbce6", "subcortex/brainstem": "#1d4ed8", cerebellum: "#8a94a3" };
const DEEP_STRUCTURE = "subcortex/brainstem";
const SIDES = { L: "Left", R: "Right" };

const byId = (id) => document.getElementById(id);

let regions = [];
let brain = null;
let gene = null;
let selected = null;

function regionName({ region, hemisphere }) {
  return `${SIDES[hemisphere]} ${region}`;
}

function expressionColors(values) {
  const low = Math.min(...values);
  const range = Math.max(...values) - low || 1;
  return values.map((value) => {
    const share = (value - low) / range;
    const channels = LOW_COLOR.map((start, i) => Math.round(start + share * (HIGH_COLOR[i] - start)));
    return `rgb(${channels.join(", ")})`;
  });
}

function describeRegion(index) {
  const region = regions[index];
  const description = `${regionName(region)} (${region.structure})`;
  if (!gene) return description;

  const value = gene.values[index];
  const rank = gene.values.filter((other) => other > value).length + 1;
  return `${description}: ${gene.name} expression ${(value / 100).toFixed(2)}, ranked ${rank} of ${regions.length} regions`;
}

function renderLegend() {
  byId("structure-legend").hidden = Boolean(gene);
  byId("expression-legend").hidden = !gene;
  if (!gene) return;
  byId("legend-low").textContent = (Math.min(...gene.values) / 100).toFixed(2);
  byId("legend-high").textContent = (Math.max(...gene.values) / 100).toFixed(2);
}

function renderSelection() {
  byId("region-select").value = selected ?? "";
  byId("region-info").textContent =
    selected === null ? "Click a region to see its name." : describeRegion(selected);
}

function renderColors() {
  brain?.setColors(
    gene ? expressionColors(gene.values) : regions.map(({ structure }) => STRUCTURE_COLORS[structure])
  );
}

function renderHidden() {
  const deepOnly = byId("deep-only").checked;
  const outer = regions.flatMap(({ structure }, index) => (structure === DEEP_STRUCTURE ? [] : [index]));
  brain?.setHidden(deepOnly ? outer : []);
}

function renderRegionOptions() {
  const groups = Object.keys(STRUCTURE_COLORS).map((structure) => {
    const group = document.createElement("optgroup");
    group.label = structure;
    const options = regions
      .map((region, index) => ({ ...region, index }))
      .filter((region) => region.structure === structure)
      .sort((a, b) => a.region.localeCompare(b.region))
      .map((region) => new Option(`${region.region} (${SIDES[region.hemisphere].toLowerCase()})`, region.index));
    group.append(...options);
    return group;
  });
  byId("region-select").append(...groups);
}

function showTooltip(index, event) {
  const tooltip = byId("brain-tooltip");
  tooltip.hidden = index === null;
  if (index === null) return;
  tooltip.textContent = regionName(regions[index]);
  const box = byId("brain").getBoundingClientRect();
  tooltip.style.left = `${event.clientX - box.left}px`;
  tooltip.style.top = `${event.clientY - box.top}px`;
}

export function selectRegion(index) {
  selected = index === selected ? null : index;
  brain?.select(selected);
  renderSelection();
}

export function colorByGene(newGene) {
  gene = newGene;
  renderColors();
  renderLegend();
  renderSelection();
}

export async function startBrainPanel(regionList) {
  regions = regionList;
  renderRegionOptions();
  renderSelection();
  renderLegend();

  const { createBrain } = await import("./brain.js");
  brain = await createBrain(byId("brain"), { onSelect: selectRegion, onHover: showTooltip });
  renderColors();
  brain.select(selected);
  byId("brain-message").hidden = true;

  byId("deep-only").addEventListener("change", renderHidden);
  byId("region-select").addEventListener("change", ({ target }) => {
    selectRegion(target.value === "" ? null : Number(target.value));
  });
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => brain.setView(button.dataset.view));
  });
}
