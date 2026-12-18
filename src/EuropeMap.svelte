<script>
	// The big map of the page: the map code of version 1 (dropdown, countries or regions, year slider with a play
	// button, tooltip, click) with the shapes of version 1 (map.js, Eurostat GISCO through Nuts2json) and the data
	// of our group map (data.js, data_nuts2.js). The whole of Europe is drawn: countries without data (like the
	// United Kingdom) are grey.
	// A click on an area is sent to the page with the prop onselect, so all the charts below follow it.
	// The year is bindable: the rankings further down use the same year.
	import { Plot, Geo } from "svelteplot";
	import { data } from "./data.js"; // countries: men, women, gap per year (lfsi_emp_a)
	import { dataNuts2 } from "./data_nuts2.js"; // NUTS 2 regions: men, women, gap per year (tgs00007)
	import { countryShapes, regionShapes, projection } from "./map.js";
	import { euCode, placeName, formatRate, formatPoints, unemployment } from "./readData.js";
	import MapRanking from "./MapRanking.svelte";
	import { indicators, thresholdColor, noDataColor } from "./helpers.js";

	let { selectedCode, onselect, year = $bindable(2025) } = $props();

	const indicatorNames = Object.keys(indicators);
	const levels = ["Countries", "Regions"];
	const years = [...new Set(data.map((d) => d.year))].sort((a, b) => a - b);
	const lastYear = years[years.length - 1];

	let selectedIndicator = $state(indicatorNames[0]);
	let selectedLevel = $state("Countries");
	let tooltip = $state(null);
	let playing = $state(false);
	let timer;
	let innerHeight = $state(800);
	let mapWidth = $state(1200);
	// On a phone the panel goes above the map, and the map gets a height that fits its width.
	let narrow = $derived(mapWidth < 760);
	let plotHeight = $derived(narrow ? Math.round(mapWidth * 1.05) : innerHeight);

	let indicator = $derived(indicators[selectedIndicator]);
	let rows = $derived(selectedLevel === "Countries" ? data : dataNuts2);
	let yearRows = $derived(rows.filter((d) => d.year === year));

	// The data join like in class (section 10): every shape gets the numbers of its area in the chosen year.
	// In region mode the countries are drawn grey underneath, so countries without regions (UK ...) are still there.
	// NEW: every shape also gets its unemployment rate (une_rt_a / tgs00010, read in readData.js).
	let mapFeatures = $derived(
		(selectedLevel === "Countries" ? countryShapes : regionShapes).features.map((f) => ({
			...f,
			properties: { ...f.properties, ...yearRows.find((d) => d.geo === f.properties.id), ...unemploymentOf(f.properties.id) },
		})),
	);

	// NEW: the unemployment rate of an area in the chosen year: total, men and women (nothing if there is no data).
	function unemploymentOf(id) {
		const u = unemployment[id + "|" + year];
		if (u === undefined || u.total === undefined) {
			return {};
		}
		return { unemp: u.total, unempMen: u.men, unempWomen: u.women };
	}
	let selectedFeature = $derived(mapFeatures.filter((f) => f.properties.id === selectedCode));
	let hoveredFeature = $derived(tooltip === null ? [] : mapFeatures.filter((f) => f.properties.id === tooltip.id));

	// The play button: every 0.9 seconds the next year, from the first year to the last.
	function play() {
		if (playing) {
			stop();
			return;
		}
		playing = true;
		if (year === lastYear) {
			year = years[0];
		}
		timer = setInterval(function () {
			if (year >= lastYear) {
				stop();
			} else {
				year = year + 1;
			}
		}, 900);
	}
	function stop() {
		playing = false;
		clearInterval(timer);
	}

	function showTooltip(event, d) {
		tooltip = { ...d.properties, x: event.clientX, y: event.clientY };
	}
	function hideTooltip() {
		tooltip = null;
	}

	// A number of the chosen indicator, for example 8.7 points or 66.6% (the unemployment rate is also a %).
	function formatValue(n) {
		return indicator.column === "gap" ? formatPoints(n) : formatRate(n);
	}

	function gapText(d) {
		if (d.gap >= 0) {
			return "Men: " + formatPoints(d.gap) + " higher employment rate than women.";
		}
		return "Women: " + formatPoints(d.gap) + " higher employment rate than men.";
	}

	// A very short explanation of what the map shows, under the title (follows the dropdown).
	let whatItShows = $derived(
		{
			gap: "Employment rate of men minus women, ages 15-64, in percentage points.",
			women: "Share of women aged 15-64 who have a job, in %.",
			men: "Share of men aged 15-64 who have a job, in %.",
			unemp: "Share of the labour force aged 15-74 without a job who are looking for one, in %.",
		}[indicator.column] ?? "",
	);

	// The labels of the legend, for example "< 0", "0-5", ..., "20+".
	function legendLabel(i) {
		if (i === 0) {
			return "< " + indicator.steps[0];
		}
		if (i === indicator.colors.length - 1) {
			return indicator.steps[i - 1] + "+";
		}
		return indicator.steps[i - 1] + "-" + indicator.steps[i];
	}
</script>

<svelte:window bind:innerHeight />

<div class="fullmap" bind:clientWidth={mapWidth} style={narrow ? "" : "height:" + innerHeight + "px"}>
	<!-- The map sits right of the panel on a wide screen (the div "plot-area" starts after the panel). -->
	<div class="plot-area" class:beside={mapWidth > 900} class:narrow style={narrow ? "height:" + plotHeight + "px" : ""}>
	<Plot height={plotHeight} margin={16} {projection}>
		{#if selectedLevel === "Regions"}
			<Geo data={countryShapes.features} fill={noDataColor} stroke="white" strokeWidth={0.6} />
		{/if}
		<Geo
			data={mapFeatures}
			fill={(d) => thresholdColor(d.properties[indicator.column] ?? undefined, indicator)}
			stroke="white"
			strokeWidth={selectedLevel === "Countries" ? 0.8 : 0.3}
			onmousemove={showTooltip}
			onmouseleave={hideTooltip}
			onclick={function (event, d) {
				if (d.properties.gap !== undefined) {
					onselect(d.properties.id);
				}
			}}
			style="cursor: pointer"
		/>
		{#if selectedLevel === "Regions"}
			<Geo data={countryShapes.features} fill="transparent" stroke="#555" strokeWidth={0.7} style="pointer-events: none" />
		{/if}
		<Geo data={selectedFeature} fill="transparent" stroke="black" strokeWidth={2.5} style="pointer-events: none" />
		<Geo data={hoveredFeature} fill="transparent" stroke="#333" strokeWidth={1.2} style="pointer-events: none" />
	</Plot>
	</div>

	<!-- The sidebar on the left: the panel with the explanation and the controls, and under it the ranking card -->
	<div class="sidebar">
		<div class="panel">
			<p class="kicker">1. Map</p>
			<h2>Where is the gap between men and women the biggest?</h2>
			<p class="what">{whatItShows}</p>

			<div class="controls">
				<select bind:value={selectedIndicator} aria-label="What the map shows">
					{#each indicatorNames as name}
						<option value={name}>{name}</option>
					{/each}
				</select>
				<div class="toggle">
					{#each levels as level}
						<button
							class:active={selectedLevel === level}
							onclick={function () {
								selectedLevel = level;
								tooltip = null;
								onselect(euCode);
							}}>{level === "Regions" ? "NUTS 2 regions" : level}</button
						>
					{/each}
				</div>
			</div>
			<div class="year">
				<button class="play" onclick={play} aria-label={playing ? "Pause" : "Play"}>{playing ? "❚❚" : "▶"}</button>
				<input type="range" min={years[0]} max={lastYear} step="1" bind:value={year} oninput={stop} aria-label="Year" />
				<b class="year-number">{year}</b>
			</div>

			<p class="hint">Hover for the numbers. <b>Click a country or region</b> to see where it ranks.</p>
			<p class="explain">
				Dark orange = men far ahead, purple = women ahead. Switch to the rates of women or men to see where a gap comes
				from.
			</p>
		</div>

		<!-- The ranking chart (it used to be under the map), for the area that is selected on the map -->
		<div class="rank-card">
			<MapRanking
				selected={selectedCode === euCode ? null : selectedCode}
				{year}
				level={selectedLevel}
				onselect={(code) => onselect(code ?? euCode)}
			/>
		</div>
	</div>

	<!-- The legend, on the map at the bottom right -->
	<div class="legend">

		<div class="legend-row">
			{#each indicator.colors as color, i}
				<div class="cell"><span class="swatch" style={"background:" + color}></span><span class="lab">{legendLabel(i)}</span></div>
			{/each}
			<div class="cell"><span class="swatch" style={"background:" + noDataColor}></span><span class="lab">no data</span></div>
		</div>
	</div>
</div>

{#if tooltip !== null}
	<div class="tooltip" style="left: {tooltip.x}px; top: {tooltip.y}px;">
		<!-- NEW: with the unemployment rate in the dropdown, the tooltip shows the unemployment of men and women -->
		{#if indicator.column === "unemp" && tooltip.unemp !== undefined}
			<b>{selectedLevel === "Regions" ? placeName(tooltip.id) : tooltip.name}</b>, {year}<br />
			Unemployment rate: {formatRate(tooltip.unemp)}<br />
			<span class="men">Men</span>: {formatRate(tooltip.unempMen)} · <span class="women">Women</span>: {formatRate(tooltip.unempWomen)}<br />
			{#if tooltip.gap !== undefined}<span class="click">Click to see where it ranks.</span>{/if}
		{:else if indicator.column !== "unemp" && tooltip.gap !== undefined}
			<b>{selectedLevel === "Regions" ? placeName(tooltip.id) : tooltip.name}</b>, {year}<br />
			<span class="men">Men</span>: {formatRate(tooltip.men)} · <span class="women">Women</span>: {formatRate(tooltip.women)}<br />
			{gapText(tooltip)}<br />
			<span class="click">Click to see where it ranks.</span>
		{:else}
			<b>{tooltip.name}</b><br />No data in our dataset.
		{/if}
	</div>
{/if}

<style>
	.fullmap {
		position: relative;
		width: 100%;
		min-height: 620px;
		background: #eef3f6;
		overflow: hidden;
	}
	.plot-area {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 0;
		right: 0;
	}
	.plot-area.beside {
		left: 410px;
	}
	.plot-area.narrow {
		position: relative;
	}
	/* the left column: the panel on top, the ranking card at the bottom. The column itself lets clicks through to the map. */
	.sidebar {
		position: absolute;
		top: 24px;
		bottom: 24px;
		left: 24px;
		width: min(380px, calc(100% - 48px));
		display: flex;
		flex-direction: column;
		gap: 12px;
		pointer-events: none;
	}
	.panel,
	.rank-card {
		pointer-events: auto;
		box-sizing: border-box;
		background: rgba(255, 255, 255, 0.95);
		border-radius: 14px;
		box-shadow: 0 10px 40px rgba(40, 30, 10, 0.12);
		font-size: 14px;
	}
	.panel {
		flex: 0 1 auto;
		min-height: 0;
		overflow-y: auto;
		padding: 20px 22px;
	}
	.rank-card {
		flex: none;
		margin-top: auto;
		padding: 12px 14px 8px;
	}
	.kicker {
		text-transform: uppercase;
		letter-spacing: 0.1em;
		font-size: 11px;
		font-weight: bold;
		color: #8a8273;
		margin: 0 0 6px 0;
	}
	h2 {
		font-size: 24px;
		line-height: 1.2;
		margin: 0 0 10px 0;
	}
	.explain {
		font-size: 13px;
		line-height: 1.5;
		color: #555;
		margin: 4px 0 0 0;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		align-items: center;
	}
	select {
		font-family: inherit;
		font-size: 14px;
		padding: 5px 8px;
		border-radius: 6px;
		border: 1px solid #ccc;
	}
	.toggle button {
		font-family: inherit;
		font-size: 13px;
		padding: 5px 10px;
		border: 1px solid #bbb;
		background: white;
		cursor: pointer;
	}
	.toggle button:first-child {
		border-radius: 6px 0 0 6px;
	}
	.toggle button:last-child {
		border-radius: 0 6px 6px 0;
		border-left: none;
	}
	.toggle button.active {
		background: #222;
		border-color: #222;
		color: white;
	}
	.year {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-top: 10px;
	}
	.play {
		width: 32px;
		height: 32px;
		border-radius: 50%;
		border: none;
		background: #222;
		color: white;
		font-size: 12px;
		cursor: pointer;
		flex: none;
	}
	.year-number {
		font-size: 22px;
		font-variant-numeric: tabular-nums;
	}
	input[type="range"] {
		flex: 1;
		accent-color: #222;
	}
	/* the legend sits on the map, bottom right: small and without a box, so it does not interrupt the map */
	.legend {
		position: absolute;
		right: 16px;
		bottom: 12px;
		max-width: calc(100% - 32px);
		pointer-events: none;
	}
	.legend-title {
		font-size: 11px;
		color: #666;
		margin: 0 0 3px 0;
		text-align: right;
	}
	.legend-row {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 4px 2px;
	}
	.cell {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		width: 36px;
		text-align: center;
	}
	.swatch {
		display: block;
		height: 7px;
	}
	.lab {
		font-size: 10px;
		color: #666;
		margin-top: 1px;
	}
	.what {
		font-size: 12px;
		line-height: 1.4;
		color: #777;
		margin: -4px 0 12px 0;
	}
	.hint {
		font-size: 13px;
		color: #555;
		margin: 14px 0 0 0;
	}
	.men {
		color: #b35806;
		font-weight: bold;
	}
	.women {
		color: #542788;
		font-weight: bold;
	}
	.click {
		color: #777;
	}
	.tooltip {
		position: fixed;
		width: 290px;
		transform: translate(-50%, -100%);
		margin-top: -14px;
		background: white;
		border: 1px solid #ccc;
		border-radius: 6px;
		padding: 8px 10px;
		font-size: 13px;
		line-height: 1.45;
		box-shadow: 0 4px 14px rgba(0, 0, 0, 0.12);
		pointer-events: none;
		z-index: 20;
	}
	@media (max-width: 760px) {
		/* on a phone: first the panel, then the map under it */
		.fullmap {
			display: flex;
			flex-direction: column;
		}
		.sidebar {
			order: -1;
			position: relative;
			top: 0;
			left: 0;
			width: 100%;
			gap: 0;
		}
		.panel,
		.rank-card {
			border-radius: 0;
			box-shadow: none;
		}
		.panel {
			overflow-y: visible;
		}
		.rank-card {
			margin-top: 0;
			border-top: 1px solid #e5e0d4;
		}
	}
</style>
