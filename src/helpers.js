// Small helpers that several parts of the page use.

// The colours of men and women on the whole page (the same as in my assignment 3).
export const menColor = "#b35806";
export const womenColor = "#542788";

// The 4 options of the map dropdown. Every option has the column in data.js / data_nuts2.js (the group map data),
// the legend text, and the steps and colours of a threshold scale (like the choropleth in class, section 10):
// n steps = n + 1 colours. Women in purple, men in orange (the colours of the page), the gap from purple
// (women higher) to dark orange (men much higher). Women and men use the same steps, so you can compare them.
export const indicators = {
	"Gap: men minus women": {
		column: "gap",
		short: "gap",
		legend: "employment rate of men minus women, in percentage points",
		steps: [0, 5, 10, 15, 20],
		colors: ["#8073ac", "#fde8cf", "#f9c48a", "#ea9446", "#c0650f", "#7f3b08"],
		unit: " pts",
	},
	"Employment rate of women": {
		column: "women",
		short: "employment rate of women",
		legend: "% of women aged 15-64 with a job",
		steps: [50, 55, 60, 65, 70, 75, 80],
		colors: ["#f4f0f8", "#e2d9ee", "#c9b8df", "#a993cb", "#8a6db5", "#6c4a9b", "#542788", "#3a1666"],
		unit: "%",
	},
	"Employment rate of men": {
		column: "men",
		short: "employment rate of men",
		legend: "% of men aged 15-64 with a job",
		steps: [50, 55, 60, 65, 70, 75, 80],
		colors: ["#fcf1e5", "#f8dfc2", "#f1c08c", "#e59c55", "#d17b2b", "#b35806", "#8c4204", "#602c02"],
		unit: "%",
	},
	// NEW: the unemployment rate (une_rt_a and tgs00010, not in the group map data), in blue so it does not look
	// like the employment colours.
	"Unemployment rate": {
		column: "unemp",
		short: "unemployment rate",
		legend: "% of the labour force aged 15-74 without a job and looking for one",
		steps: [3, 5, 7, 10, 15],
		colors: ["#dbe9f6", "#bad6eb", "#89bedc", "#539ecd", "#2b7bba", "#0b559f"],
		unit: "%",
	},
};

// The scale of the quiz map: the employment rate of everybody (men and women together).
export const employmentScale = {
	steps: [60, 65, 70, 75, 80],
	colors: ["#e8f1ee", "#c3ddd5", "#8fc2b5", "#57a08f", "#2b7a6a", "#10564a"],
};

// The colour of the areas without data (for example the United Kingdom): a clear grey, so it does not look like
// the lightest colour of a scale.
export const noDataColor = "#c7c7c7";

// The colour of a number on the threshold scale: the first step that is bigger than the number.
export function thresholdColor(value, indicator) {
	if (value === undefined) {
		return noDataColor;
	}
	for (let i = 0; i < indicator.steps.length; i++) {
		if (value < indicator.steps[i]) {
			return indicator.colors[i];
		}
	}
	return indicator.colors[indicator.colors.length - 1];
}

// A Svelte action (https://svelte.dev/docs/svelte/use): when the element scrolls into view, it gets the class
// "visible", so the CSS can fade it in. IntersectionObserver tells when an element is on the screen (MDN).
export function reveal(node) {
	const observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (entry.isIntersecting) {
					node.classList.add("visible");
					observer.unobserve(node);
				}
			}
		},
		{ threshold: 0.2 },
	);
	observer.observe(node);
	return {
		destroy() {
			observer.disconnect();
		},
	};
}
