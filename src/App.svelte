<script>
	import Quiz from "./Quiz.svelte";
	import BigNumber from "./BigNumber.svelte";
	import EuropeMap from "./EuropeMap.svelte";
	import PieCharts from "./PieCharts.svelte";
	import SectorBalance from "./SectorBalance.svelte";
	import EmploymentBySex from "./EmploymentBySex.svelte";
	import MenWomenScatter from "./MenWomenScatter.svelte";
	import GenderGapRanking from "./GenderGapRanking.svelte";
	import ChildGap from "./ChildGap.svelte";
	import {
		places,
		lastYear,
		euCode,
		euCountries,
		findPlace,
		placeName,
		placeInSentence,
		countryName,
		sectorBalance,
		formatRate,
		formatPoints,
		unemployment,
		childRates,
	} from "./readData.js";
	import { reveal, menColor, womenColor } from "./helpers.js";
	import { regionShapes } from "./map.js";

	// The area of the whole page. The EU-27 at the start.
	let selectedCode = $state(euCode);
	// The year of the map slider, the rankings use the same year.
	let selectedYear = $state(lastYear);

	let scrollY = $state(0);
	let pageHeight = $state(1);
	let innerHeight = $state(800);
	let activeChapter = $state("");

	// The charts of my groupmates use null for "nothing selected", the page uses the EU for that.
	// These two functions translate between them (a function binding, https://svelte.dev/docs/svelte/bind).
	function getSelected() {
		return selectedCode === euCode ? null : selectedCode;
	}
	function setSelected(code) {
		selectedCode = code ?? euCode;
	}

	function select(code) {
		selectedCode = code;
	}

	function finishQuiz() {
		document.getElementById("story").scrollIntoView({ behavior: "smooth" });
	}

	// ---------- The facts for the texts, all calculated from the Eurostat files ----------
	const eu = findPlace(euCode, lastYear);
	const eu2014 = findPlace(euCode, 2014);
	const lastCountries = places.filter(
		(d) =>
			d.level === "Countries" &&
			d.year === lastYear &&
			d.empGap !== undefined,
	);
	const euLast = lastCountries
		.filter((d) => euCountries.includes(d.code))
		.sort((a, b) => b.empGap - a.empGap);
	const biggestEu = euLast[0];
	const smallestEu = euLast[euLast.length - 1];
	const biggestAll = [...lastCountries].sort(
		(a, b) => b.empGap - a.empGap,
	)[0];
	const lastRegions = places
		.filter(
			(d) =>
				d.level === "Regions" &&
				d.year === lastYear &&
				d.empGap !== undefined,
		)
		.sort((a, b) => b.empGap - a.empGap);
	const biggestRegionEu = lastRegions.find((d) =>
		euCountries.includes(d.code.slice(0, 2)),
	);
	// The regions on the map where more women than men have a job, the biggest difference first.
	const regionsOnMap = regionShapes.features.map((f) => f.properties.id);
	const womenAheadRegions = lastRegions
		.filter((d) => d.empGap < 0 && regionsOnMap.includes(d.code))
		.reverse();
	const womenAheadNames = womenAheadRegions
		.map((d) => placeName(d.code))
		.join(" and ");
	// The lowest and highest employment rate of men and of women in the EU countries.
	const byMen = [...euLast].sort((a, b) => a.empMen - b.empMen);
	const byWomen = [...euLast].sort((a, b) => a.empWomen - b.empWomen);
	const menLow = byMen[0];
	const menHigh = byMen[byMen.length - 1];
	const womenLow = byWomen[0];
	const womenHigh = byWomen[byWomen.length - 1];
	const euSectors = sectorBalance(euCode);
	const mostFemale = euSectors[0];
	const mostMale = euSectors[euSectors.length - 1];
	const gapPerYear = (eu2014.empGap - eu.empGap) / (lastYear - 2014);
	const yearsToClose = Math.round(eu.empGap / gapPerYear);
	// How many EU countries closed the gap a bit since 2014.
	const smallerThan2014 = euLast.filter((d) => {
		const old = findPlace(d.code, 2014);
		return old && old.empGap !== undefined && d.empGap < old.empGap;
	}).length;

	// The sentence above the dumbbell chart: men are close together, women are spread out (all countries).
	const allMen = [...lastCountries].sort((a, b) => a.empMen - b.empMen);
	const allWomen = [...lastCountries].sort((a, b) => a.empWomen - b.empWomen);
	const italy = findPlace("IT", lastYear);
	const croatia = findPlace("HR", lastYear);
	// The unemployment rate of the EU (for the text under the map).
	const euUnemployment = unemployment[euCode + "|" + lastYear];
	// The countries where men and women work almost equally often (gap under 2 points), and where the gap is
	// bigger than 15 points (for the summary of chapter 4).
	const almostEqual = euLast.filter((d) => Math.abs(d.empGap) < 2).reverse();
	const veryBig = euLast.filter((d) => d.empGap > 15);
	// A list of names in a sentence: "Italy, Romania and Greece".
	function nameList(rows) {
		const names = rows.map((d) => placeName(d.code));
		return names.length > 1
			? names.slice(0, -1).join(", ") + " and " + names[names.length - 1]
			: names.join("");
	}
	// Each section below the map has its own country, all start at the EU.
	let sectorCode = $state(euCode);
	let timeCode = $state(euCode);
	// The play button and the slider of section 3: they move the dots of the scatter plot.
	const timeFirst = 2014;
	let timeYear = $state(timeFirst);
	let timePlaying = $state(false);
	let scatter;
	let rankCode = $state(euCode);
	let childCode = $state(euCode);
	const countryCodes = [
		euCode,
		...lastCountries
			.map((d) => d.code)
			.filter((c) => c !== euCode)
			.sort((a, b) => countryName(a).localeCompare(countryName(b))),
	];
	const childCodes = countryCodes.filter((c) => childRates[c]);

	// The selected area in words, for the bar at the top.
	let selectedPlace = $derived(findPlace(selectedCode, lastYear));

	// ---------- The chapters for the navigation bar ----------
	const chapters = [
		{ id: "map", name: "1. Map" },
		{ id: "ranking", name: "2. Ranking" },
		{ id: "sectors", name: "3. Sectors" },
		{ id: "time", name: "4. Over time" },
		{ id: "why", name: "5. Why?" },
		{ id: "benefits", name: "6. Benefits" },
		{ id: "end", name: "Conclusions" },
	];

	// A Svelte action: when a chapter is in the middle of the screen, it becomes the active chapter in the bar.
	function chapter(node, id) {
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries[0].isIntersecting) {
					activeChapter = id;
				}
			},
			{ rootMargin: "-45% 0px -45% 0px" },
		);
		observer.observe(node);
		return {
			destroy() {
				observer.disconnect();
			},
		};
	}

	function goTo(id) {
		document.getElementById(id).scrollIntoView({ behavior: "smooth" });
	}

	let progress = $derived(
		Math.min(100, (scrollY / Math.max(1, pageHeight - innerHeight)) * 100),
	);
	let showNav = $derived(scrollY > innerHeight * 0.9);
</script>

<svelte:window bind:scrollY bind:innerHeight />

{#snippet picker(value, onpick, codes)}
	<label class="picker">
		Country
		<select {value} onchange={(e) => onpick(e.currentTarget.value)}>
			{#each codes as c}
				<option value={c}>{c === euCode ? "EU-27" : countryName(c)}</option>
			{/each}
		</select>
	</label>
{/snippet}

<div class="progress" style={"width:" + progress + "%"}></div>

<!-- The navigation bar: the chapters and the selected area of the whole page -->
<nav class:shown={showNav}>
	{#each chapters as c}
		<button class:active={activeChapter === c.id} onclick={() => goTo(c.id)}
			>{c.name}</button
		>
	{/each}
</nav>

<div class="page" bind:clientHeight={pageHeight}>
	<Quiz onfinish={finishQuiz} />

	<!-- The big numbers -->
	<section id="story" class="text fade" use:reveal>
		<p class="kicker">Europe at work, {lastYear}</p>
		<h2>Mind the job gap: why fewer women than men work in Europe</h2>
		<p class="subtitle">
			In the EU, {Math.round(eu.empMen)}% of men aged 15-64 have a job,
			but only {Math.round(eu.empWomen)}% of women. Where is the gap
			biggest, why is it there, and is it closing?
		</p>
		<p>
			Line up 100 men and 100 women aged 15 to 64 in the EU: <span
				class="men">{formatRate(eu.empMen)} of the men</span
			>
			have a job, but only
			<span class="women">{formatRate(eu.empWomen)} of the women</span>.
			Together
			<b>{formatRate(eu.empTotal)}</b> work, more than ever before. So
			where are the other
			{Math.round(eu.empMen) - Math.round(eu.empWomen)} women? This page goes
			looking for them: where the gap is big, where it is small, which jobs
			men and women do, and whether the gap is closing.
		</p>
		<div class="numbers">
			<BigNumber
				value={eu.empTotal}
				suffix="%"
				label="of people aged 15-64 in the EU have a job"
				color="#2b7a6a"
			/>
			<BigNumber
				value={eu.empMen}
				suffix="%"
				label="of men have a job"
				color={menColor}
			/>
			<BigNumber
				value={eu.empWomen}
				suffix="%"
				label="of women have a job"
				color={womenColor}
			/>
			<BigNumber
				value={eu.empGap}
				suffix=" pts"
				label={"the gap between men and women (" +
					formatPoints(eu2014.empGap) +
					" in 2014)"}
				color="#222"
			/>
		</div>
		<p class="how">
			<b>About the data.</b> All numbers come from the
			<a href="https://ec.europa.eu/eurostat/web/lfs/database" target="_blank" rel="noreferrer">EU Labour Force Survey</a>
			of Eurostat. This is a large sample survey of households, carried out
			in every country by the national statistical office with the same
			definitions, so countries can be compared. We use the employment rate
			of people aged 15 to 64, for men and women separately, for the EU-27,
			countries and regions (NUTS 2), from 2014 to 2025. The gap is the
			employment rate of men minus that of women, in percentage points. Only
			formal, paid work is counted: someone has a job if they did at least
			one hour of paid work in the week of the survey. Unpaid work at home and
			undeclared work are not included. Because it is a sample, numbers for
			small regions are less precise.
		</p>
		<p class="how">
			<b>How to read this page.</b> Click any country or region on the map:
			the ranking at the bottom left of the map shows where it stands. The
			charts in the other sections have their own country selector.
		</p>
	</section>

	<!-- Chapter 1: the map, as big as the screen -->
	<section id="map" class="full" use:chapter={"map"}>
		<EuropeMap {selectedCode} onselect={select} bind:year={selectedYear} />
	</section>
	<section class="text fade" use:reveal>
		<h3>What the map shows</h3>
		<p>
			In almost every country more men than women have a job. Inside the
			EU the gap is biggest in
			{placeName(biggestEu.code)} ({formatPoints(biggestEu.empGap)}) and
			smallest in
			{placeName(smallestEu.code)}
			({smallestEu.empGap < 0
				? "women are " + formatPoints(smallestEu.empGap) + " ahead"
				: formatPoints(smallestEu.empGap)}). Outside the EU, {placeName(
				biggestAll.code,
			)} has by far the biggest gap: {formatPoints(biggestAll.empGap)}.
			The south and the southeast of Europe are darker, the north and the
			Baltic states lighter.
		</p>
		<p>
			Zoom in: switch the map to NUTS 2 regions. The gap also changes
			inside a country. The biggest gap in an EU region is in {placeName(
				biggestRegionEu.code,
			)}: {formatPoints(biggestRegionEu.empGap)}. Only in
			{womenAheadRegions.length} regions on the map do more women than men
			have a job: {womenAheadNames}.
		</p>
		<p>
			Where does a big gap come from? Switch the dropdown to <span
				class="women">women</span
			>, then to
			<span class="men">men</span>. In the EU countries, the employment
			rate of men goes from {formatRate(menLow.empMen)}
			({placeName(menLow.code)}) to {formatRate(menHigh.empMen)} ({placeName(
				menHigh.code,
			)}). For women it goes from
			{formatRate(womenLow.empWomen)} ({placeName(womenLow.code)}) to {formatRate(
				womenHigh.empWomen,
			)}
			({placeName(womenHigh.code)}). Women differ much more, so a big gap
			mostly means: fewer women at work.
		</p>

		<p class="takeaway">
			<span>In short</span>
			In almost every country more men than women have a job, and the gap is
			biggest in the south and the southeast of Europe.
		</p>
	</section>

	<!-- Chapter 2: the rankings -->
	<section id="ranking" class="wide fade" use:reveal use:chapter={"ranking"}>
		<p class="kicker">2. Ranking</p>
		<h2>How does your country or region compare?</h2>
		<div class="text-block">
			<p>
				This chart uses the year of the map slider (now {selectedYear}).
				It shows what is behind each gap: the
				<span class="women">women</span> dot and the
				<span class="men">men</span> dot.
			</p>
		</div>
		<div class="text-block">
			<p>
				Look at the dots in the chart below. The <span class="men"
					>orange dots of the men</span
				>
				stay close together: in every country, between {Math.round(
					allMen[0].empMen,
				)}% and {Math.round(allMen[allMen.length - 1].empMen)}% of the
				men have a job (in {lastYear}). The
				<span class="women">purple dots of the women</span>
				are much more spread out, from {Math.round(
					allWomen[0].empWomen,
				)}% to {Math.round(allWomen[allWomen.length - 1].empWomen)}%.
				Men in Italy and Croatia work equally often ({Math.round(
					italy.empMen,
				)}%), but women in Italy much less ({Math.round(
					italy.empWomen,
				)}% against {Math.round(croatia.empWomen)}%). So the differences
				between countries come mostly from the women.
			</p>
		</div>
		<div class="card">
			{@render picker(rankCode, (c) => (rankCode = c), countryCodes)}
			<GenderGapRanking
				bind:selected={
					() => (rankCode === euCode ? null : rankCode),
					(c) => (rankCode = c ?? euCode)
				}
				year={selectedYear}
				{menColor}
				{womenColor}
			/>
		</div>
		<p class="takeaway">
			<span>In short</span>
			Where you live matters: in {nameList(almostEqual)} men and women work
			almost equally often, but in
			{nameList(veryBig)} the gap is more than 15 points.
		</p>
	</section>

	<!-- Chapter 3: the sectors, under the map. Two charts next to each other, placeholders for the text. -->
	<section id="sectors" class="wide fade" use:reveal use:chapter={"sectors"}>
		<p class="kicker">3. Sectors</p>
		<h2>Men and women do not do the same jobs</h2>
		<div class="text-block">
			<p>
				Employment is not spread evenly over the economy. In most countries women work more often in health care, social work and education, while men work more often in industry, construction, transport and technical jobs. Pick a country to see which sectors employ the most women and men there.
			</p>
		</div>
		{@render picker(sectorCode, (c) => (sectorCode = c), countryCodes)}
		<div class="pair">
			<div class="card">
				<PieCharts code={sectorCode} />
			</div>
			<div class="card">
				<SectorBalance code={sectorCode} />
			</div>
		</div>
		<div class="text-block">
			<p>
				Many sectors are clearly dominated by one sex, so the gap in jobs is also a gap in the kind of work people do. This matters: sectors differ in pay, job security and career opportunities, so equal employment rates do not automatically mean equal positions.
			</p>
		</div>
	</section>

	<!-- Chapter 4: over time. Both charts share timeCode, only the EU or a country (no NUTS regions). -->
	<section id="time" class="wide fade" use:reveal use:chapter={"time"}>
		<p class="kicker">4. Over time</p>
		<h2>The gap is closing, but slowly</h2>
		<div class="text-block">
			<p>
				Between 2014 and 2025 the employment rate of men and women has gone up. Use the selector to follow the EU or any country, and compare it with all other countries on the right.
			</p>
		</div>
		{@render picker(timeCode, (c) => (timeCode = c), countryCodes)}
		<div class="pair">
			<div class="card">
				<h3>
					Employment rate of men and women, {timeCode === euCode
						? "EU-27"
						: countryName(timeCode)}, {timeFirst}–{lastYear}
				</h3>
				<EmploymentBySex code={timeCode} {menColor} {womenColor} />
			</div>
			<div class="card">
				<h3>All countries at once</h3>
				<div class="timectl">
					<button
						class="time-play"
						onclick={() => scatter?.play()}
						aria-label={timePlaying ? "Pause" : "Play"}
						>{timePlaying ? "❚❚" : "▶"}</button
					>
					<input
						type="range"
						min={timeFirst}
						max={lastYear}
						step="1"
						bind:value={timeYear}
						oninput={() => scatter?.slide()}
						aria-label="Year"
					/>
					<b class="time-year">{timeYear}</b>
				</div>
				<MenWomenScatter
					bind:this={scatter}
					bind:year={timeYear}
					bind:playing={timePlaying}
					selectedCode={timeCode}
				/>
			</div>
		</div>
		<div class="text-block">
			<p>
				The trend is clear: employment is rising for both men and women, and for women a bit faster. In the EU the gap shrank from 10.2 to 8.7 points between 2014 and 2025, so it is closing, but slowly.
			</p>
		</div>
	</section>

	<!-- Chapter 5: why? (NEW) The gap by age and by number of children. -->
	<section id="why" class="wide fade" use:reveal use:chapter={"why"}>
		<p class="kicker">5. Why?</p>
		<h2>The gap grows when children arrive</h2>
		<div class="text-block">
			<p>
				So far we saw where the gap is big and how slowly it is closing. But why do fewer women than men have a job? The number of children people have gives a strong clue.
			</p>
		</div>
		{@render picker(childCode, (c) => (childCode = c), childCodes)}
		<div class="card fit">
			<ChildGap code={childCode} />
		</div>
		<div class="text-block">
			<p>
				Without children, men and women work almost equally often. The gap grows when children arrive, because mothers are employed less often than fathers. <br /><br /><b>Keep in mind:</b> this graph only counts paid work. Informal work, such as housework and caring for children, is not counted as a job, and it is still mostly done by women. A mother who stays at home is therefore shown as &ldquo;no job&rdquo;, even though she does a lot of unpaid work. The real difference in work between men and women is thus larger than this graph shows.
			</p>
		</div>
	</section>

	<!-- Chapter 6: what closing the gap brings, and how to do it -->
	<section id="benefits" class="wide fade" use:reveal use:chapter={"benefits"}>
		<p class="kicker">6. Benefits</p>
		<h2>Why closing the gap is worth it</h2>
		<div class="benefit-text">
			<p>
				Every woman who wants a job but cannot find or keep one is a loss,
				for herself and for society. A study by the European Institute for
				Gender Equality<sup>1</sup> modelled what would happen if women got
				more equal chances in education, work and pay. By 2050:
			</p>
		</div>
		<div class="stat-row">
			<div class="stat">
				<span class="stat-num">10.5 million</span>
				<span class="stat-label">extra jobs in the EU, about 70% of them for women</span>
			</div>
			<div class="stat">
				<span class="stat-num">+6.1 to 9.6%</span>
				<span class="stat-label">GDP per person</span>
			</div>
		</div>
		<div class="benefit-text">
			<p>
				Closing the gap in labour market participation had the biggest
				effect of all the measures tested. Countries with the most room to
				improve would gain the most, around 12% of GDP on average. These
				are projections from a model, not certainties, but they show that a
				smaller gap benefits women and men alike.
			</p>
			<h3>How to close the gap</h3>
		</div>
		<div class="solution-grid">
			<div class="solution">
				<b>Childcare</b>
				<span>Affordable, high-quality care services, so parents can keep working.</span>
			</div>
			<div class="solution">
				<b>Leave and flexible work</b>
				<span>Better parental leave and flexible or part-time work, used equally by women and men.</span>
			</div>
			<div class="solution">
				<b>Sharing care work</b>
				<span>A fairer split of unpaid care between women and men.</span>
			</div>
			<div class="solution">
				<b>Equal pay</b>
				<span>Equal pay rules, less segregation between sectors and fewer career breaks for women.</span>
			</div>
		</div>
		<p class="sources">
			<sup>1</sup> Maceira, H. M. (2017). Economic benefits of gender equality
			in the EU. <i>Intereconomics, 52</i>(3), 178&ndash;183.
			https://doi.org/10.1007/s10272-017-0669-4
		</p>
	</section>

	<!-- What we learned -->
	<section id="end" class="end fade" use:reveal use:chapter={"end"}>
		<p class="kicker">What we learned</p>
		<div class="end-row">
			<div class="end-col">
			<h2>Four things to remember</h2>
			<ol class="learned">
			<li>
				<b>Men still work more often than women:</b>
				{formatRate(eu.empMen)} against {formatRate(eu.empWomen)} in the
				EU, a gap of {formatPoints(eu.empGap)}. Only in a few countries
				and regions is the gap (almost) zero.
			</li>
			<li>
				<b>Men and women work in different sectors:</b> women in care and
				education, men in construction and industry.
			</li>
			<li>
				<b>The gap is closing, slowly:</b> from {formatPoints(
					eu2014.empGap,
				)} in 2014 to {formatPoints(eu.empGap)} in
				{lastYear}. At this speed it takes about {yearsToClose} more years.
			</li>
			<li>
				<b>Closing the gap pays off:</b> closing the employment gap has 
				significant positive impacts. 
			</li>
		</ol>
			</div>
			<div class="end-col">
			<h2>More about gender inequality</h2>
			<figure>
				<div class="video">
					<iframe
						src="https://www.youtube-nocookie.com/embed/0Lg8AEnOIyA"
						title="EIGE: The Gender Equality Index - what is it?"
						loading="lazy"
						allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
						allowfullscreen
					></iframe>
				</div>
			</figure>
			</div>
		</div>
		<button
			class="again"
			onclick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
			>↑ Back to the top</button
		>
	</section>

	<footer>
		<p>
			<b>Data:</b> Eurostat, EU Labour Force Survey, 2014-{lastYear}. Map:
			Eurostat GISCO. Grey on the map = no data (for example the United
			Kingdom, which is no longer in the survey). Video: European Institute for Gender Equality
			(EIGE), on YouTube.
		</p>
		<p>
			<sup>1</sup> Maceira, H. M. (2017). Economic benefits of gender equality
			in the EU. <i>Intereconomics, 52</i>(3), 178&ndash;183.
			https://doi.org/10.1007/s10272-017-0669-4
		</p>
		<p>
			<b>Notes:</b> the employment rate is the share of people aged 15-64 with
			a job. The gap = the employment rate of men minus women, in percentage
			points. The unemployment rate is the share of the labour force aged 15-74
			without a job who are looking for one. Some regional numbers have low
			reliability (Eurostat flag u) or a break in the series (flag b). Built
			with Svelte and SveltePlot.
		</p>
	</footer>
</div>

<style>
	:global(body) {
		margin: 0;
		background: #f7f5f0;
		color: #222;
		font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
		-webkit-font-smoothing: antialiased;
	}
	.progress {
		position: fixed;
		top: 0;
		left: 0;
		height: 4px;
		background: #222;
		z-index: 60;
	}
	nav {
		position: fixed;
		top: 4px;
		left: 50%;
		transform: translate(-50%, -150%);
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px;
		padding: 6px 8px;
		background: rgba(255, 255, 255, 0.95);
		border-radius: 999px;
		box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
		z-index: 50;
		transition: transform 0.4s ease;
		font-size: 13px;
		/* max-content: with left 50% the bar would otherwise only get half of the screen and break into 2 lines */
		width: max-content;
		max-width: calc(100% - 20px);
	}
	nav.shown {
		transform: translate(-50%, 8px);
	}
	nav button {
		font-family: inherit;
		font-size: 13px;
		border: none;
		background: none;
		padding: 5px 10px;
		border-radius: 999px;
		cursor: pointer;
		color: #555;
	}
	nav button.active {
		background: #222;
		color: white;
	}
	section {
		padding: 70px 24px;
		margin: 0 auto;
	}
	.text {
		max-width: 720px;
	}
	.wide {
		max-width: 1320px;
		text-align: center; /* sections 2-5: heading, texts and selector in the middle, like the intro */
	}
	.wide .card {
		text-align: left; /* the graphs keep their own alignment */
	}
	.full {
		padding: 0;
		max-width: none;
	}
	.kicker {
		text-transform: uppercase;
		letter-spacing: 0.1em;
		font-size: 12px;
		font-weight: bold;
		color: #8a8273;
		margin: 0 0 8px 0;
	}
	h2 {
		font-size: 36px;
		line-height: 1.15;
		letter-spacing: -0.02em;
		margin: 0 0 18px 0;
	}
	h3 {
		font-size: 21px;
		margin: 0 0 10px 0;
	}
	p,
	li {
		font-size: 18px;
		line-height: 1.65;
		color: #333;
	}
	.how {
		margin-top: 36px;
		padding: 14px 18px;
		background: white;
		border-radius: 10px;
		font-size: 16px;
	}
	.numbers {
		display: flex;
		flex-wrap: wrap;
		gap: 28px;
		margin-top: 36px;
	}
	.card {
		background: white;
		border-radius: 12px;
		padding: 18px;
		box-shadow: 0 4px 20px rgba(40, 30, 10, 0.07);
		box-sizing: border-box;
		margin-bottom: 30px;
		overflow-x: auto;
	}
	/* a card that is only as wide as its graph (section 5) */
	.card.fit {
		width: fit-content;
		max-width: 100%;
		margin-left: auto;
		margin-right: auto;
	}
	.pair {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 520px), 1fr));
		gap: 24px;
		align-items: stretch; /* both cards of a pair are equally high */
	}
	.pair .card {
		margin-bottom: 0;
	}
	/* section 3: the play button and the slider, above the scatter plot */
	.timectl {
		display: flex;
		align-items: center;
		gap: 10px;
		margin: 0 0 6px 0;
	}
	.time-play {
		width: 34px;
		height: 34px;
		border-radius: 50%;
		border: none;
		background: #222;
		color: white;
		font-size: 12px;
		cursor: pointer;
	}
	.timectl input[type="range"] {
		width: 220px;
		accent-color: #222;
	}
	.time-year {
		font-size: 22px;
		font-variant-numeric: tabular-nums;
	}
	.pair .card {
		min-width: 0;
	}
	.pair :global(.viz) {
		max-width: none;
		padding: 0;
	}
	.pair :global(.viz h1),
	.pair h3 {
		font-size: 21px;
		margin: 0 0 12px 0;
	}
	.picker {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		margin-bottom: 16px;
		font-size: 14px;
		color: #555;
	}
	.picker select {
		font: inherit;
		padding: 6px 10px;
		border: 1px solid #ccc;
		border-radius: 6px;
		background: white;
	}
	.text-block {
		max-width: 820px;
		margin-left: auto;
		margin-right: auto;
	}
	/* grey dashed boxes: text still to be written */
	.placeholder {
		margin: 0 auto 24px auto;
		padding: 2px 18px;
		border: 2px dashed #cfc8b8;
		border-radius: 10px;
	}
	.placeholder p {
		color: #8a8273;
		font-style: italic;
	}
	.pair + .placeholder {
		margin: 24px auto 0 auto;
	}
	.video {
		position: relative;
		width: 100%;
		aspect-ratio: 16 / 9;
		border-radius: 12px;
		overflow: hidden;
		background: #222;
		box-shadow: 0 10px 40px rgba(0, 0, 0, 0.15);
	}
	.video iframe {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		border: 0;
	}
	/* the last section: the three messages and the video next to each other */
	.end {
		max-width: 1100px;
	}
	.end-row {
		display: flex;
		flex-wrap: wrap;
		gap: 40px;
		align-items: flex-start;
	}
	/* both columns start with an h2 at the same height */
	.end-col {
		flex: 1 1 400px;
		min-width: 0;
	}
	.end-col h2 {
		margin-top: 0;
	}
	.end-col .learned {
		margin: 0;
		padding-left: 22px;
	}
	.end-col figure {
		margin: 0;
	}
	.men {
		color: #b35806;
		font-weight: bold;
	}
	.women {
		color: #542788;
		font-weight: bold;
	}
	/* In the texts next to and under the charts the coloured words are only coloured, not bold. */
	section:not(#story) .men,
	section:not(#story) .women {
		font-weight: normal;
	}
	.subtitle {
		font-size: 21px;
		line-height: 1.5;
		color: #555;
		margin-top: -6px;
	}
	/* The summary at the end of every chapter: a white box with a small grey label (no bold text). */
	.takeaway {
		max-width: 820px;
		margin: 34px auto 0 auto;
		padding: 16px 22px;
		background: white;
		border-radius: 10px;
		box-shadow: 0 4px 20px rgba(40, 30, 10, 0.05);
		font-size: 19px;
		line-height: 1.55;
	}
	.takeaway span {
		display: block;
		text-transform: uppercase;
		letter-spacing: 0.1em;
		font-size: 12px;
		color: #8a8273;
		margin-bottom: 4px;
	}
	.learned li {
		margin-bottom: 10px;
	}
	.again {
		font-family: inherit;
		margin-top: 12px;
		padding: 7px 14px;
		font-size: 14px;
		border: 1px solid #bbb;
		border-radius: 999px;
		background: white;
		cursor: pointer;
	}
	footer {
		max-width: 720px;
		margin: 0 auto;
		padding: 30px 24px 80px 24px;
		border-top: 1px solid #ddd6c8;
	}
	footer p {
		font-size: 13px;
		color: #777;
		line-height: 1.6;
	}
	/* Fade in when a section scrolls into view (the class "visible" comes from reveal() in helpers.js). */
	.fade {
		opacity: 0;
		transform: translateY(30px);
		transition:
			opacity 0.9s ease,
			transform 0.9s ease;
	}
	:global(.fade.visible) {
		opacity: 1;
		transform: none;
	}
	@media (max-width: 700px) {
		h2 {
			font-size: 28px;
		}
		p,
		li {
			font-size: 16px;
		}
		nav button {
			padding: 4px 6px;
		}
	}
	.sources {
		margin: 18px auto 0 auto;
		max-width: 900px;
		font-size: 13px;
		line-height: 1.5;
		color: #666;
	}
	.benefit-text {
		max-width: 760px;
		margin: 0 auto 24px auto;
		text-align: left;
	}
	.benefit-text h3 {
		margin: 28px 0 0 0;
		text-align: center;
		font-size: 21px;
	}
	.stat-row {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
		gap: 16px;
		max-width: 640px;
		margin: 0 auto 28px auto;
	}
	.stat {
		background: white;
		border: 1px solid #e3ddd0;
		border-radius: 12px;
		padding: 18px 20px;
		text-align: center;
	}
	.stat-num {
		display: block;
		font-size: 30px;
		font-weight: 700;
		line-height: 1.1;
		color: #222;
	}
	.stat-label {
		display: block;
		margin-top: 6px;
		font-size: 15px;
		line-height: 1.4;
		color: #555;
	}
	.solution-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		gap: 14px;
		max-width: 1000px;
		margin: 0 auto;
	}
	.solution {
		background: white;
		border: 1px solid #e3ddd0;
		border-top: 5px solid #222;
		border-radius: 8px;
		padding: 14px 18px;
		text-align: center;
		font-size: 15px;
		line-height: 1.45;
		color: #444;
	}
	.solution b {
		display: block;
		margin-bottom: 4px;
		font-size: 16px;
		color: #222;
	}
</style>
