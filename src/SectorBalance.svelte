<script module>
	// The name of a sector inside a sentence: small letters, but ICT stays in capitals (like in PieCharts.svelte).
	function sectorText(sector) {
		return sector === "ICT" ? "ICT" : sector.toLowerCase();
	}
</script>

<script>
	// NEW chart: in every sector, how many of the workers are women (purple) and how many are men (orange)?
	// It follows the selected area of the map. The pies show where women and men work; this chart shows the
	// same data the other way round: who works in each sector. Sorted from the most "female" to the most "male" sector.
	import { Plot, BarX, Text, RuleX } from "svelteplot";
	import {
		sectorBalance,
		euCode,
		placeName,
		placeInSentence,
	} from "./readData.js";
	import { menColor, womenColor } from "./helpers.js";

	let { code } = $props();

	// Margins of the plot. The longest sector label ("Trade, transport & hotels") needs about 140px,
	// so the left margin is only a little bigger. The right margin leaves room for the "100" of the axis.
	const left = 155;
	const right = 25;

	// A region without sector data shows its country, and if that has none either, the EU.
	let shownCode = $derived.by(() => {
		if (sectorBalance(code).length > 0) return code;
		if (code && sectorBalance(code.slice(0, 2)).length > 0)
			return code.slice(0, 2);
		return euCode;
	});
	let rows = $derived(sectorBalance(shownCode));
	// A band scale draws the first sector at the bottom, so reverse() puts the most female sector on top.
	let order = $derived(rows.map((d) => d.sector).reverse());
	let most = $derived(rows[0]);
	let least = $derived(rows[rows.length - 1]);
</script>

<div class="balance">
	<h3>Who works in each sector in {placeInSentence(shownCode)}?</h3>
	{#if shownCode !== code}
		<p class="warn">
			Eurostat publishes no sectors for {placeName(code)}, so this shows {placeInSentence(
				shownCode,
			)} as a whole.
		</p>
	{/if}
	{#if most && least}
		<p class="sub">
			In {sectorText(most.sector)},
			<b class="women">{Math.round(most.women)} out of 100</b>
			workers are women. In
			{sectorText(least.sector)},
			<b class="men">{Math.round(least.men)} out of 100</b> are men.
		</p>
	{/if}
	<!-- {#key} draws the chart again when the sectors change (11 for a country, 9 for a region),
	     so the old sector order is never used with the new sectors. -->
	<!-- The title of the axis is above the chart (not inside it), so it never runs into the "50" of the axis.
	     The padding is the same as the margins of the plot, so the middle of this row is the 50% line. -->
	<div
		class="axis-title"
		style="padding-left: {left}px; padding-right: {right}px"
	>
		<span class="women">← % women</span><span class="men">% men →</span>
	</div>
	{#key order.join()}
		<Plot
			height={rows.length * 34 + 50}
			marginLeft={left}
			marginRight={right}
			marginTop={24}
			x={{
				domain: [0, 100],
				axis: "top",
				label: "",
				ticks: [0, 25, 50, 75, 100],
			}}
			y={{ domain: order, label: "", tickSize: 0 }}
		>
			<BarX
				data={rows}
				y="sector"
				x1={0}
				x2="women"
				fill={womenColor}
				inset={2}
			/>
			<BarX
				data={rows}
				y="sector"
				x1="women"
				x2={100}
				fill={menColor}
				inset={2}
			/>
			<RuleX
				data={[50]}
				stroke="white"
				strokeDasharray="3,3"
				strokeWidth={1.5}
			/>
			<Text
				data={rows}
				y="sector"
				x={1.5}
				text={(d) => Math.round(d.women) + "%"}
				textAnchor="start"
				fill="white"
				fontWeight="bold"
				fontSize={12}
			/>
			<Text
				data={rows}
				y="sector"
				x={98.5}
				text={(d) => Math.round(d.men) + "%"}
				textAnchor="end"
				fill="white"
				fontWeight="bold"
				fontSize={12}
			/>
		</Plot>
	{/key}
</div>

<style>
	h3 {
		font-size: 19px;
		margin: 0 0 6px 0;
	}
	.sub {
		font-size: 15px;
		line-height: 1.5;
		margin: 0 0 8px 0;
		color: #333;
	}
	.warn {
		font-size: 13px;
		color: #8a5a00;
		margin: 0 0 6px 0;
	}
	.women {
		color: #542788;
	}
	.men {
		color: #b35806;
	}
	.axis-title {
		display: flex;
		justify-content: center;
		gap: 26px;
		font-size: 12px;
		margin: 10px 0 0 0;
	}
	.balance :global(rect) {
		transition:
			width 0.6s ease,
			x 0.6s ease;
	}
</style>
