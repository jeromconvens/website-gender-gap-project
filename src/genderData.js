// Turns the two Eurostat JSON-stat files into tidy rows, one per country / region and year.
//   lfsi_emp_a  -> countries, EU and euro area  (employment rate, ages 15-64, by sex)
//   tgs00007    -> NUTS 2 regions               (employment rate, ages 15-64, by sex)
// Place the three provided files next to this module.

import countryJson from './lfsi_emp_a__custom_24686654_jsonstat.json';
import regionJson from './tgs00007_page_jsonstat.json';
import nuts2Regions from './NUTS2024_level_2_codes_and_names.js';

// ---------- Generic JSON-stat reader ----------
// The values are stored in one flat list; the last dimension in `id` varies fastest.
function parseJsonStat(ds) {
	const { id, size, dimension, value, status = {} } = ds;
	const codes = id.map((dim) => {
		const index = dimension[dim].category.index;
		return Array.isArray(index)
			? index
			: Object.keys(index).sort((a, b) => index[a] - index[b]);
	});
	const total = size.reduce((a, b) => a * b, 1);
	const rows = [];

	for (let i = 0; i < total; i++) {
		const v = value[i];
		if (v == null) continue; // no observation
		const row = { value: v, flag: status[i] ?? '' };
		let rest = i;
		for (let d = id.length - 1; d >= 0; d--) {
			row[id[d]] = codes[d][rest % size[d]];
			rest = Math.floor(rest / size[d]);
		}
		rows.push(row);
	}
	return rows;
}

// ---------- One entry per geo + year, with men, women and the gap ----------
const oneDecimal = (n) => Math.round(n * 10) / 10;

function pivot(rows, { level, nameOf, countryOf }) {
	const entries = new Map();
	for (const r of rows) {
		const key = `${r.geo}|${r.time}`;
		if (!entries.has(key)) {
			entries.set(key, {
				level,
				code: r.geo,
				name: nameOf(r.geo),
				country: countryOf(r.geo),
				year: Number(r.time),
				men: null,
				women: null,
				total: null,
				flags: { men: '', women: '', total: '' }
			});
		}
		const e = entries.get(key);
		const field = { M: 'men', F: 'women', T: 'total' }[r.sex];
		e[field] = r.value;
		e.flags[field] = r.flag;
	}
	return [...entries.values()].map((e) => ({
		...e,
		gap: e.men != null && e.women != null ? oneDecimal(e.men - e.women) : null // percentage points
	}));
}

// ---------- Names ----------
export const EU_CODE = 'EU27_2020';
export const AGGREGATES = [EU_CODE, 'EA21'];

const SHORT_NAMES = { EU27_2020: 'European Union', EA21: 'Euro area' };
const geoLabels = countryJson.dimension.geo.category.label;

export const countryNames = new Map(
	Object.entries(geoLabels).map(([code, label]) => [code, SHORT_NAMES[code] ?? label])
);

// Eurostat flag explanations, e.g. b = "break in time series"
export const flagLabels = { ...regionJson.status.label, ...countryJson.status.label };

// ---------- Exports ----------
export const countries = pivot(parseJsonStat(countryJson), {
	level: 'countries',
	nameOf: (code) => countryNames.get(code),
	countryOf: (code) => code
});

export const regions = pivot(parseJsonStat(regionJson), {
	level: 'regions',
	nameOf: (code) => nuts2Regions[code] ?? code,
	countryOf: (code) => code.slice(0, 2) // NUTS code starts with the country code
});

// Every country code of the country file, used to list countries without data
export const countryCodes = Object.keys(geoLabels).filter((c) => !AGGREGATES.includes(c));

// Years that have at least one complete men/women pair
export const years = [
	...new Set([...countries, ...regions].filter((e) => e.gap != null).map((e) => e.year))
].sort((a, b) => a - b);
