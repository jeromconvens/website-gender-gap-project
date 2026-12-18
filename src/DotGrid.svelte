<script>
	// 100 dots in a grid of 10 x 10, every dot is 1 person out of 100. The first "filled" dots get the colour.
	// "marker" (optional) draws a ring around the dots up to the guess of the user, so you can compare.
	let { filled, color, marker = -1, size = 18, label = "" } = $props();

	const dots = [...Array(100).keys()]; // 0, 1, 2, ... 99
</script>

<div class="grid">
	{#if label}
		<div class="label" style={"color:" + color}>{label}</div>
	{/if}
	<svg width={size * 10} height={size * 10} role="img" aria-label={label + ": " + Math.round(filled) + " out of 100"}>
		{#each dots as i}
			<!-- the transition-delay makes the dots fill one after the other -->
			<circle
				cx={(i % 10) * size + size / 2}
				cy={Math.floor(i / 10) * size + size / 2}
				r={size * 0.36}
				fill={i < Math.round(filled) ? color : "#e4e1da"}
				style={"transition-delay:" + (i % 10) * 12 + "ms"}
			/>
			{#if i === Math.round(marker) - 1}
				<circle
					cx={(i % 10) * size + size / 2}
					cy={Math.floor(i / 10) * size + size / 2}
					r={size * 0.5}
					fill="none"
					stroke="#222"
					stroke-width="2"
				/>
			{/if}
		{/each}
	</svg>
	<div class="number" style={"color:" + color}>{Math.round(filled)} <span>out of 100</span></div>
</div>

<style>
	.grid {
		display: inline-block;
		text-align: center;
		margin: 0 10px;
	}
	.label {
		font-weight: bold;
		font-size: 14px;
		margin-bottom: 4px;
	}
	circle {
		transition: fill 0.35s ease;
	}
	.number {
		font-size: 26px;
		font-weight: bold;
		margin-top: 4px;
	}
	.number span {
		font-size: 13px;
		font-weight: normal;
		color: #666;
	}
</style>
