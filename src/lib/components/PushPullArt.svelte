<script lang="ts">
	let { scene }: { scene: string } = $props();
</script>

<svg class="push-pull-art batch-scene-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
	<rect width="120" height="120" rx="18" fill="#f0e6d4" />
	<rect x="10" y="101" width="100" height="5" rx="2.5" fill="#c9b79c" opacity="0.75" />

	{#if scene === 'push-door'}
		<path
			d="M12,30 H38 M32,24 L38,30 L32,36"
			fill="none"
			stroke="#e07070"
			stroke-width="3.5"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<rect
			x="66"
			y="14"
			width="42"
			height="87"
			rx="3"
			fill="#e6d6bd"
			stroke="#b9a58a"
			stroke-width="2.5"
		/>
		<rect x="72" y="22" width="30" height="79" fill="#4e4262" />
		<path
			d="M78,24 L100,30 L100,93 L78,99 Z"
			fill="#d9ab7c"
			stroke="#8f643e"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path d="M82,34 L96,38 V54 L82,52 Z" fill="#c69564" />
		<path d="M82,64 L96,66 V84 L82,89 Z" fill="#c69564" />
		<circle cx="93" cy="63" r="2.6" fill="#e8c14a" />
		<circle cx="34" cy="42" r="11" fill="#f4cf9e" />
		<path d="M23,42 Q24,28 36,28 Q47,29 45,41 Q38,36 30,40 Z" fill="#6b4226" />
		<rect x="24" y="54" width="20" height="26" rx="7" fill="#e07070" />
		<path d="M30,80 V98 M40,80 V98" stroke="#4a6fa5" stroke-width="6" stroke-linecap="round" />
		<path
			d="M43,60 L66,58 M43,68 L67,68"
			stroke="#f4cf9e"
			stroke-width="5"
			stroke-linecap="round"
		/>
		<circle cx="67" cy="58" r="4" fill="#f4cf9e" />
		<circle cx="68" cy="68" r="4" fill="#f4cf9e" />
	{:else if scene === 'pull-door'}
		<path
			d="M108,30 H82 M88,24 L82,30 L88,36"
			fill="none"
			stroke="#e07070"
			stroke-width="3.5"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<rect
			x="12"
			y="14"
			width="42"
			height="87"
			rx="3"
			fill="#e6d6bd"
			stroke="#b9a58a"
			stroke-width="2.5"
		/>
		<rect x="18" y="22" width="30" height="79" fill="#4e4262" />
		<path
			d="M38,24 L22,16 V105 L38,97 Z"
			fill="#d9ab7c"
			stroke="#8f643e"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<circle cx="27" cy="60" r="2.6" fill="#e8c14a" />
		<circle cx="86" cy="42" r="11" fill="#f4cf9e" />
		<path d="M75,42 Q76,28 88,28 Q99,29 97,41 Q90,36 82,40 Z" fill="#6b4226" />
		<rect x="76" y="54" width="20" height="26" rx="7" fill="#5a8fd0" />
		<path d="M82,80 V98 M92,80 V98" stroke="#4a5a7a" stroke-width="6" stroke-linecap="round" />
		<path d="M76,62 L44,60" stroke="#f4cf9e" stroke-width="5" stroke-linecap="round" />
		<circle cx="43" cy="60" r="4" fill="#f4cf9e" />
		<path d="M76,68 L64,66" stroke="#f4cf9e" stroke-width="5" stroke-linecap="round" />
	{:else if scene === 'push-swing'}
		<path
			d="M12,30 H38 M32,24 L38,30 L32,36"
			fill="none"
			stroke="#e07070"
			stroke-width="3.5"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<rect x="40" y="12" width="40" height="5" rx="2.5" fill="#b98a5e" />
		<path
			d="M50,17 L32,101 M70,17 L88,101"
			stroke="#b98a5e"
			stroke-width="4"
			stroke-linecap="round"
		/>
		<path d="M50,17 L48,70 M70,17 L72,70" stroke="#8f7a5e" stroke-width="2.5" />
		<rect x="42" y="68" width="34" height="6" rx="2" fill="#c47a28" />
		<path
			d="M82,54 Q91,66 82,80 M88,60 Q94,68 88,76"
			fill="none"
			stroke="#e07070"
			stroke-width="2.5"
			stroke-linecap="round"
		/>
		<circle cx="25" cy="44" r="10" fill="#f4cf9e" />
		<path d="M15,44 Q16,31 27,31 Q37,32 35,43 Q29,38 21,42 Z" fill="#6b4226" />
		<rect x="16" y="55" width="18" height="24" rx="6" fill="#7a9f5a" />
		<path d="M22,79 V97 M30,79 V97" stroke="#4a6fa5" stroke-width="5.5" stroke-linecap="round" />
		<path
			d="M33,60 L42,66 M33,68 L41,72"
			stroke="#f4cf9e"
			stroke-width="5"
			stroke-linecap="round"
		/>
		<circle cx="43" cy="67" r="3.6" fill="#f4cf9e" />
	{:else if scene === 'push-cart'}
		<path
			d="M12,30 H38 M32,24 L38,30 L32,36"
			fill="none"
			stroke="#e07070"
			stroke-width="3.5"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<circle cx="28" cy="42" r="11" fill="#f4cf9e" />
		<path d="M17,42 Q18,28 30,28 Q41,29 39,41 Q32,36 24,40 Z" fill="#6b4226" />
		<rect x="18" y="54" width="20" height="26" rx="7" fill="#e07070" />
		<path d="M24,80 V98 M34,80 V98" stroke="#4a5a7a" stroke-width="6" stroke-linecap="round" />
		<path d="M44,56 L58,46" stroke="#6b6f7a" stroke-width="3.5" stroke-linecap="round" />
		<path d="M44,62 L56,52" stroke="#f4cf9e" stroke-width="5" stroke-linecap="round" />
		<circle cx="45" cy="56" r="3.6" fill="#f4cf9e" />
		<path
			d="M56,44 H100 L92,74 H66 Z"
			fill="#7ec8e8"
			stroke="#4a8fc0"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M68,50 L64,68 M78,50 V68 M88,50 L86,68"
			stroke="#fff8e8"
			stroke-width="2"
			opacity="0.75"
		/>
		<circle cx="70" cy="84" r="6" fill="#4a4a55" />
		<circle cx="90" cy="84" r="6" fill="#4a4a55" />
		<circle cx="70" cy="84" r="2" fill="#c9c9d2" />
		<circle cx="90" cy="84" r="2" fill="#c9c9d2" />
	{:else if scene === 'pull-wagon'}
		<path
			d="M46,30 H20 M26,24 L20,30 L26,36"
			fill="none"
			stroke="#e07070"
			stroke-width="3.5"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<circle cx="26" cy="46" r="11" fill="#f4cf9e" />
		<path d="M15,46 Q16,32 28,32 Q39,33 37,45 Q30,40 22,44 Z" fill="#6b4226" />
		<rect x="17" y="58" width="18" height="24" rx="6" fill="#e8a04a" />
		<path
			d="M19,82 L14,98 M28,82 L32,98"
			stroke="#4a6fa5"
			stroke-width="5.5"
			stroke-linecap="round"
		/>
		<path d="M34,64 L46,62" stroke="#f4cf9e" stroke-width="5" stroke-linecap="round" />
		<circle cx="47" cy="62" r="3.6" fill="#f4cf9e" />
		<path
			d="M47,62 Q58,72 70,68"
			fill="none"
			stroke="#a07850"
			stroke-width="3"
			stroke-linecap="round"
		/>
		<rect
			x="68"
			y="62"
			width="34"
			height="20"
			rx="4"
			fill="#e07070"
			stroke="#c04040"
			stroke-width="3"
		/>
		<path d="M70,68 H100" stroke="#c04040" stroke-width="2" />
		<circle cx="76" cy="86" r="6" fill="#4a4a55" />
		<circle cx="94" cy="86" r="6" fill="#4a4a55" />
		<circle cx="76" cy="86" r="2" fill="#c9c9d2" />
		<circle cx="94" cy="86" r="2" fill="#c9c9d2" />
	{:else}
		<path
			d="M108,30 H82 M88,24 L82,30 L88,36"
			fill="none"
			stroke="#e07070"
			stroke-width="3.5"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<path
			d="M12,66 Q42,74 72,58"
			fill="none"
			stroke="#c9a26a"
			stroke-width="5"
			stroke-linecap="round"
		/>
		<path
			d="M16,62 L18,70 M26,64 L28,72 M36,65 L38,73 M46,65 L48,73 M56,63 L58,71 M66,60 L68,68"
			stroke="#9c7a46"
			stroke-width="1.6"
			stroke-linecap="round"
		/>
		<circle cx="14" cy="64" r="7" fill="none" stroke="#c9a26a" stroke-width="4" />
		<circle cx="90" cy="44" r="11" fill="#f4cf9e" />
		<path d="M79,44 Q80,30 92,30 Q103,31 101,43 Q94,38 86,42 Z" fill="#6b4226" />
		<path d="M80,82 L84,56 H98 L96,82 Z" fill="#7a9f5a" />
		<path
			d="M83,82 L77,99 M95,82 L101,99"
			stroke="#4a6fa5"
			stroke-width="6"
			stroke-linecap="round"
		/>
		<path
			d="M84,62 L73,59 M84,70 L72,66"
			stroke="#f4cf9e"
			stroke-width="5"
			stroke-linecap="round"
		/>
		<circle cx="72" cy="59" r="3.8" fill="#f4cf9e" />
		<circle cx="71" cy="66" r="3.8" fill="#f4cf9e" />
	{/if}
</svg>

<style>
	.push-pull-art {
		width: 11rem;
		height: 11rem;
		display: block;
		margin: 0.35rem auto;
	}
</style>
