<script>
	// NEW chart (section 5): what happens when a child arrives? 100 men and 100 women aged 25-49: how many of them
	// have a job without children, with 1 child, with 2 children, or with 3 or more (Eurostat, EU Labour Force
	// Survey, lfst_hheredch, 2025). The buttons (or the animation, once, when the chart scrolls into view) go
	// through the steps, and the dots fill or empty. The small line chart shows all steps at once: the lines of
	// men and women open like a pair of scissors. It follows the selected area (a region gets its country).
	import { Plot, Line, Dot, Text, RuleX } from "svelteplot";
	import DotGrid from "./DotGrid.svelte";
	import {
		childRates,
		childYear,
		euCode,
		placeName,
		placeInSentence,
		formatPoints,
	} from "./readData.js";
	import { menColor, womenColor } from "./helpers.js";

	let { code } = $props();

	// The steps of the buttons. "key" is the code of Eurostat (n_child), "x" the place on the small line chart.
	const steps = [
		{ key: "0", label: "No children", short: "0", x: 0 },
		{ key: "1", label: "1 child", short: "1", x: 1 },
		{ key: "2", label: "2 children", short: "2", x: 2 },
		{ key: "GE3", label: "3 or more", short: "3+", x: 3 },
	];

	// The area of the chart: the selected country, the country of a selected region, or else the EU.
	let shownCode = $derived.by(() => {
		if (code && childRates[code] !== undefined) return code;
		if (code && childRates[code.slice(0, 2)] !== undefined)
			return code.slice(0, 2);
		return euCode;
	});
	let rates = $derived(childRates[shownCode]);

	let step = $state(0); // the index of the chosen step in "steps"
	let current = $derived(rates[steps[step].key]);
	let none = $derived(rates["0"]); // without children

	// The points of the small line chart: one per step, with the rate of men and women.
	let points = $derived(
		steps
			.filter((s) => rates[s.key] !== undefined)
			.map((s) => ({
				x: s.x,
				short: s.short,
				men: rates[s.key].men,
				women: rates[s.key].women,
			})),
	);
	let yMin = $derived(
		Math.min(
			50,
			Math.floor((Math.min(...points.map((d) => d.women)) - 5) / 10) * 10,
		),
	);

	// The animation: the next step every 1.8 seconds, from "No children" to "3 or more".
	let playing = $state(false);
	let timer;
	function play() {
		clearInterval(timer);
		playing = true;
		step = 0;
		timer = setInterval(function () {
			if (step >= steps.length - 1) {
				stop();
			} else {
				step = step + 1;
			}
		}, 1800);
	}
	function stop() {
		playing = false;
		clearInterval(timer);
	}
	function choose(i) {
		stop();
		step = i;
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

	// The gap in words: "2.1 points", or "women 1.2 points ahead".
	function gapWords(gap) {
		return gap >= 0
			? formatPoints(gap)
			: "women " + formatPoints(gap) + " ahead";
	}
	// "the gap is 2.1 points", or "women are 1.2 points ahead".
	function gapSentence(gap) {
		return gap >= 0
			? "the gap is " + formatPoints(gap)
			: "women are " + formatPoints(gap) + " ahead";
	}
	// A change in dots compared with no children, for example "+9" or "−22".
	function change(now, before) {
		const d = Math.round(now) - Math.round(before);
		return d > 0 ? "+" + d : d < 0 ? "−" + Math.abs(d) : "±0";
	}
</script>

<div class="children" use:playWhenVisible>
	<div class="top">
		<h3>
			Men and women aged 25-49 with a job, {placeInSentence(shownCode)}, {childYear}
		</h3>
	</div>
	{#if code && shownCode !== code && code !== euCode}
		<p class="warn">
			Eurostat has no numbers on children for {placeName(code)}, so this
			shows the number for {placeInSentence(shownCode)} as a whole.
		</p>
	{/if}

	<div class="steps" role="group" aria-label="Number of children">
		{#each steps as s, i}
			<button class:active={step === i} onclick={() => choose(i)}
				>{s.label}</button
			>
		{/each}
		<button
			class="play"
			onclick={() => (playing ? stop() : play())}
			aria-label={playing ? "Pause" : "Play"}
			>{playing ? "❚❚" : "▶"}</button
		>
	</div>

	{#if current && none}
		<div class="row">
			<div class="grids">
				<div class="grid-box">
					<DotGrid
						filled={current.men}
						color={menColor}
						marker={step > 0 ? none.men : -1}
						size={17}
						label="Men"
					/>
					<p class="change" style={"color:" + menColor}>
						{step > 0
							? change(current.men, none.men) +
								" compared with no children"
							: " "}
					</p>
				</div>
				<div class="grid-box">
					<DotGrid
						filled={current.women}
						color={womenColor}
						marker={step > 0 ? none.women : -1}
						size={17}
						label="Women"
					/>
					<p class="change" style={"color:" + womenColor}>
						{step > 0
							? change(current.women, none.women) +
								" compared with no children"
							: " "}
					</p>
				</div>
			</div>

			<!-- The scissors: all steps at once, the chosen step has a dashed line and bigger dots. -->
			<div class="scissors">
				<Plot
					height={250}
					width={420}
					marginLeft={36}
					marginRight={58}
					marginTop={16}
					marginBottom={40}
					x={{
						domain: [-0.3, 3.3],
						ticks: [0, 1, 2, 3],
						tickFormat: (d) => steps[d].short,
						label: "Number of children →",
						labelAnchor: "center",
					}}
					y={{
						domain: [yMin, 100],
						ticks: [yMin, (yMin + 100) / 2, 100].map(Math.round),
						grid: true,
						label: "",
					}}
				>
					<RuleX
						data={[steps[step].x]}
						stroke="#999"
						strokeDasharray="4,4"
					/>
					<Line
						data={points}
						x="x"
						y="men"
						stroke={menColor}
						strokeWidth={2.5}
					/>
					<Line
						data={points}
						x="x"
						y="women"
						stroke={womenColor}
						strokeWidth={2.5}
					/>
					<Dot
						data={points}
						x="x"
						y="men"
						r={(d) => (d.x === steps[step].x ? 6.5 : 3.5)}
						fill={menColor}
						stroke="white"
					/>
					<Dot
						data={points}
						x="x"
						y="women"
						r={(d) => (d.x === steps[step].x ? 6.5 : 3.5)}
						fill={womenColor}
						stroke="white"
					/>
					<Text
						data={points.slice(-1)}
						x="x"
						y="men"
						text="Men"
						textAnchor="start"
						dx={9}
						fill={menColor}
						fontSize={12}
					/>
					<Text
						data={points.slice(-1)}
						x="x"
						y="women"
						text="Women"
						textAnchor="start"
						dx={9}
						fill={womenColor}
						fontSize={12}
					/>
				</Plot>
			</div>
		</div>

		<p class="sentence">
			{#if step === 0}
				Without children, {gapSentence(current.men - current.women)}.
			{:else}
				With {steps[step].label === "3 or more"
					? "3 or more children"
					: steps[step].label}, {gapSentence(current.men - current.women)},
				against {gapWords(none.men - none.women)} without children.
			{/if}
		</p>
	{/if}
	<p class="note">
		Men and women aged 25-49, by the number of children in their household.
		The ring around a dot shows the level without children.
	</p>
</div>

<style>
	h3 {
		font-size: 19px;
		margin: 0 0 8px 0;
	}
	.warn {
		font-size: 13px;
		color: #8a5a00;
		margin: 0 0 6px 0;
	}
	.steps {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin: 4px 0 14px 0;
	}
	.steps button {
		font-family: inherit;
		font-size: 14px;
		padding: 6px 14px;
		border: 1px solid #ccc;
		border-radius: 999px;
		background: white;
		color: #444;
		cursor: pointer;
		transition:
			background 0.2s ease,
			color 0.2s ease;
	}
	.steps button.active {
		background: #222;
		border-color: #222;
		color: white;
	}
	.steps .play {
		width: 34px;
		padding: 6px 0;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 10px 24px;
	}
	.grids {
		display: flex;
		gap: 4px;
	}
	.grid-box {
		text-align: center;
	}
	.change {
		font-size: 13px;
		min-height: 1.4em;
		margin: 2px 0 0 0;
	}
	.sentence {
		font-size: 16px;
		line-height: 1.55;
		min-height: 1.6em;
		margin: 12px 0 4px 0;
		color: #333;
	}
	.note {
		font-size: 13px;
		color: #777;
	}
</style>
