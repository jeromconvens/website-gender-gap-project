<script>
	import { Plot, BarY, RuleY } from 'svelteplot';
	import { countries, regions, countryNames, flagLabels, AGGREGATES, EU_CODE } from './genderData.js';

	// Shared with the map. `selected` is a Eurostat code:
	//   country -> 'BE', 'EL' (Greece), ...      region -> NUTS 2 code such as 'BE10'
	// The ranking switches to countries or regions by itself, depending on what was selected.
	let { selected = $bindable(null), year = 2024 } = $props();

	// Regions outside the European continent (overseas departments, Canary Islands, Ceuta, Melilla, Azores, Madeira)
	const NOT_IN_EUROPE = new Set([
		'FRY1', 'FRY2', 'FRY3', 'FRY4', 'FRY5', // Guadeloupe, Martinique, Guyane, La Réunion, Mayotte
		'ES70', 'ES63', 'ES64', // Canarias, Ceuta, Melilla
		'PT20', 'PT30' // Azores, Madeira
	]);

	let chosenLevel = $state('countries'); // only used while nothing is selected
	let hovered = $state(null);
	let scroller = $state();

	// ---------- Which ranking to show ----------
	const regionCodes = new Set(regions.map((r) => r.code));
	const level = $derived(
		selected ? (regionCodes.has(selected) ? 'regions' : 'countries') : chosenLevel
	);

	// Every country (or region) with a men and a women value, largest gap first
	const ranking = $derived(
		(level === 'countries' ? countries : regions)
			.filter((e) => e.year === year && !AGGREGATES.includes(e.code) && e.gap != null && !NOT_IN_EUROPE.has(e.code))
			.sort((a, b) => b.gap - a.gap || a.name.localeCompare(b.name))
			.map((d) => ({
				...d,
				// NEW (story page): the other regions of the same country in light green, so you see them in the ranking
				fill:
					selected === null
						? BLUE
						: d.code === selected
							? GREEN
							: level === 'regions' && d.country === selected.slice(0, 2)
								? LIGHT_GREEN
								: GREY
			}))
	);

	const order = $derived(ranking.map((d) => d.code));
	const entryByCode = $derived(new Map(ranking.map((d) => [d.code, d])));
	const eu = $derived(countries.find((e) => e.year === year && e.code === EU_CODE));

	// ---------- The selected item and where it stands ----------
	const rank = $derived(selected ? order.indexOf(selected) + 1 : 0); // 0 = not in the ranking
	const selectedEntry = $derived(rank ? entryByCode.get(selected) : null);
	const selectedName = $derived(
		selectedEntry?.name ??
			countryNames.get(selected) ??
			regions.find((r) => r.code === selected)?.name ??
			selected
	);

	// ---------- Layout ----------
	const barWidth = $derived(level === 'regions' ? 36 : 40); // pixels per bar

	// NEW (story page): room on the left for the first (rotated) name, so long names are not cut off.
	// A name of n letters at 45 degrees needs about n * 6.5 * 0.71 pixels to the left of its bar.
	const marginLeft = $derived(Math.max(60, Math.round((tickLabel(order[0] ?? '').length * 6.5 * 0.71) + 10)));

	$effect(() => {
		if (scroller && rank) {
			scroller.scrollTo({
				left: Math.max(0, marginLeft + (rank - 0.5) * barWidth - scroller.clientWidth / 2), // NEW: marginLeft
				behavior: 'smooth'
			});
		}
	});

	// ---------- Interactions ----------
	const toggle = (code) => (selected = selected === code ? null : code);

	function chooseLevel(next) {
		chosenLevel = next;
		selected = null; // a selection belongs to one level only
	}

	// ---------- Styling and formatting ----------
	const tickLabel = (code) => truncate(entryByCode.get(code)?.name ?? code);

	const fmt = (n) => n.toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
	const fmtGap = (n) => `${n > 0 ? '+' : ''}${fmt(n)}`;
	const truncate = (text, max = 26) => (text.length > max ? text.slice(0, max - 1) + '…' : text);
	const flagText = (e) =>
		[...new Set([e.flags.men, e.flags.women].filter(Boolean))]
			.map((f) => `${f} = ${flagLabels[f] ?? f}`)
			.join('; ');
	// Adding the colours
	const BLUE = '#2563eb';
	const GREEN = '#0a6b36';
	const GREY = '#cbd5e1';
	const LIGHT_GREEN = '#9fd8b5'; // NEW (story page): the other regions of the selected country
</script>

<section class="gap-ranking">
	<h2>
		Gap between men and women in employment rate, {level === 'countries' ? 'countries' : 'NUTS 2 regions'}, {year}
	</h2>
	<p class="subtitle">
		Ranked by the difference (men minus women, in percentage points). Employed persons aged 15-64 as a share of the
		population of the same age and sex.
	</p>

	<div class="controls">
		<!-- NEW (story page): own radio name "level-bars", because both rankings are on one page and radios
		     with the same name would switch each other off. -->
		<fieldset>
			<legend>Show</legend>
			<label>
				<input type="radio" name="level-bars" checked={level === 'countries'} onchange={() => chooseLevel('countries')} />
				Countries
			</label>
			<label>
				<input type="radio" name="level-bars" checked={level === 'regions'} onchange={() => chooseLevel('regions')} />
				NUTS 2 regions
			</label>
		</fieldset>

		{#if selected}
			<button type="button" onclick={() => (selected = null)}>Clear selection</button>
		{/if}
	</div>

	<p class="status" aria-live="polite">
		{#if !selected}
			Select a {level === 'countries' ? 'country' : 'region'} on the map or click a dot to see where it stands.
		{:else if selectedEntry}
			<strong>{selectedName}</strong>{#if level === 'regions'}&nbsp;({countryNames.get(selectedEntry.country) ?? selectedEntry.country}){/if}: rank {rank} of {ranking.length}, gap
			<strong>{fmtGap(selectedEntry.gap)} pp</strong> (men {fmt(selectedEntry.men)} %, women {fmt(selectedEntry.women)} %).
			<!-- NEW (story page): what the light green bars are -->
			{#if level === 'regions'}<span class="light">Light green = the other regions of {countryNames.get(selectedEntry.country) ?? selectedEntry.country}.</span>{/if}
		{:else}
			<strong>{selectedName}</strong>: no men/women data for {year}.
		{/if}
	</p>

	<div class="chart-scroll" bind:this={scroller} role="figure" aria-label="Bar chart ranking the gap between men and women in employment rate">
		{#if ranking.length}
			<div class="chart-inner">
				<!-- NEW (story page): x label '' instead of null, because SveltePlot 0.14 still showed the title "code". -->
				<Plot
					height={400}
					width={Math.max(750, ranking.length * barWidth + marginLeft)}
					{marginLeft}
					marginBottom={120}
					x={{ domain: order, label: '', tickRotate: -45, wordwrap: false, tickFormat: tickLabel }}
					y={{ label: 'Gap in percentage points (men minus women)', grid: true }}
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

	<p class="hint">
		{#if hovered}
			<strong>{hovered.name}</strong>: men {fmt(hovered.men)} %, women {fmt(hovered.women)} %, gap
			<strong>{fmtGap(hovered.gap)} pp</strong>.
			{#if flagText(hovered)}<em>Eurostat flag: {flagText(hovered)}.</em>{/if}
		{:else if eu}
			European Union: men {fmt(eu.men)} %, women {fmt(eu.women)} %, gap {fmtGap(eu.gap)} pp.
		{/if}
	</p>

	<p class="caption">
		<!-- NEW (story page): a short source -->
		Source: Eurostat, EU Labour Force Survey.
	</p>
</section>

<style>
	.gap-ranking {
		font-family: inherit; /* NEW (story page): the font of the page */
		max-width: 1000px;
		margin: 0 auto;
		padding: 1rem;
	}
	h2 {
		margin: 0;
		font-size: 1.2rem;
	}
	.subtitle {
		margin: 0.25rem 0 0.75rem;
		color: #555;
		font-size: 0.9rem;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.5rem;
		align-items: center;
		font-size: 0.9rem;
	}
	.controls fieldset {
		border: none;
		margin: 0;
		padding: 0;
		display: flex;
		gap: 1rem;
	}
	.controls legend {
		float: left;
		margin-right: 0.75rem;
		padding: 0;
		font-size: 0.85rem;
		color: #444;
	}
	.controls label {
		display: flex;
		gap: 0.3rem;
		align-items: center;
		cursor: pointer;
	}
	button {
		padding: 0.3rem 0.6rem;
		font-size: 0.85rem;
	}
	.swatch {
		display: inline-block;
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 50%;
		margin: 0 0.3rem 0 0.8rem;
	}
	.swatch:first-child {
		margin-left: 0;
	}
	.status {
		margin: 0.6rem 0;
		min-height: 1.5em;
		font-size: 0.95rem;
	}
	/* NEW (story page): the note about the light green bars */
	.status .light {
		color: #2f7d4f;
	}
	.chart-scroll {
	width: 100%;
	overflow-x: auto;
	overflow-y: hidden;
	}
	.chart-inner {
		width: max-content;
	}
	.gap-ranking :global(rect) {
		cursor: pointer;
	}
	.empty {
		padding: 3rem 0;
		text-align: center;
		color: #666;
	}
	.hint {
		margin: 0.4rem 0;
		min-height: 2.6em;
		font-size: 0.85rem;
		color: #555;
	}
	.caption {
		margin: 0.5rem 0 0;
		font-size: 0.8rem;
		color: #666;
	}
</style>
