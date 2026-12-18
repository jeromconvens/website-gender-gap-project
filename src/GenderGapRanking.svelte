<script>
	import { Plot, Dot, RuleY } from 'svelteplot';
	import { countries, regions, countryNames, flagLabels, AGGREGATES, EU_CODE } from './genderData.js';

	// Shared with the map. `selected` is a Eurostat code:
	//   country -> 'BE', 'EL' (Greece), ...      region -> NUTS 2 code such as 'BE10'
	// The ranking switches to countries or regions by itself, depending on what was selected.
	// NEW (story page): menColor and womenColor can be given by the page, so all charts use the same colours.
	let { selected = $bindable(null), year = 2024, menColor = '#2563eb', womenColor = '#e11d48' } = $props();

	const MEN = $derived(menColor);
	const WOMEN = $derived(womenColor);

	// NEW (story page): the same list as in the bar ranking, so both rankings count the same regions
	// (regions outside the European continent are not on the map either).
	const NOT_IN_EUROPE = new Set(['FRY1', 'FRY2', 'FRY3', 'FRY4', 'FRY5', 'ES70', 'ES63', 'ES64', 'PT20', 'PT30']);

	let chosenLevel = $state('countries'); // only used while nothing is selected
	// NEW (story page): the regions of one country only, not all 280 regions at once.
	let chosenCountry = $state('BE');
	let hovered = $state(null);
	let scroller = $state();
	let boxWidth = $state(0); // measured width of the chart box

	// ---------- Which ranking to show ----------
	const regionCodes = new Set(regions.map((r) => r.code));
	const level = $derived(
		selected ? (regionCodes.has(selected) ? 'regions' : 'countries') : chosenLevel
	);

	// NEW (story page): the country of the regions. A region selected on the map shows the regions of its country;
	// a country selected on the map is remembered, so "NUTS 2 regions" then shows its regions.
	const focusCountry = $derived(selected && regionCodes.has(selected) ? selected.slice(0, 2) : chosenCountry);
	$effect(() => {
		if (selected && !regionCodes.has(selected) && regions.some((r) => r.country === selected)) {
			chosenCountry = selected;
		}
	});
	// NEW: the countries with more than one region with data in this year, for the dropdown
	const regionCountries = $derived(
		[...new Set(regions.filter((r) => r.year === year && r.gap != null).map((r) => r.country))]
			.filter((c) => regions.filter((r) => r.country === c && r.year === year && r.gap != null).length > 1)
			.sort((a, b) => (countryNames.get(a) ?? a).localeCompare(countryNames.get(b) ?? b))
	);
	function chooseCountry(code) {
		chosenCountry = code;
		chosenLevel = 'regions';
		if (selected && regionCodes.has(selected) && !selected.startsWith(code)) {
			selected = null;
		}
	}

	// Every country (or region) with a men and a women value, largest gap first
	const ranking = $derived(
		(level === 'countries' ? countries : regions.filter((r) => r.country === focusCountry)) // NEW: one country
			.filter((e) => e.year === year && !AGGREGATES.includes(e.code) && e.gap != null && !NOT_IN_EUROPE.has(e.code))
			.sort((a, b) => b.gap - a.gap || a.name.localeCompare(b.name))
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
	const rowHeight = $derived(level === 'regions' ? 24 : 22); // NEW (story page): regions 24 instead of 15, only one country now
	const MARGIN_Y = 40;
	const xDomain = $derived([
		Math.floor(Math.min(...ranking.map((d) => d.women)) / 10) * 10,
		Math.ceil(Math.max(...ranking.map((d) => d.men)) / 10) * 10
	]);

	// Scroll the selected row into view, so the person sees where it stands
	$effect(() => {
		if (scroller && rank) {
			scroller.scrollTo({
				top: Math.max(0, MARGIN_Y + (rank - 1) * rowHeight - scroller.clientHeight / 2),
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
	const dim = (d) => (selected === null || d.code === selected ? 1 : 0.2);
	const radius = (d) => (d.code === selected ? 7 : 4.5);

	const fmt = (n) => n.toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
	const fmtGap = (n) => `${n > 0 ? '+' : ''}${fmt(n)}`;
	const truncate = (text, max = 26) => (text.length > max ? text.slice(0, max - 1) + '…' : text);
	const tickLabel = (code) => {
		const e = entryByCode.get(code);
		if (!e) return code;
		const name = level === 'regions' ? `${truncate(e.name)} (${code})` : e.name;
		return `${name}   ${fmtGap(e.gap)} pp`;
	};
	const flagText = (e) =>
		[...new Set([e.flags.men, e.flags.women].filter(Boolean))]
			.map((f) => `${f} = ${flagLabels[f] ?? f}`)
			.join('; ');
</script>

<section class="gap-ranking">
	<!-- NEW (story page): in region mode the title names the country -->
	<h2>
		Gap between men and women in employment rate, {level === 'countries' ? 'countries' : 'NUTS 2 regions of ' + (countryNames.get(focusCountry) ?? focusCountry)}, {year}
	</h2>
	<p class="subtitle">
		Ranked by the difference (men minus women, in percentage points). Employed persons aged 15-64 as a share of the
		population of the same age and sex.
	</p>

	<div class="controls">
		<span class="legend">
			<span class="swatch" style="background: {MEN}"></span>Men
			<span class="swatch" style="background: {WOMEN}"></span>Women
		</span>

		<!-- NEW (story page): own radio name "level-dumbbell", because both rankings are on one page and radios
		     with the same name would switch each other off. -->
		<fieldset>
			<legend>Show</legend>
			<label>
				<input type="radio" name="level-dumbbell" checked={level === 'countries'} onchange={() => chooseLevel('countries')} />
				Countries
			</label>
			<label>
				<input type="radio" name="level-dumbbell" checked={level === 'regions'} onchange={() => chooseLevel('regions')} />
				NUTS 2 regions
			</label>
		</fieldset>

		<!-- NEW (story page): in region mode, choose the country of the regions -->
		{#if level === 'regions'}
			<label class="country-select">
				Regions of
				<select value={focusCountry} onchange={(e) => chooseCountry(e.currentTarget.value)}>
					{#each regionCountries as c}
						<option value={c}>{countryNames.get(c) ?? c}</option>
					{/each}
				</select>
			</label>
		{/if}

		{#if selected}
			<button type="button" onclick={() => (selected = null)}>Clear selection</button>
		{/if}
	</div>

	<p class="status" aria-live="polite">
		{#if !selected}
			Select a {level === 'countries' ? 'country' : 'region'} on the map or click a dot to see where it stands.
		{:else if selectedEntry}
			<strong>{selectedName}</strong>: rank {rank} of {ranking.length}, gap
			<strong>{fmtGap(selectedEntry.gap)} pp</strong> (men {fmt(selectedEntry.men)} %, women {fmt(selectedEntry.women)} %).
		{:else}
			<strong>{selectedName}</strong>: no men/women data for {year}.
		{/if}
	</p>

	<!-- NEW (story page): y label '' instead of null, because SveltePlot 0.14 still showed the title "code". -->
	<div class="chart-scroll" bind:this={scroller} bind:clientWidth={boxWidth} role="figure" aria-label="Dumbbell chart of the employment rate of men and women">
		{#if ranking.length}
			<Plot
				width={Math.max(700, boxWidth)}
				height={ranking.length * rowHeight + 2 * MARGIN_Y}
				marginTop={MARGIN_Y}
				marginBottom={MARGIN_Y}
				marginLeft={level === 'regions' ? 260 : 210}
				x={{ domain: xDomain, label: 'Employment rate in %', grid: true, axis: 'both' }}
				y={{ domain: order, label: '', tickFormat: tickLabel }}
				opacity={{ domain: [0, 1] }}
			>
				<!-- NEW (story page): opacity domain [0, 1], otherwise SveltePlot 0.14 stretches the dim values 0.2-1 to 0-1
				     and the dimmed dots become invisible. -->
				<RuleY data={ranking} y="code" x1="women" x2="men" stroke="#94a3b8" strokeWidth={2.5} opacity={dim} />
				<Dot
					data={ranking}
					x="women"
					y="code"
					r={radius}
					fill={WOMEN}
					opacity={dim}
					onmouseenter={(e, d) => (hovered = d)}
					onmouseleave={() => (hovered = null)}
					onclick={(e, d) => toggle(d.code)}
				/>
				<Dot
					data={ranking}
					x="men"
					y="code"
					r={radius}
					fill={MEN}
					opacity={dim}
					onmouseenter={(e, d) => (hovered = d)}
					onmouseleave={() => (hovered = null)}
					onclick={(e, d) => toggle(d.code)}
				/>
			</Plot>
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
	.chart-scroll {
		width: 100%;
		/* NEW (story page): no max-height, so all countries are visible at once (regions: only one country) */
		overflow: auto;
		border: 1px solid #e2e8f0;
	}
	.gap-ranking :global(circle) {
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
</style>
