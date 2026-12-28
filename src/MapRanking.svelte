<script>
	import { Plot, BarY, RuleY } from 'svelteplot';
	import { countries, regions, countryNames, flagLabels, AGGREGATES, EU_CODE } from './genderData.js';

	// The ranking chart of the original page (GenderGapBars.svelte), now part of the map.
	// Same bars, same colours, same hover. What changed:
	//  - no title text, no "Countries / NUTS 2 regions" selector: the area comes from the map (prop `selected`,
	//    null = nothing selected) and the level (countries or regions) from the map too (prop `level`).
	//  - a selected region is shown in the chart only against the other regions of its own country; the text still
	//    gives both ranks (among all regions of Europe and among the regions of its own country).
	//  - hovering a bar shows its numbers in the line above the chart (that line was under the chart in the original).
	//  - a click on a bar selects that area on the map (a click on the selected bar clears the selection).
	let { selected = null, year = 2024, level: mapLevel = 'Countries', onselect } = $props();

	// Regions outside the European continent (overseas departments, Canary Islands, Ceuta, Melilla, Azores, Madeira)
	const NOT_IN_EUROPE = new Set([
		'FRY1', 'FRY2', 'FRY3', 'FRY4', 'FRY5', // Guadeloupe, Martinique, Guyane, La Réunion, Mayotte
		'ES70', 'ES63', 'ES64', // Canarias, Ceuta, Melilla
		'PT20', 'PT30' // Azores, Madeira
	]);

	let hovered = $state(null);
	let scroller = $state();

	// ---------- Which ranking to show ----------
	const regionCodes = new Set(regions.map((r) => r.code));
	const level = $derived(
		selected ? (regionCodes.has(selected) ? 'regions' : 'countries') : mapLevel === 'Regions' ? 'regions' : 'countries'
	);

	// Every country (or region) with a men and a women value, largest gap first
	const fullRanking = $derived(
		(level === 'countries' ? countries : regions)
			.filter((e) => e.year === year && !AGGREGATES.includes(e.code) && e.gap != null && !NOT_IN_EUROPE.has(e.code))
			.sort((a, b) => b.gap - a.gap || a.name.localeCompare(b.name))
	);

	// The regions of the country of the selected region (the "national" ranking)
	const selectedCountry = $derived(level === 'regions' && selected ? selected.slice(0, 2) : null);
	const national = $derived(selectedCountry ? fullRanking.filter((d) => d.country === selectedCountry) : []);
	const countryLabel = $derived(countryNames.get(selectedCountry) ?? selectedCountry);

	const ranking = $derived(
		// a selected region: only the regions of its own country; nothing selected: all areas of this level
		(selectedCountry ? national : fullRanking).map((d) => ({
			...d,
			fill: selected === null ? DEFAULT : d.code === selected ? SELECTED : OTHER
		}))
	);

	const order = $derived(ranking.map((d) => d.code));
	const eu = $derived(countries.find((e) => e.year === year && e.code === EU_CODE));

	// ---------- The selected item and where it stands ----------
	const rankEurope = $derived(selected ? fullRanking.findIndex((d) => d.code === selected) + 1 : 0); // 0 = not in the ranking
	const rankNational = $derived(selected && selectedCountry ? national.findIndex((d) => d.code === selected) + 1 : 0);
	const selectedEntry = $derived(rankEurope ? fullRanking[rankEurope - 1] : null);
	const selectedName = $derived(
		selectedEntry?.name ?? countryNames.get(selected) ?? regions.find((r) => r.code === selected)?.name ?? selected
	);
	const shownRank = $derived(selected ? order.indexOf(selected) + 1 : 0);

	// ---------- Layout ----------
	const barWidth = $derived(level === 'regions' ? 28 : 32); // pixels per bar
	// Room on the left for the first (rotated) name, so long names are not cut off.
	const marginLeft = $derived(Math.max(46, Math.round(tickLabel(order[0] ?? '').length * 6.5 * 0.71 + 10)));

	$effect(() => {
		if (scroller && shownRank) {
			scroller.scrollTo({
				left: Math.max(0, marginLeft + (shownRank - 0.5) * barWidth - scroller.clientWidth / 2),
				behavior: 'smooth'
			});
		}
	});

	// ---------- Interactions ----------
	const toggle = (code) => onselect?.(selected === code ? null : code);

	// ---------- Styling and formatting ----------
	const tickLabel = (code) => truncate(ranking.find((d) => d.code === code)?.name ?? code);

	const fmt = (n) => n.toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
	const fmtGap = (n) => `${n > 0 ? '+' : ''}${fmt(n)}`;
	const truncate = (text, max = 20) => (text.length > max ? text.slice(0, max - 1) + '…' : text);
	const flagText = (e) =>
		[...new Set([e.flags.men, e.flags.women].filter(Boolean))]
			.map((f) => `${f} = ${flagLabels[f] ?? f}`)
			.join('; ');
	// Warm greys that match the page: all bars, the selected bar, the other bars
	const DEFAULT = '#a49b8b';
	const SELECTED = '#333333';
	const OTHER = '#ddd8ce';
</script>

<div class="map-ranking">
	<p class="title">
		Gap between men and women, {level === 'countries'
			? 'countries'
			: selectedCountry
				? 'regions of ' + countryLabel
				: 'NUTS 2 regions'}, {year}
	</p>

	<p class="status" aria-live="polite">
		{#if hovered}
			<strong>{hovered.name}</strong>: men {fmt(hovered.men)} %, women {fmt(hovered.women)} %, gap
			<strong>{fmtGap(hovered.gap)} pp</strong>.
			{#if flagText(hovered)}<em>Eurostat flag: {flagText(hovered)}.</em>{/if}
		{:else if !selected}
			Click a {level === 'countries' ? 'country' : 'region'} on the map or a bar to see where it stands.
			{#if eu}European Union: men {fmt(eu.men)} %, women {fmt(eu.women)} %, gap {fmtGap(eu.gap)} pp.{/if}
		{:else if selectedEntry}
			<strong>{selectedName}</strong>{#if level === 'regions'}&nbsp;({countryNames.get(selectedEntry.country) ?? selectedEntry.country}){/if}:
			rank {rankEurope} of {fullRanking.length}{#if level === 'regions'}&nbsp;in Europe{#if rankNational && national.length > 1}, rank {rankNational} of {national.length} in {countryLabel}{/if}{/if}, gap
			<strong>{fmtGap(selectedEntry.gap)} pp</strong> (men {fmt(selectedEntry.men)} %, women {fmt(selectedEntry.women)} %).
		{:else}
			<strong>{selectedName}</strong>: no men/women data for {year}.
		{/if}
	</p>

	<div class="chart-scroll" bind:this={scroller} role="figure" aria-label="Bar chart ranking the gap between men and women in employment rate">
		{#if ranking.length}
			<div class="chart-inner">
				<Plot
					height={200}
					width={Math.max(330, ranking.length * barWidth + marginLeft)}
					{marginLeft}
					marginBottom={80}
					marginTop={8}
					x={{ domain: order, label: '', tickRotate: -45, wordwrap: false, tickFormat: tickLabel }}
					y={{ label: 'Gap (pp)', grid: true }}
				>
					<BarY
						data={ranking}
						x="code"
						y="gap"
						fill={(d) => d.fill}
						onmouseenter={(e, d) => (hovered = d)}
						onmouseleave={() => (hovered = null)}
						onclick={(e, d) => toggle(d.code)}
					/>
					<RuleY data={[0]} />
				</Plot>
			</div>
		{:else}
			<p class="empty">No data for this selection.</p>
		{/if}
	</div>
</div>

<style>
	.map-ranking {
		font-family: inherit;
	}
	.title {
		margin: 0 0 4px 0;
		font-size: 14px;
		font-weight: bold;
	}
	.status {
		margin: 0 0 4px 0;
		min-height: 4.2em;
		font-size: 13px;
		line-height: 1.4;
		color: #333;
	}
	.chart-scroll {
		width: 100%;
		overflow-x: auto;
		overflow-y: hidden;
	}
	.chart-inner {
		width: max-content;
	}
	.map-ranking :global(rect) {
		cursor: pointer;
	}
	.empty {
		padding: 2rem 0;
		text-align: center;
		color: #666;
	}
</style>
