<script>
	// My part of the group project: the 2 pie charts of my assignment 3 (where do men and women work?),
	// now as a component, so it can be used under the map of my groupmate (like ChoroplethMap.svelte in class, section 11).
	// The map decides which area is selected and gives its Eurostat code to this component as a prop:
	//   <PieCharts code="BE" />   -> the pies of Belgium (a country, 11 sectors)
	//   <PieCharts code="BE21" /> -> the pies of Prov. Antwerpen (a NUTS 2 region, 9 sectors)
	// The original Eurostat files, downloaded from the Eurostat data browser (Download -> JSON-stat), not changed.
	// Vite can import a .json file directly, it becomes a normal JavaScript object.
	import egan2 from "./lfsa_egan2__custom_24718320_jsonstat.json"; // countries: 21 NACE sections, 15-64, by sex
	import en2 from "./lfst_r_lfe2en2__custom_24687071_jsonstat.json"; // NUTS 2 regions: 10 sector groups, 15-64, by sex
	// The names of the NUTS 2 regions: the same file as the rest of the group (our common dataset), not changed.
	import { nuts2Regions } from "./NUTS2024_level_2_codes_and_names.js";

	// NEW: reading the Eurostat JSON-stat files.
	// In JSON-stat all numbers are in one list "value", and the place of a number tells which country, sex, sector
	// and year it belongs to (like the rows and columns of a table glued together). This function turns the file back
	// into normal rows like { geo: "BE", sex: "M", nace_r2: "A", time: "2024", value: 61.5 }.
	function readJsonStat(file) {
		// For every dimension (geo, sex, ...) the list of its codes in the right order.
		const codes = [];
		for (const id of file.id) {
			const index = file.dimension[id].category.index;
			codes.push(Object.keys(index).sort((a, b) => index[a] - index[b]));
		}
		const rows = [];
		for (const key in file.value) {
			// The number of the place is split into one position per dimension, starting with the last dimension.
			let place = Number(key);
			const row = {};
			for (let n = file.id.length - 1; n >= 0; n--) {
				const position = place % file.size[n];
				place = Math.floor(place / file.size[n]);
				row[file.id[n]] = codes[n][position];
			}
			row.value = file.value[key];
			rows.push(row);
		}
		return rows;
	}

	// The year and age group of the pies (the same as in my assignment 3).
	const year = "2024";
	const age = "Y15-64";

	// The 21 NACE sections of the countries in the 11 sectors of my assignment 3.
	const countryGroups = {
		A: "Agriculture",
		B: "Industry & energy",
		C: "Industry & energy",
		D: "Industry & energy",
		E: "Industry & energy",
		F: "Construction",
		G: "Trade, transport & hotels",
		H: "Trade, transport & hotels",
		I: "Trade, transport & hotels",
		J: "ICT",
		K: "Finance & real estate",
		L: "Finance & real estate",
		M: "Business services",
		N: "Business services",
		O: "Public administration",
		P: "Education",
		Q: "Health & social work",
		R: "Arts & other services",
		S: "Arts & other services",
		T: "Arts & other services",
		U: "Arts & other services",
	};
	// The 10 sector groups of the regions in 9 sectors (K and L together, like for the countries).
	const regionGroups = {
		A: "Agriculture",
		"B-E": "Industry & energy",
		F: "Construction",
		"G-I": "Trade, transport & hotels",
		J: "ICT",
		K: "Finance & real estate",
		L: "Finance & real estate",
		M_N: "Business services",
		"O-Q": "Public sector, education & health",
		"R-U": "Arts & other services",
	};

	// The country names from the Eurostat file, for example BE -> Belgium.
	const countryNames = egan2.dimension.geo.category.label;

	// This makes the rows of the pies for one file: for every area and sex, the people per sector and the share
	// (% of all working men or women of that area). "Not published" = the total minus all published sectors,
	// so the shares of one pie add up to 100%. Eurostat gives thousands of people, so * 1000.
	function sectorRows(file, groups, level) {
		const totals = {};
		const people = {};
		for (const d of readJsonStat(file)) {
			if (d.time !== year || d.age !== age || d.sex === "T") {
				continue;
			}
			// Countries: only 2-letter codes and the EU-27. Regions: only the codes of the group's NUTS 2 file.
			if (level === "Countries" && d.geo.length !== 2 && d.geo !== "EU27_2020") {
				continue;
			}
			if (level === "Regions" && nuts2Regions[d.geo] === undefined) {
				continue;
			}
			const key = d.geo + "|" + d.sex;
			if (d.nace_r2 === "TOTAL") {
				totals[key] = d.value;
			} else if (groups[d.nace_r2] !== undefined) {
				if (people[key] === undefined) {
					people[key] = {};
				}
				const sector = groups[d.nace_r2];
				people[key][sector] = (people[key][sector] || 0) + d.value;
			}
		}
		const rows = [];
		for (const key in totals) {
			const [geo, sexCode] = key.split("|");
			const sex = sexCode === "M" ? "Men" : "Women";
			let name = geo === "EU27_2020" ? "EU-27" : countryNames[geo];
			if (level === "Regions") {
				name = nuts2Regions[geo];
			}
			const total = totals[key];
			const sectors = people[key] || {};
			let published = 0;
			for (const sector in sectors) {
				published = published + sectors[sector];
				rows.push(makeRow(geo, name, level, sex, sector, sectors[sector], total));
			}
			// Only when the rest is at least 0.1% of the pie, a smaller rest is just rounding in the Eurostat numbers.
			if (Math.round(((total - published) / total) * 1000) / 10 > 0) {
				rows.push(makeRow(geo, name, level, sex, "Not published", total - published, total));
			}
		}
		return rows;
	}

	// One row of the pies, the share is rounded to 1 decimal (Math.round(x * 10) / 10), like the Eurostat numbers.
	function makeRow(geo, name, level, sex, sector, value, total) {
		return {
			code: geo,
			name: name,
			level: geo === "EU27_2020" ? "EU" : level,
			sex: sex,
			sector: sector,
			people: Math.round(value * 1000),
			share: Math.round((value / total) * 1000) / 10,
		};
	}

	// All rows of the pies: the countries (11 sectors) and the regions (9 sectors).
	const sectorData = [
		...sectorRows(egan2, countryGroups, "Countries"),
		...sectorRows(en2, regionGroups, "Regions"),
	];

	// The prop from the map (https://svelte.dev/docs/svelte/$props). "EU27_2020" = the EU-27.
	let { code } = $props();

	// Colours are oragenge for men and purple for women (the same as in my assignment 3).
	const sexColors = { Men: "#b35806", Women: "#542788" };

	// This shows the numbers with a thousands separator for example 2627600 -> 2,627,600
	function formatNumber(n) {
		return n.toLocaleString("en-GB");
	}

	// NEW: the first row of the selected code, so I know its name and if it is a country or a region.
	let place = $derived(sectorData.find((d) => d.code === code));
	let level = $derived(place ? place.level : "");

	// NEW: the name of the area in a sentence: "the Netherlands", "the EU-27", and a region gets its name from the
	// common NUTS file of the group, with its country between brackets, for example "Prov. Antwerpen (Belgium)".
	// The first 2 letters of a region code are the country code (BE21 -> BE).
	function nameText(d) {
		if (d === undefined) {
			return code;
		}
		if (d.level === "Regions") {
			const country = sectorData.find((row) => row.code === code.slice(0, 2));
			let name = nuts2Regions[code];
			if (name === undefined) {
				name = d.name;
			}
			if (country) {
				return name + " (" + country.name + ")";
			}
			return name;
		}
		if (d.name === "Netherlands" || d.name === "EU-27") {
			return "the " + d.name;
		}
		return d.name;
	}
	let placeName = $derived(nameText(place));

	// NEW: 11 sectors for a country, 9 for a region.
	let currentOrder = $derived(level === "Regions" ? regionSectorOrder : sectorOrder);


	// The pie charts for the sectors

	// These are the 11 sectors of a country, it goes from mostly men (construction) to mostly women (health) in the EU,
	// so the pie slices are always in the same order it goes clockwise from the top
	const sectorOrder = [
		"Construction",
		"Industry & energy",
		"Agriculture",
		"ICT",
		"Trade, transport & hotels",
		"Business services",
		"Finance & real estate",
		"Public administration",
		"Arts & other services",
		"Education",
		"Health & social work",
	];

	// NEW: a NUTS 2 region has only 9 sectors, because Eurostat puts public administration, education and health
	// together for the regions. The order is the same as for the countries.
	const regionSectorOrder = [
		"Construction",
		"Industry & energy",
		"Agriculture",
		"ICT",
		"Trade, transport & hotels",
		"Business services",
		"Finance & real estate",
		"Arts & other services",
		"Public sector, education & health",
	];

	// Add color per sector
	// 'Not published' is light grey
	const sectorColors = {
		Construction: "#9c755f",
		"Industry & energy": "#4e79a7",
		Agriculture: "#59a14f",
		ICT: "#76b7b2",
		"Trade, transport & hotels": "#edc949",
		"Business services": "#bab0ab",
		"Finance & real estate": "#a0cbe8",
		"Public administration": "#8cd17d",
		"Arts & other services": "#d7b5a6",
		Education: "#ff9da7",
		"Health & social work": "#e15759",
		"Public sector, education & health": "#d37295", // NEW: the combined sector of the regions
		"Not published": "#dddddd",
	};

	// This gets the name of a sector, it is used inside a sentence for hover or so,
	// it's in small letters, but ICT stays in capitals
	function sectorText(sector) {
		if (sector === "ICT") {
			return "ICT";
		}
		return sector.toLowerCase();
	}

	let selectedSector = $state(""); // the clicked sector, if ='' means nothing is clicked
	let hoveredSector = $state(""); // the sector under the mouse, if='' means no sector is under the mouse

	// This runs when I click a slice or a legend button. It works like an on/off switch:
	// If I click a new sector, it is stored in selectedSector, so the info box shows it and it gets a black outline.
	// If I click again the same sector, the selectedSector becomes '' (empty), so nothing is selected anymore.
	function selectSector(sector) {
		if (selectedSector === sector) {
			selectedSector = "";
		} else {
			selectedSector = sector;
		}
	}

	// It's the same as above but when a sector is hovered, it takes the sector where the mouse is on.
	function showSector(sector) {
		hoveredSector = sector;
	}
	// This function is done when the mouse leaves the sector, so no mouse hover anymore.
	function hideSector() {
		hoveredSector = "";
	}

	// This function finds the row of one sector for one area and sex and returns it.
	// The d is one row of sectorData, .find checks every row d and gives back the first row where the code,
	// sex and sector are all the same as what the user asked. If there is no such row, it gives undefined.
	// (I use the code and not the name, because some regions have the same name as their country, like Luxembourg.)
	function findSector(code, sex, sector) {
		return sectorData.find(
			(d) => d.code === code && d.sex === sex && d.sector === sector,
		);
	}

	// This finds the total number of working men or women in an area, the for loop goes over all
	// the sector rows d and adds up the people, so this is everybody who works.
	function totalWorkers(code, sex) {
		let total = 0;
		for (const d of sectorData) {
			if (d.code === code && d.sex === sex) {
				total = total + d.people;
			}
		}
		return total;
	}

	// This is the SVG path of one pie slice, angles in radians and 0 = top.
	// M = move to the centre, L = line to the start of the arc, A = arc to the end, Z = back to the centre
	function arcPath(startAngle, endAngle, radius) {
		// A slice of 100% (the whole pie) would end at exactly the same point where it starts,
		// and SVG does not draw an arc from a point to the same point, so the pie would be empty.
		// That is why the slice is a full circle (2 * Math.PI) minus 0.001 radians, so
		// then the end point is just before the start point, the arc is drawn, and the tiny gap is invisible.
		// Math.min takes the smallest of the two numbers, so a normal slice keeps its own endAngle,
		// only a slice of 100% gets the slightly smaller end.
		const end = Math.min(endAngle, startAngle + 2 * Math.PI - 0.001);

		const x1 = radius * Math.sin(startAngle);
		const y1 = -radius * Math.cos(startAngle);
		const x2 = radius * Math.sin(end);
		const y2 = -radius * Math.cos(end);

		// Between two points there is a short way and a long way around the circle.
		// largeArc tells SVG which one, so 0 = the short way, 1 = the long way.
		// Math.PI radians = half of the circle, so when the slice is bigger than half, it is 1.
		let largeArc = 0;
		if (end - startAngle > Math.PI) {
			largeArc = 1;
		}

		// Here I glue the drawing steps of the path together with + so "M 0 0 L 0 -105 A 105 105 0 0 1 60 -86 Z":
		// It starts in the centre (M), draws line to the edge (L), then the curve along the edge to the end (A),
		// and back to the centre (Z).
		return (
			"M 0 0 L " +
			x1 +
			" " +
			y1 +
			" A " +
			radius +
			" " +
			radius +
			" 0 " +
			largeArc +
			" 1 " +
			x2 +
			" " +
			y2 +
			" Z"
		);
	}

	// The slices of one pie, in the legend order, each slice starts where the last one stopped
	// and its size = share of the full circle (2 * Math.PI)
	function pieSlices(code, sex, order) {
		const slices = [];
		let angle = 0;
		for (const sector of [...order, "Not published"]) {
			const d = findSector(code, sex, sector);
			if (d) {
				const endAngle = angle + (d.share / 100) * 2 * Math.PI;
				slices.push({ ...d, startAngle: angle, endAngle: endAngle });
				angle = endAngle;
			}
		}
		return slices;
	}

	const pieRadius = 105;

	// This gets the position of the % label, it's in the middle of the slice, at 70% of the radius
	function labelX(slice, radius) {
		return 0.7 * radius * Math.sin((slice.startAngle + slice.endAngle) / 2);
	}
	function labelY(slice, radius) {
		return (
			-0.7 * radius * Math.cos((slice.startAngle + slice.endAngle) / 2)
		);
	}

	// The % labels of the small slices (1% to 4%), outside the pie with a small grey line to the slice.
	// This was done by AI.
	function smallLabels(slices, radius) {
		const right = [];
		const left = [];
		for (const slice of slices) {
			// Math.round, so a slice of 4.6% (shown as 5%) is inside like the other 5% slices
			if (Math.round(slice.share) >= 1 && Math.round(slice.share) < 5) {
				const angle = (slice.startAngle + slice.endAngle) / 2;
				const label = {
					text: Math.round(slice.share) + "%",
					x1: radius * Math.sin(angle),
					y1: -radius * Math.cos(angle),
					x2: (radius + 10) * Math.sin(angle),
					y2: -(radius + 10) * Math.cos(angle),
					y: -(radius + 10) * Math.cos(angle), // the height of the label, it can still move down
				};
				if (Math.sin(angle) >= 0) {
					right.push(label);
				} else {
					left.push(label);
				}
			}
		}
		// Two labels that are almost at the same height would be on top of each other.
		// So on each side I sort the labels from top to bottom, and when a label is less than 13 px
		// under the label above it, it moves down to 13 px under that label.
		for (const side of [right, left]) {
			side.sort((a, b) => a.y - b.y);
			for (let i = 1; i < side.length; i++) {
				if (side[i].y - side[i - 1].y < 13) {
					side[i].y = side[i - 1].y + 13;
				}
			}
		}
		// The column of the labels: 22 px outside the pie. textAnchor 'start' means the text starts there
		// This is for the % label outside pie parts, done with AI.
		for (const label of right) {
			label.x = radius + 22;
			label.anchor = "start";
		}
		for (const label of left) {
			label.x = -(radius + 22);
			label.anchor = "end";
		}
		return [...right, ...left];
	}

	function labelLine(label) {
		let endX = label.x - 3;
		if (label.anchor === "end") {
			endX = label.x + 3;
		}
		return (
			label.x1 +
			"," +
			label.y1 +
			" " +
			label.x2 +
			"," +
			label.y2 +
			" " +
			endX +
			"," +
			label.y
		);
	}

	// This makes a part of the info box sentence, for men or for women, it is used to get this
	// 6.4% of the working men (156,200 men).
	// The row = the sector row from findSector, word = 'men' or 'women', so I can use the same function for both.
	function sexText(row, word) {
		if (row === undefined) {
			return (
				"an unknown share of the working " + word + " (not published)"
			);
		}
		return (
			row.share +
			"% of the working " +
			word +
			" (" +
			formatNumber(row.people) +
			" " +
			word +
			")"
		);
	}

	// This makes the last sentence of the info box, of all the people in this sector, how many % are women (or men).
	// It is uses this: people of women / (people of men + people of women) * 100, Math.round makes it a whole number, to get
	// the share of women.
	function womenShareText(code, sector) {
		const men = findSector(code, "Men", sector);
		const women = findSector(code, "Women", sector);
		if (men === undefined || women === undefined) {
			return "";
		}
		const womenShare = Math.round(
			(women.people / (men.people + women.people)) * 100,
		);
		if (womenShare >= 50) {
			return (
				"So " +
				womenShare +
				"% of the people who work in this sector are women."
			);
		}
		return (
			"So " +
			(100 - womenShare) +
			"% of the people who work in this sector are men."
		);
	}

	// Data based on user selection (the code that comes from the map)
	let menSlices = $derived(pieSlices(code, "Men", currentOrder)); // pie chart men
	let womenSlices = $derived(pieSlices(code, "Women", currentOrder)); // pie chart women

	// This sets the sector used in the info box, it's the sector under the mouse, and if the mouse is on no sector,
	// it uses the clicked sector.
	let infoSector = $derived(
		hoveredSector !== "" ? hoveredSector : selectedSector,
	);

	// This is true when one of the 2 pies has a 'Not published' slice, then it also gets a legend button.
	// .some gives true if at least 1 slice has this sector.
	let hasNotPublished = $derived(
		menSlices.some((d) => d.sector === "Not published") ||
			womenSlices.some((d) => d.sector === "Not published"),
	);

	// It finds the row with the highest share in a list, it finds the most common sector and then it's used to print in subtitle.
	function biggest(rows) {
		let best = rows[0];
		for (const d of rows) {
			if (d.share > best.share) {
				best = d;
			}
		}
		return best;
	}

	// For the subtitle, it finds the most common sector of men and of women in the selected country or region.
	// The 'Not published' rows are taken out with the .filter, because that is not a sector.
	function sectorSubtitle(code) {
		const menRows = sectorData.filter(
			(d) => d.code === code && d.sex === "Men" && d.sector !== "Not published",
		);
		const womenRows = sectorData.filter(
			(d) => d.code === code && d.sex === "Women" && d.sector !== "Not published",
		);
		if (menRows.length === 0 || womenRows.length === 0) {
			return (
				"Eurostat does not publish the sectors of the workers in " +
				placeName +
				" (too few people interviewed)."
			);
		}
		// (The sentence "Most working women in ... work in ..." was dropped on purpose.)
		return "";
	}
</script>

<div class="pies">
		<h2 class="part-title">
			Where do men and women work in {placeName}?
		</h2>
		{#if sectorSubtitle(code)}
			<p class="part-subtitle">
				{sectorSubtitle(code)}
			</p>
		{/if}
		<p class="part-note">
			How all {formatNumber(
				totalWorkers(code, "Men"),
			)} working men and
			{formatNumber(
				totalWorkers(code, "Women"),
			)} working women
			aged 15-64 are spread over {currentOrder.length} sectors (2024). Hover over or
			click a slice.
			{#if level === "Regions"}
				For a region Eurostat puts public administration, education and health together, so there are 9 sectors.
			{/if}
		</p>
		<!-- SveltePlot has no mark for pie charts, so I used AI to draw the 2 pies (men and women) in plain SVG:
     		each slice is a path, made with the arcPath function (above). This part is also done by AI -->
		<svg viewBox="0 0 620 300" width="100%" style="max-width: 620px; height: auto; display: block">
			{#each ["Men", "Women"] as sex, i}
				<!-- translate moves the centre of the pie to (155, 150) or (465, 150), so there is room
				     left and right of both pies for the small % labels -->
				<g transform={"translate(" + (155 + i * 310) + ", 150)"}>
					<text
						y={-(pieRadius + 25)}
						text-anchor="middle"
						font-weight="bold"
						fill={sexColors[sex]}>{sex}</text
					>
					{#each sex === "Men" ? menSlices : womenSlices as slice}
						<!-- The onclick keeps the sector in the info box, onmouseover shows it while the mouse is on it -->
						<path
							d={arcPath(
								slice.startAngle,
								slice.endAngle,
								pieRadius,
							)}
							fill={sectorColors[slice.sector]}
							stroke="white"
							cursor="pointer"
							onclick={function () {
								selectSector(slice.sector);
							}}
							onmouseover={function () {
								showSector(slice.sector);
							}}
							onmouseout={function () {
								hideSector();
							}}
						/>
					{/each}
					<!-- For the outlines in legend items I used a second loop over the slices, after the color loop, 
					 so the outline is drawn on top.
					 Clicked sector = thick black outline (stays), sector under the mouse = thin grey outline 
					 (only while hovering). -->
					{#each sex === "Men" ? menSlices : womenSlices as slice}
						{#if slice.sector === selectedSector}
							<path
								d={arcPath(
									slice.startAngle,
									slice.endAngle,
									pieRadius,
								)}
								fill="none"
								stroke="black"
								stroke-width="2.5"
								pointer-events="none"
							/>
						{:else if slice.sector === hoveredSector}
							<path
								d={arcPath(
									slice.startAngle,
									slice.endAngle,
									pieRadius,
								)}
								fill="none"
								stroke="#555555"
								stroke-width="1.5"
								pointer-events="none"
							/>
						{/if}
					{/each}
					<!-- This adds % labels inside the pie, only for slices of at least 5% (otherwise they do not fit) -->
					{#each sex === "Men" ? menSlices : womenSlices as slice}
						{#if Math.round(slice.share) >= 5}
							<text
								x={labelX(slice, pieRadius)}
								y={labelY(slice, pieRadius)}
								text-anchor="middle"
								dominant-baseline="middle"
								font-size="11"
								pointer-events="none"
								>{Math.round(slice.share)}%</text
							>
						{/if}
					{/each}
					<!-- This adds then the % labels of the small slices (1% to 4%) outside the pie,
					it uses a grey polyline from the slice to the label, and shows the label. 
					Slices under 1% get no label, their % is in the info box when you hover over or click them. Doen with AI-->
					{#each smallLabels(sex === "Men" ? menSlices : womenSlices, pieRadius) as label}
						<polyline
							points={labelLine(label)}
							fill="none"
							stroke="#999999"
							stroke-width="1"
						/>
						<text
							x={label.x}
							y={label.y}
							text-anchor={label.anchor}
							dominant-baseline="middle"
							font-size="10"
							fill="#333333">{label.text}</text
						>
					{/each}
				</g>
			{/each}
		</svg>

		<!-- The legend items can also be clicked and hover over, so small slices can be chosen.
		     The class:selected (black border) is only for the clicked sector, class:hovered (grey
		     background) for the sector under the mouse. -->
		<div class="legend">
			{#each currentOrder as sector}
				<button
					class:selected={sector === selectedSector}
					class:hovered={sector === hoveredSector}
					onclick={function () {
						selectSector(sector);
					}}
					onmouseover={function () {
						showSector(sector);
					}}
					onmouseout={function () {
						hideSector();
					}}
					onfocus={function () {
						showSector(sector);
					}}
					onblur={function () {
						hideSector();
					}}
				>
					<span
						class="swatch"
						style={"background:" + sectorColors[sector]}
					></span>{sector}
				</button>
			{/each}
			<!-- The grey Not published part is only there when a pie has a grey slice= not published part. -->
			{#if hasNotPublished}
				<button
					class:selected={selectedSector === "Not published"}
					class:hovered={hoveredSector === "Not published"}
					onclick={function () {
						selectSector("Not published");
					}}
					onmouseover={function () {
						showSector("Not published");
					}}
					onmouseout={function () {
						hideSector();
					}}
					onfocus={function () {
						showSector("Not published");
					}}
					onblur={function () {
						hideSector();
					}}
				>
					<span
						class="swatch"
						style={"background:" +
							sectorColors["Not published"]}
					></span>Not published
				</button>
			{/if}
		</div>

		<!-- This is for the info box, the left border gets the colour of the sector (same as in my Assignment 2).
		It shows the hovered sector and if none is hovered over it shows the clicked sector. -->
		<div
			class="info-box"
			style={"border-left-color: " +
				(infoSector === "" ? "#cccccc" : sectorColors[infoSector])}
		>
			{#if infoSector === ""}
				Hover over or click a slice (or a sector in the legend) to
				see how many men and women work in that sector.
			{:else if infoSector === "Not published"}
				<b>Not published</b><br />
				In {placeName}, Eurostat does not publish the sector of
				<span class="men"
					>{sexText(
						findSector(
							code,
							"Men",
							"Not published",
						),
						"men",
					)}</span
				>
				and
				<span class="women"
					>{sexText(
						findSector(
							code,
							"Women",
							"Not published",
						),
						"women",
					)}</span
				>, because too few people were interviewed or they gave no
				answer.
			{:else if findSector(code, "Men", infoSector) === undefined && findSector(code, "Women", infoSector) === undefined}
				<b>{infoSector}</b><br />
				Eurostat does not publish how many men and women in
				{placeName} work in {sectorText(
					infoSector,
				)} (too few people interviewed).
			{:else}
				<b>{infoSector}</b><br />
				In {placeName},
				<span class="men"
					>{sexText(
						findSector(
							code,
							"Men",
							infoSector,
						),
						"men",
					)}</span
				>
				and
				<span class="women"
					>{sexText(
						findSector(
							code,
							"Women",
							infoSector,
						),
						"women",
					)}</span
				>
				work in {sectorText(infoSector)}.
				{womenShareText(code, infoSector)}
			{/if}
		</div>
	</div>

<style>
	/* The same styles as my assignment 3 (sans-serif, colours of men and women, legend buttons, info box). */
	.pies {
		font-family: sans-serif;
		width: 100%;
		max-width: 620px;
	}	.women {
		color: #542788;
		font-weight: bold;
	}
	.men {
		color: #b35806;
		font-weight: bold;
	}
	.legend {
		max-width: 560px;
	}
	/* The legend buttons, colour square + sector name, black border = selected sector */
	.legend button {
		font-size: 12px;
		margin: 2px;
		padding: 3px 6px;
		background: white;
		border: 1px solid #cccccc;
		border-radius: 4px;
		cursor: pointer;
	}
	.legend button.selected {
		border: 2px solid black;
		font-weight: bold;
	}
	/* the sector under the mouse, a light grey background, so you can see the difference between
	hovering and clicking. */
	.legend button.hovered {
		background: #eeeeee;
	}
	.swatch {
		display: inline-block;
		width: 10px;
		height: 10px;
		margin-right: 5px;
	}
	.part-title {
		font-size: 18px;
		margin: 5px 0;
	}
	.part-note {
		font-size: 13px;
		color: #555;
		margin: 0 0 5px 0;
	}
	.part-subtitle {
		font-size: 14px;
		font-weight: bold;
		margin: 0 0 5px 0;
	}
	/* The info box under the pies, it's a white box with a thick coloured left edge
	(border-left 5px solid, the colour is set in the HTML part with the colour of the sector) */
	.info-box {
		max-width: 540px;
		min-height: 60px;
		margin-top: 10px;
		padding: 8px 10px;
		font-size: 14px;
		line-height: 1.45;
		color: #333;
		border: 1px solid #cccccc;
		border-left: 5px solid;
		border-radius: 4px;
	}
</style>
