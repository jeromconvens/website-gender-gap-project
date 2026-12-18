// Reading our common Eurostat files (the original JSON-stat downloads, not changed) into normal rows,
// for the quiz, the big numbers, the scatterplot and the sector chart. The same readJsonStat function as in
// PieCharts.svelte. (The map and the charts of my groupmates read the same files in their own way.)
import empCountries from "./lfsi_emp_a__custom_24686654_jsonstat.json"; // employment rate countries, 15-64, by sex (group file)
import empRegions from "./tgs00007_page_jsonstat.json"; // employment rate NUTS 2 regions, 15-64, by sex (group file)
import egan2 from "./lfsa_egan2__custom_24718320_jsonstat.json"; // working people per sector, countries
import en2 from "./lfst_r_lfe2en2__custom_24687071_jsonstat.json"; // working people per sector, NUTS 2 regions
import { nuts2Regions } from "./NUTS2024_level_2_codes_and_names.js"; // the names of the regions (group file)
import unempCountries from "./une_rt_a__custom_24686962_jsonstat.json"; // unemployment rate countries, 15-74, by sex
import unempRegions from "./tgs00010__custom_24686972_jsonstat.json"; // unemployment rate NUTS 2 regions, 15-74, by sex
import children from "./lfst_hheredch__custom_24849416_jsonstat.json"; // employment rate by number of children, by sex
import ages from "./lfsa_ergan__custom_24849876_jsonstat.json"; // employment rate by age group of 5 years, by sex

// In JSON-stat all numbers are in one list "value", and the place of a number tells which country, sex
// and year it belongs to. This function turns the file back into rows like { geo: "BE", sex: "M", time: "2024", value: 61.5 }.
export function readJsonStat(file) {
	const codes = [];
	for (const id of file.id) {
		const index = file.dimension[id].category.index;
		codes.push(Object.keys(index).sort((a, b) => index[a] - index[b]));
	}
	const rows = [];
	for (const key in file.value) {
		let place = Number(key);
		const row = {};
		for (let n = file.id.length - 1; n >= 0; n--) {
			const position = place % file.size[n];
			place = Math.floor(place / file.size[n]);
			row[file.id[n]] = codes[n][position];
		}
		row.value = file.value[key];
		// The Eurostat flag: "u" = low reliability, "b" = break in the series.
		row.flag = file.status ? file.status[key] : undefined;
		rows.push(row);
	}
	return rows;
}

export const euCode = "EU27_2020";

// The 27 EU countries (for the quiz question about the EU).
export const euCountries = [
	"BE", "BG", "CZ", "DK", "DE", "EE", "IE", "EL", "ES", "FR", "HR", "IT", "CY", "LV",
	"LT", "LU", "HU", "MT", "NL", "AT", "PL", "PT", "RO", "SI", "SK", "FI", "SE",
];

// The country names from the Eurostat file, for example BE -> Belgium. The EU gets a short name.
const countryNames = { ...empCountries.dimension.geo.category.label, EU27_2020: "EU-27" };
export function countryName(code) {
	return countryNames[code] || code;
}

// The name of a region or country: a region gets its country between brackets.
export function placeName(code) {
	if (code.length === 4) {
		return (nuts2Regions[code] || code) + " (" + countryName(code.slice(0, 2)) + ")";
	}
	return countryName(code);
}

// The name inside a sentence: "the Netherlands", "the EU-27".
export function placeInSentence(code) {
	const name = placeName(code);
	if (name === "Netherlands" || name === "EU-27") {
		return "the " + name;
	}
	return name;
}

// All employment rates in one list: one row per area and year, with the rate of men, women and everybody.
// level = "Countries" (2 letters + the EU) or "Regions" (4 letters, only the codes of the group's NUTS file).
function addRows(places, rows, level) {
	for (const d of rows) {
		if (level === "Countries" && d.geo.length !== 2 && d.geo !== euCode) {
			continue;
		}
		if (level === "Regions" && nuts2Regions[d.geo] === undefined) {
			continue;
		}
		const key = d.geo + "|" + d.time;
		if (places[key] === undefined) {
			places[key] = { code: d.geo, level: d.geo === euCode ? "EU" : level, year: Number(d.time) };
		}
		const sex = d.sex === "M" ? "Men" : d.sex === "F" ? "Women" : "Total";
		places[key]["emp" + sex] = d.value;
	}
}

function makePlaces() {
	const places = {};
	addRows(places, readJsonStat(empCountries), "Countries");
	addRows(places, readJsonStat(empRegions), "Regions");
	const list = Object.values(places);
	// The gender employment gap: employment rate of men minus women, in percentage points (1 decimal).
	for (const d of list) {
		if (d.empMen !== undefined && d.empWomen !== undefined) {
			d.empGap = Math.round((d.empMen - d.empWomen) * 10) / 10;
		}
	}
	return list;
}

// All areas and years, for example { code: "BE", level: "Countries", year: 2025, empTotal: 67.4, empMen: 70.6, empWomen: 64.2, empGap: 6.4 }
export const places = makePlaces();

export const years = [...new Set(places.map((d) => d.year))].sort((a, b) => a - b);
export const lastYear = years[years.length - 1];

// One area in one year.
export function findPlace(code, year) {
	return places.find((d) => d.code === code && d.year === year);
}

// The sectors, the same groups as in my assignment 3 and in PieCharts.svelte: 21 NACE sections -> 11 sectors
// for the countries, 10 groups -> 9 sectors for the regions (public administration, education and health together).
const countryGroups = {
	A: "Agriculture", B: "Industry & energy", C: "Industry & energy", D: "Industry & energy", E: "Industry & energy",
	F: "Construction", G: "Trade, transport & hotels", H: "Trade, transport & hotels", I: "Trade, transport & hotels",
	J: "ICT", K: "Finance & real estate", L: "Finance & real estate", M: "Business services", N: "Business services",
	O: "Public administration", P: "Education", Q: "Health & social work",
	R: "Arts & other services", S: "Arts & other services", T: "Arts & other services", U: "Arts & other services",
};
const regionGroups = {
	A: "Agriculture", "B-E": "Industry & energy", F: "Construction", "G-I": "Trade, transport & hotels", J: "ICT",
	K: "Finance & real estate", L: "Finance & real estate", M_N: "Business services",
	"O-Q": "Public sector, education & health", "R-U": "Arts & other services",
};

// The working people (in thousands) per area, sex and sector in 2024, ages 15-64:
// sectorPeople["BE"]["F"]["Education"] = 330.1, sectorPeople["BE"]["F"].TOTAL = 2353.6
function readSectors(file, groups) {
	const result = {};
	for (const d of readJsonStat(file)) {
		if (d.time !== "2024" || d.age !== "Y15-64" || d.sex === "T") {
			continue;
		}
		if (result[d.geo] === undefined) {
			result[d.geo] = { M: {}, F: {} };
		}
		const people = result[d.geo][d.sex];
		if (d.nace_r2 === "TOTAL") {
			people.TOTAL = d.value;
		} else if (groups[d.nace_r2] !== undefined) {
			const sector = groups[d.nace_r2];
			people[sector] = (people[sector] || 0) + d.value;
		}
	}
	return result;
}
const sectorPeople = { ...readSectors(en2, regionGroups), ...readSectors(egan2, countryGroups) };

// The share of working women (or men) in every sector, biggest first, for the quiz.
function sectorShares(code, sexCode) {
	const people = sectorPeople[code][sexCode];
	return Object.keys(people)
		.filter((sector) => sector !== "TOTAL")
		.map((sector) => ({ sector: sector, share: Math.round((people[sector] / people.TOTAL) * 1000) / 10 }))
		.sort((a, b) => b.share - a.share);
}
export const euSectorsWomen = sectorShares(euCode, "F");
export const euSectorsMen = sectorShares(euCode, "M");

// For the sector chart: in every sector, how many of the workers are women and how many are men (in %).
// Only sectors where Eurostat publishes both men and women. Sorted from most women to most men.
export function sectorBalance(code) {
	const area = sectorPeople[code];
	if (area === undefined) {
		return [];
	}
	return Object.keys(area.F)
		.filter((sector) => sector !== "TOTAL" && area.M[sector] !== undefined)
		.map((sector) => {
			const women = area.F[sector];
			const men = area.M[sector];
			return {
				sector: sector,
				women: Math.round((women / (women + men)) * 1000) / 10,
				men: Math.round((men / (women + men)) * 1000) / 10,
				people: Math.round((women + men) * 1000),
			};
		})
		.sort((a, b) => b.women - a.women);
}

// A rate with 1 decimal and a % sign, for example 72 -> 72.0%
export function formatRate(n) {
	if (n === undefined) {
		return "no data";
	}
	return n.toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";
}
export function formatPoints(n) {
	return Math.abs(n).toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " points";
}

// ---------- Unemployment (for the map dropdown) ----------
// The unemployment rate = the share of the labour force aged 15-74 without a job who are looking for one
// (une_rt_a for the countries, unit "% of the labour force"; tgs00010 for the regions, all education levels).
// unemployment["BE|2025"] = { total: 5.9, men: 6.3, women: 5.4 }
function readUnemployment() {
	const result = {};
	const rows = [
		...readJsonStat(unempCountries).filter((d) => d.unit === "PC_ACT"),
		...readJsonStat(unempRegions).filter((d) => d.isced11 === "TOTAL"),
	];
	for (const d of rows) {
		const key = d.geo + "|" + d.time;
		if (result[key] === undefined) {
			result[key] = {};
		}
		const sex = d.sex === "M" ? "men" : d.sex === "F" ? "women" : "total";
		result[key][sex] = d.value;
	}
	return result;
}
export const unemployment = readUnemployment();

// ---------- Children (chapter 5) ----------
// The employment rate of men and women aged 25-49 by number of children, in the last year (lfst_hheredch):
// childRates["BE"] = { "0": { men: 80.0, women: 80.1 }, "1": {...}, "2": {...}, GE3: {...}, LT6: {...} }
// LT6 = the youngest child is younger than 6 (all numbers of children together).
export const childYear = "2025";
function readChildren() {
	const result = {};
	for (const d of readJsonStat(children)) {
		if (d.age !== "Y25-49" || d.time !== childYear || d.sex === "T") {
			continue;
		}
		let step;
		if (d.agechild === "TOTAL" && d.n_child !== "TOTAL") {
			step = d.n_child; // "0", "1", "2" or "GE3"
		} else if (d.n_child === "TOTAL" && d.agechild === "Y_LT6") {
			step = "LT6";
		} else {
			continue;
		}
		if (result[d.geo] === undefined) {
			result[d.geo] = {};
		}
		if (result[d.geo][step] === undefined) {
			result[d.geo][step] = {};
		}
		result[d.geo][step][d.sex === "M" ? "men" : "women"] = d.value;
	}
	return result;
}
export const childRates = readChildren();

// ---------- Age (chapter 5) ----------
// The employment rate of men and women per age group of 5 years in the last year (lfsa_ergan, all citizens):
// ageRates["BE"] = [ { age: "15-19", from: 15, mid: 17, men: 15.2, women: 14.1, gap: 1.1, low: false }, ... ]
// "mid" is the middle of the age group, so the groups can stand on a normal number axis. low = Eurostat flag u.
export const ageYear = "2025";
const ageGroups = ["Y15-19", "Y20-24", "Y25-29", "Y30-34", "Y35-39", "Y40-44", "Y45-49", "Y50-54", "Y55-59", "Y60-64", "Y65-69"];
function readAges() {
	const values = {};
	for (const d of readJsonStat(ages)) {
		if (d.citizen !== "TOTAL" || d.time !== ageYear || d.sex === "T" || !ageGroups.includes(d.age) || d.value === null) {
			continue;
		}
		const key = d.geo + "|" + d.age;
		if (values[key] === undefined) {
			values[key] = { low: false };
		}
		values[key][d.sex === "M" ? "men" : "women"] = d.value;
		if (d.flag && d.flag.includes("u")) {
			values[key].low = true;
		}
	}
	const result = {};
	for (const geo of Object.keys(ages.dimension.geo.category.index)) {
		const rows = [];
		for (const age of ageGroups) {
			const v = values[geo + "|" + age];
			if (v === undefined || v.men === undefined || v.women === undefined) {
				continue;
			}
			const from = Number(age.slice(1, 3));
			rows.push({ age: age.slice(1), from: from, mid: from + 2, men: v.men, women: v.women, gap: v.men - v.women, low: v.low });
		}
		if (rows.length > 0) {
			result[geo] = rows;
		}
	}
	return result;
}
export const ageRates = readAges();
