<script>
	// NEW chart: every dot is a country. Across = the employment rate of men, up = the employment rate of women.
	// On the diagonal line men and women work equally often; the further a dot is under the line, the bigger the
	// gap. Press play: the dots move smoothly from 2014 to 2025 (a Tween from svelte/motion goes between the years).
	// The selected country (from the map or the line chart above) is highlighted, with its path through the years.
	// (The dots themselves cannot be clicked: the area is chosen on the map.)
	import { Plot, Dot, Line, Text } from "svelteplot";
	import { Tween } from "svelte/motion";
	import { cubicInOut } from "svelte/easing";
	import { places, euCode, countryName, formatRate, formatPoints } from "./readData.js";
	import { indicators, thresholdColor } from "./helpers.js";

	const gapScale = indicators["Gap: men minus women"];

	// The countries and the EU, with men and women, sorted by year.
	const rows = places
		.filter((d) => (d.level === "Countries" || d.level === "EU") && d.empMen !== undefined && d.empWomen !== undefined)
		.sort((a, b) => a.year - b.year);
	const codes = [...new Set(rows.map((d) => d.code))];
	const years = [...new Set(rows.map((d) => d.year))].sort((a, b) => a - b);
	const firstYear = years[0];
	const lastYear = years[years.length - 1];

	// The year, the play button and the slider are on the page, next to the country selector (bind:year, bind:playing,
	// and the page calls play() and slide() of this component).
	let { selectedCode, year = $bindable(firstYear), playing = $bindable(false) } = $props();
	let timer;
	const time = new Tween(firstYear, { duration: 750, easing: cubicInOut });

	// The value of every country at a year between two years, for example 2016.4 = 60% of 2016 + 40% of 2017.
	function rowsAt(t) {
		const before = Math.floor(t);
		const after = Math.min(lastYear, before + 1);
		const part = t - before;
		const result = [];
		for (const code of codes) {
			const a = rows.find((d) => d.code === code && d.year === before);
			const b = rows.find((d) => d.code === code && d.year === after) || a;
			if (a === undefined || b === undefined) {
				continue;
			}
			const men = a.empMen + (b.empMen - a.empMen) * part;
			const women = a.empWomen + (b.empWomen - a.empWomen) * part;
			result.push({ code: code, name: countryName(code), men: men, women: women, gap: men - women });
		}
		return result;
	}

	let dots = $derived(rowsAt(time.current));

	// A selected region is shown with its country (the first 2 letters of its code).
	let focusCode = $derived(selectedCode && selectedCode !== euCode ? selectedCode.slice(0, 2) : "");
	let focus = $derived(dots.find((d) => d.code === focusCode));
	let euDot = $derived(dots.find((d) => d.code === euCode));

	// The path of the selected country from the first year to now.
	let trail = $derived(
		rows
			.filter((d) => d.code === focusCode && d.year <= time.current)
			.map((d) => ({ men: d.empMen, women: d.empWomen })),
	);

	// The labels: the EU, the selected country, and the biggest and smallest gap.
	let labelled = $derived.by(() => {
		const sorted = [...dots].filter((d) => d.code !== euCode).sort((a, b) => b.gap - a.gap);
		const codesToLabel = [euCode, focusCode, sorted[0]?.code, sorted[sorted.length - 1]?.code];
		return dots.filter((d) => codesToLabel.includes(d.code));
	});

	// 2020, the year of COVID-19: almost every country lost jobs. While the animation is around 2020, a grey line
	// shows for every country where its dot was in 2019, and a box explains the drop. All numbers come from the data.
	const dropYear = 2020;
	const rowOf = (code, y) => rows.find((d) => d.code === code && d.year === y);
	const countryCodes = codes.filter((c) => c !== euCode && rowOf(c, dropYear - 1) && rowOf(c, dropYear));
	const droppedBoth = countryCodes.filter((c) => {
		const a = rowOf(c, dropYear - 1);
		const b = rowOf(c, dropYear);
		return b.empMen < a.empMen && b.empWomen < a.empWomen;
	}).length;
	// The countries where men and women were back at (or above) their 2019 level two years later.
	const backIn2022 = countryCodes.filter((c) => {
		const a = rowOf(c, dropYear - 1);
		const b = rowOf(c, dropYear + 2);
		return b && b.empMen >= a.empMen && b.empWomen >= a.empWomen;
	}).length;
	const euBefore = rowOf(euCode, dropYear - 1);
	const euDrop = rowOf(euCode, dropYear);
	let showDrop = $derived(time.current > dropYear - 0.7 && time.current < dropYear + 0.7);
	// Two points per country (2019 and now), one after the other, so the Line mark draws one short line per country.
	let dropLines = $derived(
		showDrop
			? dots
					.filter((d) => countryCodes.includes(d.code))
					.flatMap((d) => {
						const a = rowOf(d.code, dropYear - 1);
						return [
							{ code: d.code, men: a.empMen, women: a.empWomen },
							{ code: d.code, men: d.men, women: d.women },
						];
					})
			: [],
	);

	// The lines of equal gaps: on the line "10 points" men are 10 points ahead of women.
	const gapLines = [0, 10, 20, 30].map((gap) => ({
		gap: gap,
		points: [
			{ men: Math.max(55, 30 + gap), women: Math.max(55, 30 + gap) - gap },
			{ men: Math.min(90, 85 + gap), women: Math.min(90, 85 + gap) - gap },
		],
	}));

	export function play() {
		if (playing) {
			stop();
			return;
		}
		playing = true;
		if (year >= lastYear) {
			year = firstYear;
			time.set(firstYear, { duration: 0 });
		}
		let pause = 0;
		timer = setInterval(function () {
			// stay 2 extra steps on 2020, so there is time to read the box
			if (year === dropYear && pause < 2) {
				pause = pause + 1;
				return;
			}
			if (year >= lastYear) {
				stop();
			} else {
				year = year + 1;
				time.target = year;
			}
		}, 800);
	}
	function stop() {
		playing = false;
		clearInterval(timer);
	}
	export function slide() {
		stop();
		time.target = year;
	}

	// Start the animation once, when the chart scrolls into view (IntersectionObserver, MDN).
	function playWhenVisible(node) {
		const observer = new IntersectionObserver((entries) => {
			if (entries[0].isIntersecting) {
				play();
				observer.disconnect();
			}
		}, { threshold: 0.5 });
		observer.observe(node);
		return {
			destroy() {
				observer.disconnect();
				clearInterval(timer);
			},
		};
	}
</script>

<div class="scatter" use:playWhenVisible>
	<p class="focus">
		{#if focus}
			<b>{focus.name}</b> in {Math.round(time.current)}: men {formatRate(focus.men)}, women {formatRate(focus.women)},
			{focus.gap >= 0 ? "gap " + formatPoints(focus.gap) : "women " + formatPoints(focus.gap) + " ahead"}.
		{:else if euDot}
			<b>EU-27</b> in {Math.round(time.current)}: men {formatRate(euDot.men)}, women {formatRate(euDot.women)}, gap
			{formatPoints(euDot.gap)}.
		{/if}
	</p>

	<div class="plot-wrap">
	{#if showDrop}
		<div class="drop-box">
			<b>{dropYear}: COVID-19</b><br />
			Most dots jump down and to the left: in {droppedBoth} of {countryCodes.length} countries fewer men <i>and</i>
			fewer women had a job than in {dropYear - 1}.<br />
			EU: men {formatRate(euBefore.empMen)} → {formatRate(euDrop.empMen)}, women {formatRate(euBefore.empWomen)} →
			{formatRate(euDrop.empWomen)}.<br />
			<span class="grey">Grey lines = where each country was in {dropYear - 1}.</span> By {dropYear + 2},
			{backIn2022} countries were back.
		</div>
	{/if}
	<Plot
		height={460}
		marginLeft={50}
		marginRight={90}
		marginBottom={44}
		x={{ domain: [55, 90], label: "Employment rate of men (%) →", labelAnchor: "center", grid: true }}
		y={{ domain: [30, 85], label: "↑ Employment rate of women (%)", grid: true }}
	>
		<!-- the big year in the background -->
		<Text data={[Math.round(time.current)]} text={(d) => String(d)} frameAnchor="bottom-right" dx={-10} dy={-10} fontSize={96} fontWeight="bold" fill="#000" fillOpacity={0.06} />
		{#each gapLines as line}
			<Line data={line.points} x="men" y="women" stroke={line.gap === 0 ? "#542788" : "#bbb"} strokeWidth={line.gap === 0 ? 2 : 1} strokeDasharray={line.gap === 0 ? "" : "4,4"} />
			<Text
				data={[line.points[1]]}
				x="men"
				y="women"
				text={line.gap === 0 ? "equal" : line.gap + " pts gap"}
				textAnchor="start"
				dx={6}
				fill={line.gap === 0 ? "#542788" : "#888"}
				fontSize={12}
			/>
		{/each}
		<!-- 2020: a grey line from each dot back to where it was in 2019 -->
		<Line data={dropLines} x="men" y="women" z="code" stroke="#555" strokeWidth={1.2} strokeOpacity={0.7} />
		<Dot data={dropLines.filter((d, i) => i % 2 === 0)} x="men" y="women" r={2.5} fill="#555" fillOpacity={0.6} />
		<!-- the path of the selected country, in red -->
		<Line data={trail} x="men" y="women" stroke="#d7191c" strokeWidth={2.5} />
		<Dot data={trail} x="men" y="women" r={2.5} fill="#d7191c" />
		<Dot
			data={dots}
			x="men"
			y="women"
			r={(d) => (d.code === focusCode ? 10 : d.code === euCode ? 8 : 6.5)}
			fill={(d) => (d.code === euCode ? "white" : thresholdColor(d.gap, gapScale))}
			stroke={(d) => (d.code === focusCode || d.code === euCode ? "#111" : "white")}
			strokeWidth={(d) => (d.code === euCode ? 2.5 : 1.2)}
		/>
		<!-- The EU and the biggest/smallest gap get a label on the right, the selected country above its dot,
		     so its name never runs into the EU dot. -->
		<Text data={labelled.filter((d) => d.code !== focusCode || d.code === euCode)} x="men" y="women" text={(d) => (d.code === euCode ? "EU-27" : d.name)} textAnchor="start" dx={12} fontSize={12} fontWeight="bold" fill="#222" />
		<Text data={labelled.filter((d) => d.code === focusCode && d.code !== euCode)} x="men" y="women" text={(d) => d.name} textAnchor="middle" dy={-16} fontSize={13} fontWeight="bold" fill="#222" />
	</Plot>
	</div>
	<p class="note">
		Dot colour = the gap (same colours as the map). The white dot is the EU-27. Dots under the purple line: men work
		more often than women.
		{#if focusCode && trail.length > 0}<span class="red">The red line is the path of {countryName(focusCode)} through the years.</span>{:else}Choose a country above to see its path in red.{/if}
	</p>
</div>

<style>
	.focus {
		font-size: 15px;
		min-height: 1.6em;
		margin: 10px 0 4px 0;
	}
	.note {
		font-size: 13px;
		color: #777;
	}
	.red {
		color: #d7191c;
	}
	.plot-wrap {
		position: relative;
	}
	/* the box about 2020: top left, where there are no dots (women there would work more than men) */
	.drop-box .grey {
		color: #666;
	}
	.drop-box {
		position: absolute;
		bottom: 58px;
		right: 92px;
		width: 250px;
		z-index: 2;
		padding: 8px 10px;
		font-size: 12.5px;
		line-height: 1.4;
		background: white;
		border-left: 4px solid #555;
		border-radius: 6px;
		box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
		animation: boxIn 0.4s ease;
		pointer-events: none;
	}
	@keyframes boxIn {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
</style>
