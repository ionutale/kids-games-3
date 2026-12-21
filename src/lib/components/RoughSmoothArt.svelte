<script lang="ts">
	let { scene }: { scene: string } = $props();

	const GRIT_FILLS = ['#7a4f28', '#8f5f34', '#5f3f20', '#e6bd85', '#70461f', '#d9a96e'];
	const grit: [number, number][] = [
		[26, 40],
		[36, 36],
		[48, 39],
		[60, 34],
		[72, 38],
		[84, 34],
		[30, 50],
		[42, 46],
		[54, 50],
		[66, 45],
		[78, 48],
		[88, 44],
		[24, 60],
		[34, 57],
		[46, 60],
		[58, 56],
		[70, 59],
		[82, 56],
		[92, 52],
		[28, 70],
		[38, 67],
		[50, 71],
		[62, 66],
		[74, 69],
		[86, 64],
		[32, 80],
		[44, 77],
		[56, 81],
		[68, 76],
		[78, 80],
		[30, 90],
		[42, 87],
		[54, 91],
		[64, 86],
		[70, 91]
	];

	const SCALE_FILLS = ['#a87444', '#96633a', '#b07f4e'];
	const pineconeRows = [
		{ y: 95, xs: [48, 60, 72] },
		{ y: 84, xs: [42, 54, 66, 78] },
		{ y: 73, xs: [40, 53, 67, 80] },
		{ y: 62, xs: [44, 55, 66, 77] },
		{ y: 51, xs: [48, 60, 72] },
		{ y: 41, xs: [54, 66] },
		{ y: 33, xs: [60] }
	];
</script>

<svg class="batch-scene-art rough-smooth-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
	{#if scene === 'bark'}
		<rect width="120" height="120" rx="18" fill="#e8f0e0" />
		<ellipse cx="60" cy="104" rx="40" ry="7" fill="#c9d8be" />
		<path
			d="M86,46 L102,35 Q107,33 108,37 Q108,41 103,43 L86,54 Z"
			fill="#a8784c"
			stroke="#5d3b22"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<ellipse
			cx="105"
			cy="34"
			rx="8"
			ry="4.5"
			fill="#7fb86a"
			stroke="#3f6b34"
			stroke-width="2"
			transform="rotate(-24 105 34)"
		/>
		<path
			d="M34,20 Q46,14 60,19 Q74,14 86,20 L86,38 L80,44 L87,50 L86,74 L91,81 L85,87 L86,103 H34 V87 L29,81 L35,74 V50 L29,44 L35,38 Z"
			fill="#a8784c"
			stroke="#5d3b22"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M40,26 Q36,36 40,46 T38,68 T41,88 T38,99"
			fill="none"
			stroke="#cfa070"
			stroke-width="3"
			stroke-linecap="round"
			opacity="0.7"
		/>
		<path
			d="M50,25 Q54,34 50,44 T52,64 T49,84 T52,98"
			fill="none"
			stroke="#6b4527"
			stroke-width="2.8"
			stroke-linecap="round"
		/>
		<path
			d="M75,25 Q80,36 75,48 T77,70 T74,88 T76,99"
			fill="none"
			stroke="#6b4527"
			stroke-width="2.8"
			stroke-linecap="round"
		/>
		<path
			d="M42,29 Q39,38 42,48 T41,66 T43,84 T41,96"
			fill="none"
			stroke="#6b4527"
			stroke-width="2.6"
			stroke-linecap="round"
		/>
		<path
			d="M62,24 Q66,32 62,40 M81,30 Q84,40 80,48 M63,86 Q60,92 63,99 M55,30 Q57,36 55,40"
			fill="none"
			stroke="#6b4527"
			stroke-width="2.4"
			stroke-linecap="round"
		/>
		<ellipse
			cx="62"
			cy="60"
			rx="8.5"
			ry="10.5"
			fill="#6b4527"
			stroke="#4a2e18"
			stroke-width="2.4"
		/>
		<ellipse cx="62" cy="60" rx="4" ry="5.5" fill="#3f2816" />
		<path
			d="M46,72 Q44,80 46,86 M69,76 Q67,82 69,88 M55,74 Q54,78 55,82"
			fill="none"
			stroke="#cfa070"
			stroke-width="2.2"
			stroke-linecap="round"
			opacity="0.65"
		/>
		<path
			d="M27,103 Q24,94 28,90 Q31,96 33,103 Z"
			fill="#7fb86a"
			stroke="#3f6b34"
			stroke-width="2"
			stroke-linejoin="round"
		/>
		<path
			d="M88,103 Q86,92 91,88 Q94,95 95,103 Z"
			fill="#7fb86a"
			stroke="#3f6b34"
			stroke-width="2"
			stroke-linejoin="round"
		/>
	{:else if scene === 'sandpaper'}
		<rect width="120" height="120" rx="18" fill="#f5ecdc" />
		<ellipse cx="60" cy="102" rx="44" ry="7" fill="#e3d3b8" />
		<path
			d="M16,30 L94,24 L98,84 L80,96 L26,98 Z"
			fill="#c9955a"
			stroke="#6e4a26"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		{#each grit as [x, y], i}
			<circle cx={x} cy={y} r={1.2 + (i % 3) * 0.4} fill={GRIT_FILLS[i % GRIT_FILLS.length]} />
		{/each}
		<path
			d="M38,42 L43,43 M68,52 L72,53 M52,88 L57,87 M80,38 L83,40"
			fill="none"
			stroke="#5f3f20"
			stroke-width="1.6"
			stroke-linecap="round"
			opacity="0.8"
		/>
		<path
			d="M98,84 L80,96 L88,72 Z"
			fill="#f0dcb8"
			stroke="#7a562e"
			stroke-width="2.6"
			stroke-linejoin="round"
		/>
		<path
			d="M83,92 L91,76"
			fill="none"
			stroke="#d9c093"
			stroke-width="1.8"
			stroke-linecap="round"
		/>
		<circle cx="102" cy="98" r="1.8" fill="#b88650" />
		<circle cx="108" cy="94" r="1.3" fill="#8f5f34" />
		<circle cx="14" cy="98" r="1.5" fill="#b88650" />
	{:else if scene === 'pinecone'}
		<rect width="120" height="120" rx="18" fill="#edf2e6" />
		<ellipse cx="60" cy="104" rx="28" ry="6" fill="#cfdcc2" />
		<path
			d="M60,15 Q46,4 32,10 M60,15 Q48,14 36,22 M60,15 Q74,4 88,10 M60,15 Q72,14 84,22"
			fill="none"
			stroke="#5f9a52"
			stroke-width="2.6"
			stroke-linecap="round"
		/>
		<path
			d="M56,14 Q55,7 60,7 Q65,7 64,14 L64,34 H56 Z"
			fill="#8a5a34"
			stroke="#4f2f18"
			stroke-width="2.8"
			stroke-linejoin="round"
		/>
		<ellipse cx="60" cy="68" rx="27" ry="36" fill="#6b4324" stroke="#4f2f18" stroke-width="3" />
		{#each pineconeRows as row}
			{#each row.xs as x, i}
				<path
					d={`M${x},${row.y - 6} Q${x + 10},${row.y - 3} ${x + 10},${row.y + 7} Q${x + 6},${row.y + 15} ${x},${row.y + 17} Q${x - 6},${row.y + 15} ${x - 10},${row.y + 7} Q${x - 10},${row.y - 3} ${x},${row.y - 6} Z`}
					fill={SCALE_FILLS[i % SCALE_FILLS.length]}
					stroke="#4f2f18"
					stroke-width="2.4"
					stroke-linejoin="round"
				/>
				<path
					d={`M${x - 4},${row.y - 1} Q${x - 1},${row.y - 3} ${x + 3},${row.y - 2}`}
					fill="none"
					stroke="#d9a873"
					stroke-width="1.8"
					stroke-linecap="round"
					opacity="0.8"
				/>
			{/each}
		{/each}
	{:else if scene === 'glass'}
		<rect width="120" height="120" rx="18" fill="#e6f2f8" />
		<ellipse cx="60" cy="103" rx="32" ry="7" fill="#c2dbe8" />
		<path
			d="M34,32 L41,94 Q60,102 79,94 L86,32 Z"
			fill="#cfeaf6"
			stroke="#3f7f9f"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path d="M39,34 L45,91 Q60,97 75,91 L81,34 Z" fill="#eef9fd" opacity="0.75" />
		<path d="M44,42 L50,42 L46,84 L42,86 Z" fill="#ffffff" opacity="0.8" />
		<path d="M54,42 L57,42 L54,76 L51,78 Z" fill="#ffffff" opacity="0.55" />
		<path
			d="M83,42 L79,78"
			fill="none"
			stroke="#ffffff"
			stroke-width="2.2"
			stroke-linecap="round"
			opacity="0.55"
		/>
		<ellipse cx="60" cy="32" rx="26" ry="8" fill="#e8f5fb" stroke="#3f7f9f" stroke-width="3" />
		<path
			d="M43,29 Q52,25 66,26"
			fill="none"
			stroke="#ffffff"
			stroke-width="2.6"
			stroke-linecap="round"
		/>
		<path
			d="M41,92 Q60,101 79,92"
			fill="none"
			stroke="#2f6f8f"
			stroke-width="2.6"
			stroke-linecap="round"
		/>
		<path
			d="M46,89 Q60,95 74,89"
			fill="none"
			stroke="#ffffff"
			stroke-width="2"
			stroke-linecap="round"
			opacity="0.7"
		/>
		<path
			d="M95,14 L97.6,22.4 L106,25 L97.6,27.6 L95,36 L92.4,27.6 L84,25 L92.4,22.4 Z"
			fill="#ffffff"
			stroke="#9cc6da"
			stroke-width="1.3"
			stroke-linejoin="round"
		/>
		<path
			d="M21,44 L22.8,49.2 L28,51 L22.8,52.8 L21,58 L19.2,52.8 L14,51 L19.2,49.2 Z"
			fill="#ffffff"
			stroke="#9cc6da"
			stroke-width="1.1"
			stroke-linejoin="round"
		/>
	{:else if scene === 'marble'}
		<rect width="120" height="120" rx="18" fill="#f4eddf" />
		<ellipse cx="60" cy="102" rx="34" ry="7" fill="#ddcfb4" />
		<circle cx="60" cy="60" r="35" fill="#4fa9d8" />
		<path
			d="M31,74 Q40,92 62,94 Q80,92 90,74 Q86,88 66,91 Q44,90 31,74 Z"
			fill="#2f7fae"
			opacity="0.55"
		/>
		<path
			d="M34,72 Q44,48 58,58 Q72,68 86,50"
			fill="none"
			stroke="#ffd166"
			stroke-width="8"
			stroke-linecap="round"
		/>
		<path
			d="M40,84 Q50,66 64,76 Q74,82 86,72"
			fill="none"
			stroke="#ff9fb2"
			stroke-width="5.5"
			stroke-linecap="round"
		/>
		<path
			d="M44,54 Q50,40 64,40"
			fill="none"
			stroke="#ffffff"
			stroke-width="3"
			stroke-linecap="round"
			opacity="0.7"
		/>
		<path d="M35,58 Q37,38 56,31 Q44,40 41,60 Z" fill="#ffffff" opacity="0.85" />
		<circle cx="74" cy="40" r="3.2" fill="#ffffff" opacity="0.8" />
		<path
			d="M48,88 Q60,92 72,88"
			fill="none"
			stroke="#bfe6f8"
			stroke-width="3"
			stroke-linecap="round"
			opacity="0.55"
		/>
		<circle cx="60" cy="60" r="35" fill="none" stroke="#245f80" stroke-width="3" />
		<path
			d="M94,16 L96.4,23.6 L104,26 L96.4,28.4 L94,36 L91.6,28.4 L84,26 L91.6,23.6 Z"
			fill="#fff8e0"
			stroke="#c9a85a"
			stroke-width="1.3"
			stroke-linejoin="round"
		/>
	{:else}
		<rect width="120" height="120" rx="18" fill="#f3eaf2" />
		<ellipse cx="60" cy="110" rx="26" ry="5" fill="#dfd0de" />
		<path
			d="M53,82 L50,92 Q46,104 60,106 Q74,104 70,92 L67,82 Z"
			fill="#e8b84a"
			stroke="#7a5218"
			stroke-width="2.8"
			stroke-linejoin="round"
		/>
		<path d="M55,88 L53,97" fill="none" stroke="#ffecb0" stroke-width="2" stroke-linecap="round" />
		<circle cx="60" cy="52" r="34" fill="#e8b84a" stroke="#7a5218" stroke-width="3" />
		<circle cx="60" cy="52" r="27.5" fill="#cfe6f4" stroke="#a87a2a" stroke-width="2.4" />
		<circle cx="60" cy="52" r="26" fill="#b6dcf0" stroke="#7fa8c0" stroke-width="2.2" />
		<path d="M41,58 L63,30 L73,32 L45,68 Z" fill="#ffffff" opacity="0.55" />
		<path d="M49,72 L75,42 L79,46 L53,76 Z" fill="#ffffff" opacity="0.45" />
		<path
			d="M40,66 Q48,78 66,79 Q78,76 84,62 Q80,74 62,75 Q46,74 40,66 Z"
			fill="#7fb3d0"
			opacity="0.45"
		/>
		<path d="M50,36 L52,40 L56,42 L52,44 L50,48 L48,44 L44,42 L48,40 Z" fill="#ffffff" />
		<path
			d="M32,44 A31,31 0 0 1 56,21"
			fill="none"
			stroke="#ffe6a0"
			stroke-width="3"
			stroke-linecap="round"
			opacity="0.9"
		/>
		<circle cx="60" cy="21.5" r="2.4" fill="#fff0b8" stroke="#a87a2a" stroke-width="1.2" />
		<circle cx="88.5" cy="52" r="2.4" fill="#fff0b8" stroke="#a87a2a" stroke-width="1.2" />
		<circle cx="60" cy="82.5" r="2.4" fill="#fff0b8" stroke="#a87a2a" stroke-width="1.2" />
		<circle cx="31.5" cy="52" r="2.4" fill="#fff0b8" stroke="#a87a2a" stroke-width="1.2" />
		<path
			d="M99,14 L101.8,22.2 L110,25 L101.8,27.8 L99,36 L96.2,27.8 L88,25 L96.2,22.2 Z"
			fill="#ffffff"
			stroke="#d4a83a"
			stroke-width="1.4"
			stroke-linejoin="round"
		/>
		<path
			d="M17,24 L19,29.6 L24.6,31.6 L19,33.6 L17,39.2 L15,33.6 L9.4,31.6 L15,29.6 Z"
			fill="#ffffff"
			stroke="#d4a83a"
			stroke-width="1.2"
			stroke-linejoin="round"
		/>
	{/if}
</svg>

<style>
	.rough-smooth-art {
		width: 11rem;
		height: 11rem;
		display: block;
		margin: 0.35rem auto;
	}
</style>
