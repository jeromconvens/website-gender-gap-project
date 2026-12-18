<script>
	// A big number that counts up from 0 when it scrolls into view (Tween from svelte/motion).
	import { Tween } from "svelte/motion";
	import { cubicOut } from "svelte/easing";

	let { value, decimals = 1, suffix = "", label, color = "#222" } = $props();

	const shown = new Tween(0, { duration: 1800, easing: cubicOut });

	// The same IntersectionObserver idea as reveal() in helpers.js: start counting when it is on the screen.
	function countWhenVisible(node) {
		const observer = new IntersectionObserver((entries) => {
			if (entries[0].isIntersecting) {
				shown.target = value;
				observer.disconnect();
			}
		});
		observer.observe(node);
		return {
			destroy() {
				observer.disconnect();
			},
		};
	}
</script>

<div class="big" use:countWhenVisible>
	<div class="number" style={"color:" + color}>
		{shown.current.toLocaleString("en-GB", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}{suffix}
	</div>
	<div class="label">{label}</div>
</div>

<style>
	.big {
		flex: 1 1 200px;
		border-top: 3px solid #222;
		padding-top: 10px;
	}
	.number {
		font-size: 56px;
		font-weight: 800;
		letter-spacing: -0.03em;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}
	.label {
		font-size: 15px;
		color: #555;
		margin-top: 8px;
		line-height: 1.4;
	}
</style>
