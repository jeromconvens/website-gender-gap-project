<script>
	// The start of the page: the map of Europe in the background, with a see-through layer on top.
	// The reader first answers 5 questions (guess with a slider, click on the map, choose an option),
	// every answer is followed by the real answer from Eurostat. At the end the reader gets a score
	// and can start exploring the rest of the page.
	import { Plot, Geo, Line, Dot, Text, BarX, RuleX } from "svelteplot";
	import { Tween } from "svelte/motion";
	import { cubicOut } from "svelte/easing";
	import { countryShapes, projection } from "./map.js";
	import DotGrid from "./DotGrid.svelte";
	import {
		places,
		lastYear,
		euCode,
		euCountries,
		findPlace,
		countryName,
		placeInSentence,
		euSectorsWomen,
		formatRate,
		formatPoints,
	} from "./readData.js";
	import { employmentScale, thresholdColor } from "./helpers.js";

	// onfinish = a function of the page (App.svelte), it runs when the reader clicks "Start exploring".
	let { onfinish } = $props();

	// The facts for the answers, all from the Eurostat files.
	const eu = findPlace(euCode, lastYear);
	const firstYear = 2014;
	const euFirst = findPlace(euCode, firstYear);
	const euRows = places.filter((d) => d.code === euCode && d.year >= firstYear).sort((a, b) => a.year - b.year);

	// The EU countries of the last year, sorted from low to high employment rate.
	const euRanking = places
		.filter((d) => d.year === lastYear && euCountries.includes(d.code) && d.empTotal !== undefined)
		.sort((a, b) => a.empTotal - b.empTotal);
	const best = euRanking[euRanking.length - 1];
	const worst = euRanking[0];
	const bestOverall = places
		.filter((d) => d.year === lastYear && d.level === "Countries" && d.empTotal !== undefined)
		.sort((a, b) => b.empTotal - a.empTotal)[0];

	// How fast the gap closes: the points per year since 2014, and how many years it still takes at that speed.
	const gapPerYear = (euFirst.empGap - eu.empGap) / (lastYear - firstYear);
	const yearsToClose = Math.round(eu.empGap / gapPerYear);

	const sectorChoices = ["Health & social work", "Education", "Trade, transport & hotels", "Industry & energy"];
	const topSector = euSectorsWomen[0];

	// The steps of the quiz. "phase" = ask (the reader answers) or reveal (the real answer is shown).
	const questions = ["employed", "country", "women", "trend", "sector"];
	let step = $state(-1); // -1 = the start screen, 0-4 = the questions, 5 = the result
	let phase = $state("ask");

	// The answers of the reader.
	let guessEmployed = $state(50);
	let pickedCountry = $state("");
	let guessWomen = $state(50);
	let pickedTrend = $state("");
	let pickedSector = $state("");
	let correct = $state([]); // true or false for every question

	// The animated numbers (Tween from svelte/motion goes smoothly from the old to the new number).
	const shownEmployed = new Tween(50, { duration: 1200, easing: cubicOut });
	const shownWomen = new Tween(50, { duration: 1200, easing: cubicOut });
	const lightUp = new Tween(0, { duration: 2600, easing: cubicOut }); // 0 -> 1, the map lights up

	let hoveredCountry = $state("");
	let innerHeight = $state(800);

	let question = $derived(step >= 0 && step < questions.length ? questions[step] : "");
	let score = $derived(correct.filter((d) => d).length);
	let mapActive = $derived(question === "country" && phase === "ask");
	let mapColored = $derived(step > 1 || (question === "country" && phase === "reveal"));

	function start() {
		step = 0;
		phase = "ask";
	}

	// The reader locks in an answer: check it, and start the animation of the real answer.
	function lockIn() {
		if (question === "employed") {
			shownEmployed.set(guessEmployed, { duration: 0 });
			shownEmployed.target = eu.empTotal;
			correct.push(Math.abs(guessEmployed - eu.empTotal) <= 5);
		} else if (question === "country") {
			lightUp.target = 1;
			correct.push(pickedCountry === best.code);
		} else if (question === "women") {
			shownWomen.set(guessWomen, { duration: 0 });
			shownWomen.target = eu.empWomen;
			correct.push(Math.abs(guessWomen - eu.empWomen) <= 4);
		} else if (question === "trend") {
			correct.push(pickedTrend === "Smaller");
		} else if (question === "sector") {
			correct.push(pickedSector === topSector.sector);
		}
		phase = "reveal";
	}

	function next() {
		step = step + 1;
		phase = "ask";
		if (step === questions.length) {
			lightUp.target = 1;
		}
	}

	// Start the quiz again: all answers back to the start.
	function restart() {
		guessEmployed = 50;
		pickedCountry = "";
		guessWomen = 50;
		pickedTrend = "";
		pickedSector = "";
		correct = [];
		lightUp.set(0, { duration: 0 });
		step = 0;
		phase = "ask";
	}

	function skip() {
		step = questions.length + 1;
		lightUp.target = 1;
		onfinish();
	}

	// Clicking a country on the map (only during the map question, only EU countries).
	function clickCountry(event, d) {
		if (mapActive && euCountries.includes(d.properties.id)) {
			pickedCountry = d.properties.id;
		}
	}

	// The map: every shape gets the employment rate of the last year.
	const indicator = employmentScale;
	const mapFeatures = countryShapes.features.map((f) => ({
		...f,
		properties: { ...f.properties, ...findPlace(f.properties.id, lastYear) },
	}));

	// The light-up animation: the EU countries get their colour one after the other, from the lowest to the
	// highest employment rate, so the winner comes last. rank 0 = lowest.
	function lightOpacity(d) {
		const rank = euRanking.findIndex((row) => row.code === d.properties.id);
		const n = euRanking.length;
		if (rank === -1) {
			// the countries outside the EU come at the start, together
			return Math.min(1, lightUp.current * 4);
		}
		return Math.max(0, Math.min(1, lightUp.current * (n + 3) - rank));
	}

	function baseFill(d) {
		if (euCountries.includes(d.properties.id)) {
			return mapActive && d.properties.id === hoveredCountry ? "#cfc6b4" : "#e2ddd2";
		}
		return "#eeebe4";
	}

	let pickedFeature = $derived(mapFeatures.filter((f) => f.properties.id === pickedCountry));
	let bestFeature = $derived(
		question === "country" && phase === "reveal" ? mapFeatures.filter((f) => f.properties.id === best.code) : [],
	);

	// The rank of the picked country: 1 = the highest of the EU.
	function rankOf(code) {
		return euRanking.length - euRanking.findIndex((row) => row.code === code);
	}

	// The answer charts of questions 4 and 5 are lower on a low screen (a laptop), so the card with the chart and the
	// "Next question" button always fits on the screen.
	let chartHeight = $derived(innerHeight < 720 ? 130 : 190);

	// The data of the line chart (question 4): one row per year and sex.
	// First all the years of men, then all the years of women: the Line mark draws one line per group of rows.
	const trendRows = [
		...euRows.map((d) => ({ year: d.year, sex: "Men", value: d.empMen })),
		...euRows.map((d) => ({ year: d.year, sex: "Women", value: d.empWomen })),
	];
	const sexColor = { Men: "#b35806", Women: "#542788" };

	// The gap lines: one at the first year and one at the last year, from the women's line up to the men's line.
	const gapMarks = [firstYear, lastYear].map((year) => {
		const row = euRows.find((d) => d.year === year);
		return { year, men: row.empMen, women: row.empWomen, middle: (row.empMen + row.empWomen) / 2, gap: row.empGap };
	});
	// The bars of question 5: the 6 biggest sectors of working women in the EU.
	const sectorBars = euSectorsWomen.slice(0, 6);
</script>

<svelte:window bind:innerHeight />

<section class="hero" style={"height:" + innerHeight + "px"}>
	<!-- The map in the background -->
	<div class="map" class:active={mapActive}>
		<Plot height={innerHeight} margin={10} {projection}>
			<Geo
				data={mapFeatures}
				fill={baseFill}
				stroke="white"
				strokeWidth={0.8}
				onclick={clickCountry}
				onmouseenter={function (event, d) {
					hoveredCountry = d.properties.id;
				}}
				onmouseleave={function () {
					hoveredCountry = "";
				}}
				style={mapActive ? "cursor: pointer" : ""}
			/>
			{#if mapColored}
				<Geo
					data={mapFeatures}
					fill={(d) => thresholdColor(d.properties.empTotal, indicator)}
					fillOpacity={lightOpacity}
					stroke="white"
					strokeWidth={0.8}
					style="pointer-events: none"
				/>
			{/if}
			<Geo data={pickedFeature} fill="transparent" stroke="#222" strokeWidth={2} strokeDasharray="4,3" style="pointer-events: none" />
			<Geo data={bestFeature} fill="transparent" stroke="#111" strokeWidth={3} style="pointer-events: none" />
		</Plot>
	</div>

	<!-- The see-through layer on top of the map: strong while reading a question, light while clicking the map -->
	<div class="veil" class:light={question === "country" || step === questions.length} class:medium={step > 1 && step < questions.length} class:gone={step > questions.length}></div>

	<!-- The card with the question -->
	<div class="card" class:side={mapActive}>
		{#if step === -1}
			<p class="kicker">A data story about work in Europe · Eurostat, EU Labour Force Survey</p>
			<h1>Who has a job in Europe?</h1>
			<p class="lead">
				Before we show you any numbers: what do <i>you</i> think? Five quick questions about work in Europe.
				Guess first, then see how close you were.
			</p>
			<button class="primary" onclick={start}>Start the quiz →</button>
			<button class="link" onclick={skip}>Skip, show me the data</button>
		{:else if step < questions.length}
			<p class="counter">Question {step + 1} of {questions.length}</p>

			{#if question === "employed"}
				<h2>Out of every 100 people aged 15 to 64 in the EU, how many have a job?</h2>
				<DotGrid
					filled={phase === "ask" ? guessEmployed : shownEmployed.current}
					marker={phase === "reveal" ? guessEmployed : -1}
					color="#2b7a6a"
				/>
				{#if phase === "ask"}
					<input type="range" min="0" max="100" bind:value={guessEmployed} aria-label="Your guess" />
				{:else}
					<p class="answer">
						<b>{Math.round(eu.empTotal)} out of 100</b> ({formatRate(eu.empTotal)}) had a job in {lastYear}. You guessed
						<b>{guessEmployed}</b> (the ring).
						{correct[step] ? "That's close!" : Math.abs(guessEmployed - eu.empTotal) <= 10 ? "Not far off." : "Quite a difference!"}
						The others are studying, retired, caring for family, unemployed or not looking for work.
					</p>
				{/if}
			{:else if question === "country"}
				<h2>Click the EU country where the largest share of people has a job.</h2>
				{#if phase === "ask"}
					<p class="hint">
						{#if pickedCountry}
							You picked <b>{countryName(pickedCountry)}</b>. Click another country to change.
						{:else if hoveredCountry && euCountries.includes(hoveredCountry)}
							{countryName(hoveredCountry)}?
						{:else}
							Click a country on the map.
						{/if}
					</p>
				{:else}
					<p class="answer">
						It's <b>{placeInSentence(best.code)}</b>: {formatRate(best.empTotal)} of the people aged 15-64 have a job.
						{#if pickedCountry !== best.code}
							You picked {countryName(pickedCountry)} ({formatRate(findPlace(pickedCountry, lastYear).empTotal)}), number
							{rankOf(pickedCountry)} of {euRanking.length}.
						{:else}
							Well done!
						{/if}
						At the bottom is {countryName(worst.code)} ({formatRate(worst.empTotal)}). Outside the EU,
						{countryName(bestOverall.code)} is even higher ({formatRate(bestOverall.empTotal)}).
					</p>
					<div class="legend">
						{#each indicator.colors as color, i}
							<span class="swatch" style={"background:" + color}></span>
							<span class="step">{i === 0 ? "<" + indicator.steps[0] : i === indicator.colors.length - 1 ? indicator.steps[i - 1] + "+" : indicator.steps[i - 1]}</span>
						{/each}
						<span class="unit">% with a job</span>
					</div>
				{/if}
			{:else if question === "women"}
				<h2>
					In the EU, {Math.round(eu.empMen)} out of 100 men have a job. How many out of 100 women?
				</h2>
				<DotGrid filled={eu.empMen} color="#b35806" label="Men" size={14} />
				<DotGrid
					filled={phase === "ask" ? guessWomen : shownWomen.current}
					marker={phase === "reveal" ? guessWomen : -1}
					color="#542788"
					label="Women"
					size={14}
				/>
				{#if phase === "ask"}
					<input type="range" min="0" max="100" bind:value={guessWomen} aria-label="Your guess for women" />
				{:else}
					<p class="answer">
						<b>{Math.round(eu.empWomen)} out of 100 women</b> ({formatRate(eu.empWomen)}) have a job, against
						{formatRate(eu.empMen)} of the men: a gap of <b>{formatPoints(eu.empGap)}</b>. You guessed {guessWomen}.
						{correct[step] ? "Spot on!" : ""}
					</p>
				{/if}
			{:else if question === "trend"}
				<h2>
					In {firstYear}, the gap between men and women was {formatPoints(euFirst.empGap)}. And in {lastYear}?
				</h2>
				{#if phase === "ask"}
					<div class="choices">
						{#each ["Bigger", "About the same", "Smaller"] as option}
							<button class:chosen={pickedTrend === option} onclick={() => (pickedTrend = option)}>{option}</button>
						{/each}
					</div>
				{:else}
					<div class="draw">
						<Plot height={chartHeight} width={400} marginLeft={34} marginRight={60} y={{ domain: [55, 80], grid: true, label: "" }} x={{ label: "", tickFormat: (d) => String(d) }}>
							<Line data={trendRows} x="year" y="value" z="sex" stroke={(d) => sexColor[d.sex]} strokeWidth={2.5} />
							<RuleX data={gapMarks} x="year" y1="women" y2="men" stroke="#222" strokeWidth={1.5} strokeDasharray="2,3" />
							<Text
								data={gapMarks}
								x="year"
								y="middle"
								text={(d) => "Gap " + formatPoints(d.gap)}
								textAnchor={(d) => (d.year === firstYear ? "start" : "end")}
								dx={(d) => (d.year === firstYear ? 8 : -8)}
								fontWeight="bold"
							/>
							<Dot data={trendRows.filter((d) => d.year === firstYear || d.year === lastYear)} x="year" y="value" fill={(d) => sexColor[d.sex]} r={3.5} />
							<Text
								data={trendRows.filter((d) => d.year === lastYear)}
								x="year"
								y="value"
								text={(d) => d.sex + " " + Math.round(d.value)}
								fill={(d) => sexColor[d.sex]}
								textAnchor="start"
								dx={8}
								fontWeight="bold"
							/>
						</Plot>
					</div>
					<p class="answer">
						<b>Smaller</b>, but slowly: from {formatPoints(euFirst.empGap)} to {formatPoints(eu.empGap)}. Both men and women work more
						than in {firstYear}, women a bit faster. At this speed the gap closes in about <b>{yearsToClose} years</b>.
						{correct[step] ? "You got it." : "You said: " + pickedTrend.toLowerCase() + "."}
					</p>
				{/if}
			{:else if question === "sector"}
				<h2>In which sector do the most working women in the EU work?</h2>
				{#if phase === "ask"}
					<div class="choices">
						{#each sectorChoices as option}
							<button class:chosen={pickedSector === option} onclick={() => (pickedSector = option)}>{option}</button>
						{/each}
					</div>
				{:else}
					<Plot
						height={chartHeight + 10}
						width={400}
						marginLeft={170}
						marginRight={40}
						x={{ axis: false }}
						y={{ domain: sectorBars.map((d) => d.sector).reverse(), label: "" }}
					>
						<BarX
							data={sectorBars}
							x="share"
							y="sector"
							fill={(d) => (d.sector === pickedSector ? "#542788" : "#c9bfdc")}
						/>
						<Text data={sectorBars} x="share" y="sector" text={(d) => d.share + "%"} textAnchor="start" dx={4} />
						<RuleX data={[0]} />
					</Plot>
					<p class="answer">
						<b>{topSector.sector}</b>: {topSector.share}% of all working women (2024).
						{#if correct[step]}
							Most people guess health, but you knew better!
						{:else}
							Most people guess health, but shops, transport and hotels employ even more women.
						{/if}
						The dark bar is your answer.
					</p>
				{/if}
			{/if}

			{#if phase === "ask"}
				<button
					class="primary"
					disabled={(question === "country" && !pickedCountry) ||
						(question === "trend" && !pickedTrend) ||
						(question === "sector" && !pickedSector)}
					onclick={lockIn}>Lock in my answer</button
				>
			{:else}
				<button class="primary" onclick={next}>{step === questions.length - 1 ? "See my score →" : "Next question →"}</button>
			{/if}
		{:else if step === questions.length}
			<p class="counter">Your result</p>
			<h2 class="score">{score} out of {questions.length}</h2>
			<p class="lead">
				{#if score === questions.length}
					Labour market expert! You know Europe's jobs better than most.
				{:else if score >= 3}
					Well informed. A few surprises left, so keep reading.
				{:else}
					Plenty to discover. Europe's job market works a bit differently than most people think.
				{/if}
			</p>
			<ul class="summary">
				{#each ["People with a job", "Highest EU country", "Women with a job", "The gap over time", "Top sector for women"] as name, i}
					<li class:right={correct[i]}>{correct[i] ? "✓" : "✗"} {name}</li>
				{/each}
			</ul>
			<p class="lead small">
				The map behind this card shows where people have a job. Now explore it yourself: by country or region,
				over time, and for men and women.
			</p>
			<button
				class="primary"
				onclick={function () {
					step = step + 1;
					onfinish();
				}}>Start exploring ↓</button
			>
		{:else}
			<!-- After the quiz: the map stays, with a small title on top -->
			<p class="kicker">A data story about work in Europe</p>
			<h1 class="small-title">Who has a job in Europe?</h1>
			<p class="lead small">
				The map shows the share of people aged 15-64 with a job in {lastYear}. Darker = more people work. You scored
				{score} out of {questions.length}.
			</p>
			<button class="primary" onclick={() => document.getElementById("story").scrollIntoView({ behavior: "smooth" })}>Scroll to the story ↓</button>
			<button class="link" onclick={restart}>Play the quiz again</button>
		{/if}
	</div>
</section>

<style>
	.hero {
		position: relative;
		overflow: hidden;
		min-height: 420px;
		background: #f7f5f0;
	}
	.map {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 34%;
		right: 0;
	}
	.veil {
		position: absolute;
		inset: 0;
		background: rgba(247, 245, 240, 0.78);
		backdrop-filter: blur(2px);
		transition: background 0.8s ease, backdrop-filter 0.8s ease;
		pointer-events: none;
	}
	.veil.medium {
		background: rgba(247, 245, 240, 0.45);
		backdrop-filter: none;
	}
	.veil.light {
		background: rgba(247, 245, 240, 0.08);
		backdrop-filter: none;
	}
	.veil.gone {
		background: rgba(247, 245, 240, 0);
		backdrop-filter: none;
	}
	.card {
		position: absolute;
		top: 50%;
		left: 5vw;
		transform: translateY(-50%);
		width: min(470px, 88vw);
		box-sizing: border-box;
		max-height: calc(100% - 24px); /* never higher than the screen: on a low screen the card scrolls */
		overflow-y: auto;
		background: rgba(255, 255, 255, 0.94);
		border-radius: 14px;
		box-shadow: 0 10px 40px rgba(40, 30, 10, 0.12);
		padding: 28px 30px;
		transition: width 0.5s ease;
		animation: cardIn 0.6s ease;
	}
	.card.side {
		width: min(330px, 88vw);
	}
	@keyframes cardIn {
		from {
			opacity: 0;
			transform: translateY(-45%);
		}
		to {
			opacity: 1;
			transform: translateY(-50%);
		}
	}
	.kicker,
	.counter {
		text-transform: uppercase;
		letter-spacing: 0.08em;
		font-size: 11px;
		color: #8a8273;
		margin: 0 0 10px 0;
	}
	h1 {
		font-size: 44px;
		line-height: 1.05;
		margin: 0 0 14px 0;
		letter-spacing: -0.02em;
	}
	h2 {
		font-size: 21px;
		line-height: 1.3;
		margin: 0 0 16px 0;
	}
	.small-title {
		font-size: 34px;
	}
	.score {
		font-size: 52px;
		margin-bottom: 6px;
	}
	.lead {
		font-size: 17px;
		line-height: 1.5;
		color: #444;
	}
	.small {
		font-size: 14px;
	}
	.hint {
		font-size: 15px;
		color: #555;
		min-height: 2.6em;
	}
	.answer {
		font-size: 15px;
		line-height: 1.5;
		color: #333;
		animation: fadeUp 0.6s ease;
	}
	@keyframes fadeUp {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	input[type="range"] {
		width: 100%;
		margin: 14px 0 6px 0;
		accent-color: #222;
	}
	button {
		font-family: inherit;
		cursor: pointer;
	}
	/* The button sticks to the bottom of the card, so it can always be clicked, even when the card scrolls. */
	.primary {
		position: sticky;
		bottom: 0;
		display: block;
		margin-top: 16px;
		padding: 11px 20px;
		font-size: 15px;
		font-weight: bold;
		color: white;
		background: #222;
		border: none;
		border-radius: 999px;
		transition: transform 0.15s ease, background 0.15s ease;
	}
	.primary:hover:not(:disabled) {
		transform: translateY(-1px);
		background: #000;
	}
	.primary:disabled {
		background: #bbb;
		cursor: default;
	}
	.link {
		margin-top: 10px;
		background: none;
		border: none;
		padding: 0;
		font-size: 13px;
		color: #777;
		text-decoration: underline;
	}
	.choices {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.choices button {
		text-align: left;
		padding: 10px 14px;
		font-size: 15px;
		background: white;
		border: 1.5px solid #d8d2c6;
		border-radius: 8px;
		transition: border-color 0.15s ease, background 0.15s ease;
	}
	.choices button:hover {
		border-color: #999;
	}
	.choices button.chosen {
		border-color: #222;
		background: #f3f0ea;
		font-weight: bold;
	}
	.legend {
		display: flex;
		align-items: center;
		gap: 3px;
		font-size: 11px;
		color: #555;
		flex-wrap: wrap;
	}
	.swatch {
		width: 16px;
		height: 10px;
		display: inline-block;
	}
	.step {
		margin-right: 5px;
	}
	.unit {
		margin-left: 4px;
	}
	.summary {
		list-style: none;
		padding: 0;
		margin: 6px 0 10px 0;
		font-size: 14px;
		color: #a33;
	}
	.summary li.right {
		color: #2b7a6a;
	}
	/* The lines of the chart are drawn from left to right (stroke-dashoffset animation, MDN). */
	.draw :global(g.lines path) {
		stroke-dasharray: 600;
		stroke-dashoffset: 600;
		animation: drawLine 1.8s ease forwards;
	}
	@keyframes drawLine {
		to {
			stroke-dashoffset: 0;
		}
	}
	@media (max-width: 800px) {
		.map {
			left: 0;
		}
		.card {
			top: auto;
			bottom: 12px;
			transform: none;
			animation: none;
			left: 6vw;
		}
	}
</style>
