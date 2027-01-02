const LOW_COLOR = [219, 231, 247];
const HIGH_COLOR = [11, 42, 91];
const STRUCTURE_COLORS = { cortex: "#9fbce6", "subcortex/brainstem": "#1d4ed8", cerebellum: "#8a94a3" };
const DEEP_STRUCTURE = "subcortex/brainstem";
const HIGHEST = "highest";
const SIDES = { L: "Left", R: "Right" };

const byId = (id) => document.getElementById(id);

let regions = [];
let brain = null;
let gene = null;
let selected = [];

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

function highestRegion() {
  const total = ({ region }) =>
    regions.reduce((sum, other, index) => sum + (other.region === region ? gene.values[index] : 0), 0);
  const highest = regions.reduce((best, region) => (total(region) > total(best) ? region : best));
  return regions.flatMap(({ region }, index) => (region === highest.region ? [index] : []));
}

function describeSelection() {
  if (selected.length === 0) return "Click a region to see its name.";
  if (selected.length === 1) return describeRegion(selected[0]);
  return `${gene.name} is most active in the ${regions[selected[0]].region} region, highlighted on both sides. This shows where the gene is expressed, not where the disease does damage.`;
}

function renderLegend() {
  byId("structure-legend").hidden = Boolean(gene);
  byId("expression-legend").hidden = !gene;
  if (!gene) return;
  byId("legend-low").textContent = (Math.min(...gene.values) / 100).toFixed(2);
  byId("legend-high").textContent = (Math.max(...gene.values) / 100).toFixed(2);
}

function renderHighestOption() {
  const option = byId("highest-option");
  option.hidden = !gene;
  if (gene) option.textContent = `${regions[highestRegion()[0]].region} (both sides, most active)`;
}

function renderSelection() {
  renderHighestOption();
  byId("region-select").value = selected.length > 1 ? HIGHEST : (selected[0] ?? "");
  byId("region-info").textContent = describeSelection();
  byId("brain-label").textContent = regions[selected[0]]?.region ?? "";
  brain?.select(selected);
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

function moveLabel(position) {
  const label = byId("brain-label");
  label.hidden = position === null;
  if (position === null) return;
  label.style.left = `${position.x}px`;
  label.style.top = `${position.y}px`;
}

export function selectRegion(index) {
  const isDeselected = index === null || (selected.length === 1 && selected[0] === index);
  selected = isDeselected ? [] : [index];
  renderSelection();
}

function selectOption({ target }) {
  if (target.value === HIGHEST) {
    selected = highestRegion();
    renderSelection();
  } else {
    selectRegion(target.value === "" ? null : Number(target.value));
  }
}

export function colorByGene(newGene) {
  gene = newGene;
  selected = gene ? highestRegion() : [];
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
  brain = await createBrain(byId("brain"), {
    onSelect: selectRegion,
    onHover: showTooltip,
    onLabelMove: moveLabel,
  });
  renderColors();
  brain.select(selected);
  byId("brain-message").hidden = true;

  byId("deep-only").addEventListener("change", renderHidden);
  byId("region-select").addEventListener("change", selectOption);
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => brain.setView(button.dataset.view));
  });
}
