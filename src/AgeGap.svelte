<script>
	// NEW chart (chapter 5): at what age does the gap grow? For every age group of 5 years: how many out of 100 men
	// and how many out of 100 women of that age have a job (Eurostat, EU Labour Force Survey, lfsa_ergan, 2025).
	// Top: the two lines, the light band between them is the gap. Bottom: the size of the gap per age group, in the
	// colours of the map. The lines draw themselves from young to old when the chart scrolls into view.
	// It follows the selected area of the page (a region gets the numbers of its country).
	import {
		Plot,
		Line,
		Dot,
		AreaY,
		Text,
		RuleX,
		RuleY,
		Rect,
	} from "svelteplot";
	import {
		ageRates,
		ageYear,
		euCode,
		placeName,
		placeInSentence,
		formatPoints,
	} from "./readData.js";
	import {
		menColor,
		womenColor,
		indicators,
		thresholdColor,
	} from "./helpers.js";

	let { code } = $props();

	const gapScale = indicators["Gap: men minus women"];

	// The area of the chart: the selected country, the country of a selected region, or else the EU.
	let shownCode = $derived.by(() => {
		if (code && ageRates[code] !== undefined) return code;
		if (code && ageRates[code.slice(0, 2)] !== undefined)
			return code.slice(0, 2);
		return euCode;
	});
	let allRows = $derived(ageRates[shownCode]);

	// The animation: "shown" = how many age groups are drawn. It goes up by 1 every 0.35 seconds.
	let shown = $state(0);
	let timer;
	let rows = $derived(allRows.slice(0, shown));
	let lastRow = $derived(rows[rows.length - 1]);

	function play() {
		clearInterval(timer);
		shown = 1;
		timer = setInterval(function () {
			if (shown >= allRows.length) {
				clearInterval(timer);
			} else {
				shown = shown + 1;
			}
		}, 350);
	}

	// Start the animation once, when the chart scrolls into view (IntersectionObserver, MDN).
	function playWhenVisible(node) {
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries[0].isIntersecting) {
					play();
					observer.disconnect();
				}
			},
			{ threshold: 0.4 },
		);
		observer.observe(node);
		return {
			destroy() {
				observer.disconnect();
				clearInterval(timer);
			},
		};
	}

	// The gap in words: "6.8 points", or "women 1.2 points ahead" when more women than men have a job.
	function gapWords(gap) {
		return gap >= 0
			? formatPoints(gap)
			: "women " + formatPoints(gap) + " ahead";
	}
	let before30 = $derived(allRows.find((d) => d.age === "25-29"));
	let after30 = $derived(allRows.find((d) => d.age === "30-34"));

	// The axis: the ages 15, 20, ... 70 (an age group of 5 years sits between two ticks).
	const ageTicks = [15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70];
</script>

<div class="age" use:playWhenVisible>
	<div class="top">
		<h3>Employment rate by age, {placeInSentence(shownCode)}, {ageYear}</h3>
		<button class="replay" onclick={play}>▶ Play again</button>
	</div>
	{#if code && shownCode !== code && code !== euCode}
		<p class="warn">
			Eurostat has no age groups for {placeName(code)}, so this shows {placeInSentence(
				shownCode,
			)} as a whole.
		</p>
	{/if}
	{#if before30 && after30}
		<p class="sub">
			At 25-29 the gap is {gapWords(before30.gap)}, at 30-34 it is {gapWords(
				after30.gap,
			)}.
		</p>
	{/if}

	<!-- the ages are on the axis of the bars underneath, so this chart has no x axis -->
	<Plot
		height={290}
		marginLeft={44}
		marginRight={70}
		marginBottom={8}
		x={{ domain: [15, 70], axis: false }}
		y={{
			domain: [0, 100],
			ticks: [0, 25, 50, 75, 100],
			grid: true,
			label: "↑ Has a job (%)",
		}}
	>
		<!-- age 30: a thin dashed line, in both charts -->
		<RuleX data={[30]} stroke="#999" strokeDasharray="4,4" />
		<Text
			data={[30]}
			x={(d) => d}
			y={100}
			text="age 30"
			textAnchor="start"
			dx={5}
			dy={2}
			fontSize={12}
			fill="#777"
		/>
		<!-- the gap: the band between the women line (y1) and the men line (y2) -->
		<AreaY
			data={rows}
			x="mid"
			y1="women"
			y2="men"
			fill={menColor}
			fillOpacity={0.14}
		/>
		<Line data={rows} x="mid" y="men" stroke={menColor} strokeWidth={3} />
		<Line
			data={rows}
			x="mid"
			y="women"
			stroke={womenColor}
			strokeWidth={3}
		/>
		<Dot
			data={rows}
			x="mid"
			y="men"
			r={4.5}
			fill={menColor}
			stroke="white"
		/>
		<Dot
			data={rows}
			x="mid"
			y="women"
			r={4.5}
			fill={womenColor}
			stroke="white"
		/>
		<!-- the names at the end of the lines, they walk along while the lines are drawn -->
		{#if lastRow}
			<Text
				data={[lastRow]}
				x="mid"
				y="men"
				text="Men"
				textAnchor="start"
				dx={9}
				dy={lastRow.men >= lastRow.women ? -6 : 6}
				fill={menColor}
				fontSize={13}
			/>
			<Text
				data={[lastRow]}
				x="mid"
				y="women"
				text="Women"
				textAnchor="start"
				dx={9}
				dy={lastRow.men >= lastRow.women ? 6 : -6}
				fill={womenColor}
				fontSize={13}
			/>
		{/if}
	</Plot>

	<!-- The size of the gap per age group: a bar from 0 to the gap, in the colours of the map legend. -->
	<Plot
		height={135}
		marginLeft={44}
		marginRight={70}
		marginTop={22}
		x={{
			domain: [15, 70],
			ticks: ageTicks,
			label: "Age →",
			labelAnchor: "center",
			tickFormat: (d) => String(d),
		}}
		y={{
			domain: [
				Math.min(0, ...allRows.map((d) => d.gap)),
				Math.max(15, ...allRows.map((d) => d.gap)),
			],
			axis: false,
		}}
	>
		<RuleX data={[30]} stroke="#999" strokeDasharray="4,4" />
		<Rect
			data={rows}
			x1={(d) => d.from + 0.7}
			x2={(d) => d.from + 4.3}
			y1={0}
			y2="gap"
			fill={(d) => thresholdColor(d.gap, gapScale)}
		/>
		<RuleY data={[0]} stroke="#555" />
		<Text
			data={rows}
			x="mid"
			y="gap"
			text={(d) => (d.gap > 0 ? "+" : "") + Math.round(d.gap)}
			dy={(d) => (d.gap >= 0 ? -8 : 8)}
			fontSize={12}
			fill="#333"
		/>
		<Text
			data={[{ x: 15 }]}
			x="x"
			y={0}
			text="gap"
			textAnchor="end"
			dx={-8}
			dy={-4}
			fontSize={12}
			fill="#777"
		/>
	</Plot>
	<p class="note">
		Each dot is an age group of 5 years (for example 30-34). The light band
		between the lines is the gap; the bars show its size in points (men
		minus women), in the colours of the map. Source: Eurostat, EU Labour
		Force Survey,
		{ageYear}.
	</p>
</div>

<style>
	.top {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 12px;
		flex-wrap: wrap;
	}
	h3 {
		font-size: 19px;
		margin: 0 0 6px 0;
	}
	.sub {
		font-size: 15px;
		line-height: 1.5;
		margin: 0 0 6px 0;
		color: #333;
	}
	.warn {
		font-size: 13px;
		color: #8a5a00;
		margin: 0 0 6px 0;
	}
	.replay {
		font-family: inherit;
		font-size: 13px;
		padding: 5px 12px;
		border: 1px solid #bbb;
		border-radius: 999px;
		background: white;
		cursor: pointer;
	}
	.note {
		font-size: 13px;
		color: #777;
	}
</style>
