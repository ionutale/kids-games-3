<script lang="ts">
	let { scene }: { scene: string } = $props();
</script>

<svg
	class="batch-scene-art day-night-animal-art"
	viewBox="0 0 120 120"
	role="img"
	aria-hidden="true"
>
	{#if scene === 'rooster'}
		<!-- daylight sky -->
		<rect width="120" height="120" rx="18" fill="#8fd4ff" />

		<!-- sun -->
		<g stroke="#f5c84c" stroke-width="2.8" stroke-linecap="round">
			<line x1="36" y1="20" x2="40" y2="20" />
			<line x1="8" y1="20" x2="4" y2="20" />
			<line x1="22" y1="6" x2="22" y2="2" />
			<line x1="22" y1="34" x2="22" y2="38" />
			<line x1="31.9" y1="29.9" x2="34.7" y2="32.7" />
			<line x1="31.9" y1="10.1" x2="34.7" y2="7.3" />
			<line x1="12.1" y1="10.1" x2="9.3" y2="7.3" />
			<line x1="12.1" y1="29.9" x2="9.3" y2="32.7" />
		</g>
		<circle cx="22" cy="20" r="10" fill="#ffd95a" stroke="#f0a820" stroke-width="2.5" />

		<!-- cloud -->
		<g fill="#ffffff" opacity="0.95">
			<ellipse cx="92" cy="20" rx="10" ry="5.5" />
			<ellipse cx="102" cy="18" rx="9" ry="6" />
			<ellipse cx="83" cy="22" rx="7" ry="4" />
		</g>

		<!-- grassy ground -->
		<path d="M0,94 Q30,84 62,92 Q92,99 120,88 V120 H0 Z" fill="#7cc96b" />
		<path d="M0,104 Q40,98 80,104 T120,102 V120 H0 Z" fill="#5fb35c" />
		<path
			d="M14,102 Q13,94 10,90 M14,102 Q16,94 18,91 M106,96 Q105,88 102,84 M106,96 Q108,88 110,85"
			fill="none"
			stroke="#4a9a4a"
			stroke-width="2.4"
			stroke-linecap="round"
		/>

		<!-- colourful tail feathers -->
		<path
			d="M34,72 Q2,56 4,44 Q22,46 38,66 Z"
			fill="#2f6fb5"
			stroke="#1c4270"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M34,70 Q6,62 8,32 Q26,38 38,62 Z"
			fill="#2fa7a0"
			stroke="#1c5f5e"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M36,68 Q14,44 24,20 Q42,36 40,64 Z"
			fill="#e2483c"
			stroke="#7a1f1a"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M36,66 Q24,46 34,26 Q44,42 40,64 Z"
			fill="#ffc93c"
			stroke="#a06a10"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M15,43 Q18,52 25,59 M20,37 Q26,47 31,56"
			fill="none"
			stroke="#ffffff"
			stroke-width="1.8"
			stroke-linecap="round"
			opacity="0.4"
		/>

		<!-- legs -->
		<g
			fill="none"
			stroke="#e8962a"
			stroke-width="3.5"
			stroke-linecap="round"
			stroke-linejoin="round"
		>
			<path d="M49,84 V101 M58,84 V101" />
			<path d="M49,101 L43,104 M49,101 L55,104 M58,101 L52,104 M58,101 L64,104" />
		</g>

		<!-- neck -->
		<path
			d="M66,62 Q70,48 76,40 L90,46 Q86,60 78,74 Z"
			fill="#f4a23c"
			stroke="#6b3a1a"
			stroke-width="3"
			stroke-linejoin="round"
		/>

		<!-- body -->
		<ellipse cx="54" cy="72" rx="24" ry="18" fill="#f4a23c" stroke="#6b3a1a" stroke-width="3" />
		<ellipse cx="64" cy="77" rx="13" ry="12" fill="#ffd27a" />
		<path
			d="M38,68 Q50,58 64,70 Q54,82 38,68 Z"
			fill="#d9772e"
			stroke="#6b3a1a"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M46,68 Q52,68 58,72 M48,73 Q54,73 58,75"
			fill="none"
			stroke="#6b3a1a"
			stroke-width="1.8"
			stroke-linecap="round"
		/>

		<!-- comb -->
		<path
			d="M72,33 Q69,23 76,25 Q78,16 84,22 Q89,17 90,25 Q96,27 90,35 Z"
			fill="#e2483c"
			stroke="#7a1f1a"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<!-- head -->
		<circle cx="82" cy="40" r="11" fill="#f4a23c" stroke="#6b3a1a" stroke-width="3" />
		<!-- eye -->
		<circle cx="83" cy="38" r="3.4" fill="#ffffff" stroke="#4a2c2a" stroke-width="1.6" />
		<circle cx="84.2" cy="38" r="1.7" fill="#2a1610" />
		<circle cx="84.7" cy="37.4" r="0.6" fill="#ffffff" />
		<!-- wattle -->
		<path
			d="M90,47 Q95,52 91,58 Q86,53 90,47 Z"
			fill="#e2483c"
			stroke="#7a1f1a"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<!-- open crowing beak -->
		<path
			d="M93,42 L99,43 L92,46 Z"
			fill="#e2483c"
			stroke="#7a1f1a"
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
		<path
			d="M92,36 L105,31 L94,41 Z"
			fill="#ffcc33"
			stroke="#8a5a10"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<path
			d="M93,43 L103,47 L91,46 Z"
			fill="#ffcc33"
			stroke="#8a5a10"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<!-- crowing rays -->
		<g fill="none" stroke="#fff3b0" stroke-width="2.6" stroke-linecap="round">
			<path d="M108,28 L113,24" />
			<path d="M110,36 L116,36" />
			<path d="M108,44 L113,48" />
		</g>
	{:else if scene === 'butterfly'}
		<!-- sunny sky -->
		<rect width="120" height="120" rx="18" fill="#9adcff" />

		<!-- sun -->
		<g stroke="#f5c84c" stroke-width="2.8" stroke-linecap="round">
			<line x1="113" y1="20" x2="117" y2="20" />
			<line x1="87" y1="20" x2="83" y2="20" />
			<line x1="100" y1="7" x2="100" y2="3" />
			<line x1="109.4" y1="11.6" x2="112.3" y2="8.7" />
			<line x1="90.6" y1="11.6" x2="87.7" y2="8.7" />
			<line x1="109.4" y1="28.4" x2="112.3" y2="31.3" />
			<line x1="90.6" y1="28.4" x2="87.7" y2="31.3" />
		</g>
		<circle cx="100" cy="20" r="9" fill="#ffd95a" stroke="#f0a820" stroke-width="2.5" />

		<!-- cloud -->
		<g fill="#ffffff" opacity="0.95">
			<ellipse cx="20" cy="18" rx="10" ry="5.5" />
			<ellipse cx="30" cy="16" rx="8" ry="5.5" />
			<ellipse cx="11" cy="20" rx="6" ry="4" />
		</g>

		<!-- meadow -->
		<path d="M0,98 Q30,90 60,96 Q90,102 120,92 V120 H0 Z" fill="#7cc96b" />
		<path d="M0,108 Q40,102 80,108 T120,106 V120 H0 Z" fill="#5fb35c" />
		<path
			d="M36,108 Q35,100 32,96 M36,108 Q38,100 40,97 M66,110 Q65,103 63,100 M66,110 Q68,103 70,101"
			fill="none"
			stroke="#4a9a4a"
			stroke-width="2.4"
			stroke-linecap="round"
		/>

		<!-- flowers -->
		<path
			d="M18,110 Q16,100 18,90 M18,102 Q10,98 8,92 Q16,94 18,102 Z"
			fill="#3f8a45"
			stroke="#3f8a45"
			stroke-width="2.5"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<g fill="#ff7aa8" stroke="#b83a68" stroke-width="2">
			<circle cx="18" cy="79" r="5" />
			<circle cx="23.3" cy="83.2" r="5" />
			<circle cx="21.5" cy="90" r="5" />
			<circle cx="14.5" cy="90" r="5" />
			<circle cx="12.7" cy="83.2" r="5" />
		</g>
		<circle cx="18" cy="86" r="4" fill="#ffd95a" stroke="#b98a1a" stroke-width="2" />

		<path
			d="M102,112 Q104,102 102,94 M102,104 Q110,100 112,94 Q104,96 102,104 Z"
			fill="#3f8a45"
			stroke="#3f8a45"
			stroke-width="2.5"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<g fill="#b58cf0" stroke="#5f3a9a" stroke-width="2">
			<circle cx="102" cy="84" r="4.6" />
			<circle cx="107" cy="87.3" r="4.6" />
			<circle cx="105.1" cy="93.1" r="4.6" />
			<circle cx="98.9" cy="93.1" r="4.6" />
			<circle cx="97" cy="87.3" r="4.6" />
		</g>
		<circle cx="102" cy="90" r="3.6" fill="#ffd95a" stroke="#b98a1a" stroke-width="2" />

		<!-- butterfly wings -->
		<path
			d="M56,46 Q38,20 16,28 Q8,46 24,58 Q40,64 56,55 Z"
			fill="#ff8a3d"
			stroke="#7a3a14"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M64,46 Q82,20 104,28 Q112,46 96,58 Q80,64 64,55 Z"
			fill="#ff8a3d"
			stroke="#7a3a14"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M56,58 Q38,64 26,80 Q26,98 44,95 Q58,90 58,70 Z"
			fill="#ffd044"
			stroke="#8a5a10"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M64,58 Q82,64 94,80 Q94,98 76,95 Q62,90 62,70 Z"
			fill="#ffd044"
			stroke="#8a5a10"
			stroke-width="3"
			stroke-linejoin="round"
		/>

		<!-- wing patterns -->
		<circle cx="30" cy="40" r="8" fill="#ffe17a" stroke="#7a3a14" stroke-width="2.2" />
		<circle cx="90" cy="40" r="8" fill="#ffe17a" stroke="#7a3a14" stroke-width="2.2" />
		<circle cx="27" cy="37" r="2" fill="#ffffff" opacity="0.85" />
		<circle cx="87" cy="37" r="2" fill="#ffffff" opacity="0.85" />
		<circle cx="44" cy="49" r="4" fill="#fff5d0" />
		<circle cx="76" cy="49" r="4" fill="#fff5d0" />
		<circle cx="42" cy="80" r="6" fill="#ff8a3d" stroke="#8a5a10" stroke-width="2.2" />
		<circle cx="78" cy="80" r="6" fill="#ff8a3d" stroke="#8a5a10" stroke-width="2.2" />
		<circle cx="21" cy="46" r="2.2" fill="#ffffff" opacity="0.9" />
		<circle cx="24" cy="54" r="2" fill="#ffffff" opacity="0.9" />
		<circle cx="99" cy="46" r="2.2" fill="#ffffff" opacity="0.9" />
		<circle cx="96" cy="54" r="2" fill="#ffffff" opacity="0.9" />
		<circle cx="34" cy="90" r="1.8" fill="#ffffff" opacity="0.9" />
		<circle cx="86" cy="90" r="1.8" fill="#ffffff" opacity="0.9" />

		<!-- body -->
		<ellipse cx="60" cy="60" rx="5.5" ry="19" fill="#6b4480" stroke="#2f1f3a" stroke-width="2.8" />
		<path
			d="M55.5,54 Q60,57 64.5,54 M55.5,62 Q60,65 64.5,62 M56,70 Q60,73 64,70"
			fill="none"
			stroke="#2f1f3a"
			stroke-width="1.8"
			stroke-linecap="round"
		/>
		<circle cx="60" cy="38" r="6" fill="#6b4480" stroke="#2f1f3a" stroke-width="2.8" />
		<circle cx="57.6" cy="38" r="1.5" fill="#ffffff" />
		<circle cx="62.4" cy="38" r="1.5" fill="#ffffff" />

		<!-- antennae -->
		<path
			d="M57,33 Q51,22 46,19 M63,33 Q69,22 74,19"
			fill="none"
			stroke="#2f1f3a"
			stroke-width="2.3"
			stroke-linecap="round"
		/>
		<circle cx="46" cy="19" r="2.3" fill="#2f1f3a" />
		<circle cx="74" cy="19" r="2.3" fill="#2f1f3a" />

		<!-- sparkles -->
		<path
			transform="translate(112 66) scale(0.45)"
			d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			fill="#ffd95a"
			stroke="#e0a820"
			stroke-width="1.8"
			stroke-linejoin="round"
		/>
		<path
			transform="translate(8 64) scale(0.42)"
			d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			fill="#ffffff"
			stroke="#7fb4d8"
			stroke-width="1.8"
			stroke-linejoin="round"
		/>
		<circle cx="44" cy="14" r="2" fill="#ffd95a" />
		<circle cx="60" cy="12" r="1.6" fill="#ffffff" />
	{:else if scene === 'squirrel'}
		<!-- daylight sky -->
		<rect width="120" height="120" rx="18" fill="#a3dcff" />

		<!-- sun -->
		<g stroke="#f5c84c" stroke-width="2.8" stroke-linecap="round">
			<line x1="114" y1="19" x2="118" y2="19" />
			<line x1="88" y1="19" x2="84" y2="19" />
			<line x1="101" y1="6" x2="101" y2="2" />
			<line x1="110.4" y1="10.6" x2="113.3" y2="7.7" />
			<line x1="91.6" y1="10.6" x2="88.7" y2="7.7" />
			<line x1="110.4" y1="27.4" x2="113.3" y2="30.3" />
			<line x1="91.6" y1="27.4" x2="88.7" y2="30.3" />
		</g>
		<circle cx="101" cy="19" r="9" fill="#ffd95a" stroke="#f0a820" stroke-width="2.5" />

		<!-- cloud -->
		<g fill="#ffffff" opacity="0.95">
			<ellipse cx="24" cy="19" rx="10" ry="5.5" />
			<ellipse cx="34" cy="17" rx="8" ry="5.5" />
			<ellipse cx="15" cy="21" rx="6" ry="4" />
		</g>

		<!-- meadow -->
		<path d="M0,96 Q30,86 64,93 Q94,99 120,90 V120 H0 Z" fill="#7cc96b" />
		<path d="M0,107 Q40,101 80,107 T120,105 V120 H0 Z" fill="#5fb35c" />

		<!-- mushroom -->
		<path
			d="M13.5,106 V95 Q13.5,92 16,92 Q18.5,92 18.5,95 V106 Z"
			fill="#fff2dc"
			stroke="#8a6a4a"
			stroke-width="2"
			stroke-linejoin="round"
		/>
		<path
			d="M4,96 Q16,78 28,96 Z"
			fill="#e2483c"
			stroke="#7a1f1a"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<circle cx="12" cy="90" r="1.8" fill="#ffffff" />
		<circle cx="20" cy="91" r="1.5" fill="#ffffff" />
		<circle cx="16" cy="86" r="1.4" fill="#ffffff" />

		<!-- ground shadow -->
		<ellipse cx="60" cy="103" rx="28" ry="5" fill="#4a9a4a" opacity="0.35" />

		<!-- bushy tail -->
		<path
			d="M72,90 Q100,88 104,62 Q106,34 88,24 Q74,18 72,32 Q70,44 84,46 Q96,48 92,62 Q88,74 70,80 Z"
			fill="#d97b3f"
			stroke="#5a3018"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M86,34 Q98,38 98,56 Q96,72 82,82"
			fill="none"
			stroke="#f4ad66"
			stroke-width="3.5"
			stroke-linecap="round"
		/>

		<!-- body -->
		<ellipse cx="56" cy="78" rx="20" ry="17" fill="#c96f3a" stroke="#5a3018" stroke-width="3" />
		<ellipse cx="51" cy="82" rx="12" ry="11" fill="#ffe0b0" />
		<!-- hind foot -->
		<ellipse cx="52" cy="96" rx="11" ry="4.5" fill="#b5622f" stroke="#5a3018" stroke-width="2.5" />

		<!-- ears -->
		<path
			d="M40,40 L35,23 L49,35 Z"
			fill="#c96f3a"
			stroke="#5a3018"
			stroke-width="2.6"
			stroke-linejoin="round"
		/>
		<path d="M40,36 L38,28 L45,34 Z" fill="#f0a0a0" />
		<path
			d="M58,39 L68,23 L67,41 Z"
			fill="#c96f3a"
			stroke="#5a3018"
			stroke-width="2.6"
			stroke-linejoin="round"
		/>
		<path d="M61,37 L66,29 L65,38 Z" fill="#f0a0a0" />

		<!-- head -->
		<circle cx="50" cy="51" r="16" fill="#c96f3a" stroke="#5a3018" stroke-width="3" />
		<ellipse cx="45" cy="58" rx="8.5" ry="6.5" fill="#ffe0b0" />
		<circle cx="40" cy="55" r="3" fill="#f08a7a" opacity="0.45" />
		<circle cx="61" cy="54" r="2.8" fill="#f08a7a" opacity="0.45" />
		<circle cx="45" cy="49" r="3.2" fill="#2a1810" />
		<circle cx="57" cy="48" r="3.2" fill="#2a1810" />
		<circle cx="44.2" cy="48.2" r="1.1" fill="#ffffff" />
		<circle cx="56.2" cy="47.2" r="1.1" fill="#ffffff" />
		<ellipse cx="49" cy="56" rx="2.8" ry="2.1" fill="#4a2414" />
		<path
			d="M49,58 Q46,62 42,59 M49,58 Q52,62 56,59"
			fill="none"
			stroke="#4a2414"
			stroke-width="1.9"
			stroke-linecap="round"
		/>

		<!-- arm -->
		<path
			d="M60,69 Q52,66 46,70 L47,75 Q53,73 60,76 Z"
			fill="#c96f3a"
			stroke="#5a3018"
			stroke-width="2.4"
			stroke-linejoin="round"
		/>

		<!-- acorn -->
		<ellipse cx="36" cy="80" rx="8" ry="9.5" fill="#dba24e" stroke="#7a4a1a" stroke-width="2.5" />
		<ellipse cx="33.5" cy="82" rx="1.8" ry="3.2" fill="#f2c680" />
		<path
			d="M27,76 Q36,64 45,76 Q36,80.5 27,76 Z"
			fill="#8b5a2b"
			stroke="#5a3418"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M36,68 Q35,64 38,62"
			fill="none"
			stroke="#5a3418"
			stroke-width="2.5"
			stroke-linecap="round"
		/>
		<path
			d="M31,73 Q36,75.5 41,73"
			fill="none"
			stroke="#5a3418"
			stroke-width="1.6"
			stroke-linecap="round"
		/>

		<!-- paws holding the acorn -->
		<circle cx="45.5" cy="73.5" r="3.8" fill="#e0965c" stroke="#5a3018" stroke-width="2.2" />
		<circle cx="44.5" cy="82" r="3.6" fill="#e0965c" stroke="#5a3018" stroke-width="2.2" />

		<!-- drifting leaf -->
		<path
			d="M80,76 Q86,70 94,74 Q88,80 80,76 Z"
			fill="#7cc96b"
			stroke="#4a9a4a"
			stroke-width="1.8"
			stroke-linejoin="round"
		/>
		<path
			d="M82,76 Q87,75 92,74"
			fill="none"
			stroke="#4a9a4a"
			stroke-width="1.4"
			stroke-linecap="round"
		/>
		<circle cx="76" cy="60" r="1.8" fill="#ffffff" opacity="0.8" />
	{:else if scene === 'owl'}
		<!-- night sky -->
		<rect width="120" height="120" rx="18" fill="#1f2b58" />

		<!-- moon -->
		<circle cx="97" cy="24" r="12" fill="#ffe9a0" stroke="#e8b84a" stroke-width="2.2" />
		<circle cx="93" cy="20" r="2.8" fill="#f2d27a" />
		<circle cx="101" cy="27" r="2" fill="#f2d27a" />
		<circle cx="100" cy="18" r="1.4" fill="#f2d27a" />

		<!-- stars -->
		<g fill="#fff3b8">
			<path
				transform="translate(16 18) scale(0.42)"
				d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			/>
			<path
				transform="translate(78 13) scale(0.32)"
				d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			/>
			<circle cx="34" cy="22" r="1.4" />
			<circle cx="62" cy="16" r="1.3" />
			<circle cx="48" cy="12" r="1.1" />
			<circle cx="12" cy="40" r="1.4" />
			<circle cx="26" cy="54" r="1.2" />
			<circle cx="110" cy="54" r="1.5" />
			<circle cx="104" cy="68" r="1.2" />
			<circle cx="16" cy="74" r="1.3" />
			<circle cx="108" cy="82" r="1.2" />
		</g>

		<!-- twig -->
		<path
			d="M102,87 Q110,80 114,70"
			fill="none"
			stroke="#2a1a12"
			stroke-width="6.5"
			stroke-linecap="round"
		/>
		<path
			d="M102,87 Q110,80 114,70"
			fill="none"
			stroke="#6a4a32"
			stroke-width="3.6"
			stroke-linecap="round"
		/>

		<!-- branch -->
		<path
			d="M-2,98 Q30,94 62,88 Q94,82 122,86 L122,95 Q94,92 64,98 Q32,105 -2,108 Z"
			fill="#6a4a32"
			stroke="#2a1a12"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M8,100 Q34,96 60,91"
			fill="none"
			stroke="#8a6444"
			stroke-width="2"
			stroke-linecap="round"
		/>
		<ellipse cx="24" cy="100" rx="4" ry="2.2" fill="#52382a" />

		<!-- ear tufts -->
		<path
			d="M38,38 L33,18 L50,30 Z"
			fill="#8a6a4a"
			stroke="#2e1d14"
			stroke-width="2.6"
			stroke-linejoin="round"
		/>
		<path d="M39,34 L36,23 L46,30 Z" fill="#c9a274" />
		<path
			d="M78,38 L83,18 L66,30 Z"
			fill="#8a6a4a"
			stroke="#2e1d14"
			stroke-width="2.6"
			stroke-linejoin="round"
		/>
		<path d="M77,34 L80,23 L70,30 Z" fill="#c9a274" />

		<!-- body -->
		<ellipse cx="58" cy="60" rx="26" ry="29" fill="#8a6a4a" stroke="#2e1d14" stroke-width="3" />
		<ellipse cx="58" cy="70" rx="16" ry="17" fill="#e8cfa6" />
		<path
			d="M50,66 q4,4 8,0 M60,66 q4,4 8,0 M50,75 q4,4 8,0 M60,75 q4,4 8,0"
			fill="none"
			stroke="#b89364"
			stroke-width="2"
			stroke-linecap="round"
		/>

		<!-- wings -->
		<path
			d="M34,56 Q25,68 35,84 Q42,76 40,60 Z"
			fill="#70543a"
			stroke="#2e1d14"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M82,56 Q91,68 81,84 Q74,76 76,60 Z"
			fill="#70543a"
			stroke="#2e1d14"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>

		<!-- facial discs -->
		<circle cx="46" cy="47" r="13.5" fill="#f2e0bd" stroke="#8a6a4a" stroke-width="2.2" />
		<circle cx="70" cy="47" r="13.5" fill="#f2e0bd" stroke="#8a6a4a" stroke-width="2.2" />

		<!-- wide eyes -->
		<circle cx="46" cy="47" r="9.2" fill="#ffd95a" stroke="#2e1d14" stroke-width="2.6" />
		<circle cx="70" cy="47" r="9.2" fill="#ffd95a" stroke="#2e1d14" stroke-width="2.6" />
		<circle cx="47.5" cy="48" r="4.8" fill="#231712" />
		<circle cx="71.5" cy="48" r="4.8" fill="#231712" />
		<circle cx="45.8" cy="46.2" r="1.9" fill="#ffffff" />
		<circle cx="69.8" cy="46.2" r="1.9" fill="#ffffff" />
		<circle cx="49.2" cy="50" r="0.9" fill="#ffffff" />
		<circle cx="73.2" cy="50" r="0.9" fill="#ffffff" />

		<!-- beak -->
		<path
			d="M58,51 L64,58 L58,68 L52,58 Z"
			fill="#f0a030"
			stroke="#7a4a12"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>

		<!-- talons -->
		<g fill="none" stroke-linecap="round" stroke-linejoin="round">
			<path
				d="M47,84 Q46,90 42,94 M48,84 V94 M49,84 Q51,90 55,94 M67,84 Q66,90 62,94 M68,84 V94 M69,84 Q71,90 75,94"
				stroke="#2e1d14"
				stroke-width="4.6"
			/>
			<path
				d="M47,84 Q46,90 42,94 M48,84 V94 M49,84 Q51,90 55,94 M67,84 Q66,90 62,94 M68,84 V94 M69,84 Q71,90 75,94"
				stroke="#f0a030"
				stroke-width="2.6"
			/>
		</g>
	{:else if scene === 'bat'}
		<!-- starry night sky -->
		<rect width="120" height="120" rx="18" fill="#241f4e" />

		<!-- crescent moon -->
		<path
			d="M96.3,9.1 A13,13 0 1 0 110.4,25.9 A11,11 0 0 1 96.3,9.1 Z"
			fill="#ffe9a0"
			stroke="#e8b84a"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>

		<!-- stars -->
		<g fill="#fff3b8">
			<path
				transform="translate(18 16) scale(0.45)"
				d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			/>
			<path
				transform="translate(42 11) scale(0.3)"
				d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			/>
			<path
				transform="translate(70 14) scale(0.32)"
				d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			/>
			<path
				transform="translate(11 48) scale(0.28)"
				d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			/>
			<path
				transform="translate(108 64) scale(0.3)"
				d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			/>
			<circle cx="32" cy="23" r="1.4" />
			<circle cx="56" cy="13" r="1.2" />
			<circle cx="25" cy="38" r="1.3" />
			<circle cx="110" cy="42" r="1.4" />
			<circle cx="14" cy="72" r="1.2" />
			<circle cx="110" cy="86" r="1.4" />
			<circle cx="86" cy="90" r="1.2" />
			<circle cx="10" cy="88" r="1.2" />
		</g>

		<!-- distant pines and hill -->
		<path d="M16,88 L24,102 H8 Z" fill="#10142e" />
		<path d="M104,90 L112,104 H96 Z" fill="#10142e" />
		<path d="M0,106 Q30,98 62,103 Q92,108 120,100 V120 H0 Z" fill="#161a3c" />

		<!-- flying bat -->
		<g transform="translate(0 8)">
			<!-- wings -->
			<path
				d="M52,48 Q40,30 22,30 Q12,32 6,38 Q16,42 16,54 Q24,52 28,64 Q36,60 40,72 Q46,64 54,62 Z"
				fill="#9276c8"
				stroke="#2a1c44"
				stroke-width="3"
				stroke-linejoin="round"
			/>
			<path
				d="M68,48 Q80,30 98,30 Q108,32 114,38 Q104,42 104,54 Q96,52 92,64 Q84,60 80,72 Q74,64 66,62 Z"
				fill="#9276c8"
				stroke="#2a1c44"
				stroke-width="3"
				stroke-linejoin="round"
			/>
			<!-- wing bones -->
			<g fill="none" stroke="#5c4390" stroke-width="2" stroke-linecap="round">
				<path d="M52,50 Q36,38 8,38 M52,53 Q36,46 16,54 M52,56 Q42,56 28,64" />
				<path d="M68,50 Q84,38 112,38 M68,53 Q84,46 104,54 M68,56 Q78,56 92,64" />
			</g>

			<!-- ears -->
			<path
				d="M53,36 L48,21 L59,32 Z"
				fill="#6f55a0"
				stroke="#2a1c44"
				stroke-width="2.6"
				stroke-linejoin="round"
			/>
			<path d="M53,33 L50,25 L56,31 Z" fill="#d99ac0" />
			<path
				d="M67,36 L72,21 L61,32 Z"
				fill="#6f55a0"
				stroke="#2a1c44"
				stroke-width="2.6"
				stroke-linejoin="round"
			/>
			<path d="M67,33 L70,25 L64,31 Z" fill="#d99ac0" />

			<!-- body -->
			<ellipse cx="60" cy="58" rx="9" ry="15" fill="#6f55a0" stroke="#2a1c44" stroke-width="3" />
			<ellipse cx="60" cy="61" rx="5" ry="9.5" fill="#a58fd6" />

			<!-- head -->
			<circle cx="60" cy="42" r="10" fill="#6f55a0" stroke="#2a1c44" stroke-width="3" />
			<circle cx="56" cy="41.5" r="3.5" fill="#ffffff" stroke="#2a1c44" stroke-width="1.6" />
			<circle cx="64" cy="41.5" r="3.5" fill="#ffffff" stroke="#2a1c44" stroke-width="1.6" />
			<circle cx="56.8" cy="42" r="1.7" fill="#1c1230" />
			<circle cx="64.8" cy="42" r="1.7" fill="#1c1230" />
			<circle cx="56.2" cy="41.3" r="0.6" fill="#ffffff" />
			<circle cx="64.2" cy="41.3" r="0.6" fill="#ffffff" />

			<!-- smile and fangs -->
			<path
				d="M56,48 Q60,51 64,48"
				fill="none"
				stroke="#2a1c44"
				stroke-width="1.8"
				stroke-linecap="round"
			/>
			<path
				d="M57,49.5 L58.2,54 L59.5,50 Z M60.5,50 L61.8,54 L63,49.5 Z"
				fill="#ffffff"
				stroke="#2a1c44"
				stroke-width="1.2"
				stroke-linejoin="round"
			/>
		</g>
	{:else}
		<!-- firefly: dark night -->
		<rect width="120" height="120" rx="18" fill="#16283c" />

		<!-- soft glow halo -->
		<defs>
			<radialGradient id="dna-firefly-glow" cx="50%" cy="50%" r="50%">
				<stop offset="0%" stop-color="#f2ff8a" stop-opacity="0.55" />
				<stop offset="45%" stop-color="#f2ff8a" stop-opacity="0.2" />
				<stop offset="100%" stop-color="#f2ff8a" stop-opacity="0" />
			</radialGradient>
		</defs>
		<circle cx="64" cy="68" r="38" fill="url(#dna-firefly-glow)" />

		<!-- faint stars -->
		<g fill="#cfe0ff" opacity="0.75">
			<circle cx="16" cy="16" r="1.4" />
			<circle cx="38" cy="10" r="1.2" />
			<circle cx="76" cy="12" r="1.3" />
			<circle cx="106" cy="20" r="1.4" />
			<circle cx="112" cy="44" r="1.2" />
			<circle cx="22" cy="40" r="1.2" />
			<circle cx="10" cy="58" r="1.2" />
			<circle cx="94" cy="30" r="1.2" />
			<circle cx="112" cy="96" r="1.2" />
		</g>
		<path
			transform="translate(30 22) scale(0.3)"
			d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			fill="#e8f0ff"
			opacity="0.8"
		/>

		<!-- night foliage -->
		<path
			d="M0,102 Q16,90 30,100 Q44,92 58,104 Q78,94 96,104 Q110,96 120,102 V120 H0 Z"
			fill="#0e1f30"
		/>
		<path
			d="M10,112 Q9,105 7,100 M16,114 Q17,106 19,102 M104,112 Q105,105 107,100 M110,114 Q109,106 107,102 M46,115 Q45,108 43,104 M74,115 Q75,108 77,104"
			fill="none"
			stroke="#0b1a29"
			stroke-width="3"
			stroke-linecap="round"
		/>

		<!-- legs -->
		<g fill="none" stroke="#1e1520" stroke-width="2.4" stroke-linecap="round">
			<path d="M50,52 Q44,54 42,60 M52,55 Q48,60 46,65 M60,55 Q64,60 68,62" />
		</g>

		<!-- wings -->
		<path
			d="M58,46 Q62,24 82,18 Q88,32 70,46 Z"
			fill="#d6efff"
			fill-opacity="0.78"
			stroke="#8ab4d6"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M60,48 Q80,34 98,38 Q94,54 70,54 Z"
			fill="#c2e4fb"
			fill-opacity="0.68"
			stroke="#8ab4d6"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M62,43 Q70,32 79,23 M68,44 Q76,36 86,30"
			fill="none"
			stroke="#9cc4e0"
			stroke-width="1.8"
			stroke-linecap="round"
		/>

		<!-- glowing abdomen -->
		<ellipse cx="64" cy="68" rx="11.5" ry="13" fill="#f4ff6e" stroke="#3a4618" stroke-width="3" />
		<ellipse cx="64" cy="68" rx="6.5" ry="8.5" fill="#ffffd6" />
		<g fill="none" stroke="#a9cc38" stroke-width="1.8" stroke-linecap="round">
			<path d="M54,63 Q64,67 74,63 M52.6,70 Q64,74 75.4,70 M56,77 Q64,80 72,77" />
		</g>

		<!-- thorax and head -->
		<ellipse cx="57" cy="49" rx="9.5" ry="8.5" fill="#5c4038" stroke="#241820" stroke-width="3" />
		<path
			d="M51,46 Q57,42 63,46"
			fill="none"
			stroke="#8a5f4c"
			stroke-width="2.4"
			stroke-linecap="round"
		/>

		<!-- antennae -->
		<path
			d="M47,29 Q42,20 36,18 M51,29 Q52,19 58,15"
			fill="none"
			stroke="#241820"
			stroke-width="2.4"
			stroke-linecap="round"
		/>
		<circle cx="36" cy="18" r="2.3" fill="#ffd95a" stroke="#b98a1a" stroke-width="1.5" />
		<circle cx="58" cy="15" r="2.3" fill="#ffd95a" stroke="#b98a1a" stroke-width="1.5" />

		<circle cx="50" cy="36" r="7.5" fill="#4a3230" stroke="#241820" stroke-width="3" />
		<circle cx="47.8" cy="35" r="2.4" fill="#ffffff" />
		<circle cx="53" cy="35.6" r="2.2" fill="#ffffff" />
		<circle cx="47.2" cy="35.4" r="1.2" fill="#1a1018" />
		<circle cx="52.4" cy="36" r="1.1" fill="#1a1018" />

		<!-- glowing light trail -->
		<g fill="#f4ff6e">
			<circle cx="45" cy="86" r="4.5" opacity="0.85" />
			<circle cx="34" cy="92" r="3.6" opacity="0.65" />
			<circle cx="24" cy="94" r="2.8" opacity="0.5" />
			<circle cx="15" cy="90" r="2.2" opacity="0.38" />
			<circle cx="8" cy="82" r="1.7" opacity="0.3" />
		</g>
		<path
			transform="translate(82 88) scale(0.34)"
			d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			fill="#f4ff6e"
			opacity="0.85"
		/>
		<path
			transform="translate(92 62) scale(0.26)"
			d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			fill="#f4ff6e"
			opacity="0.7"
		/>
	{/if}
</svg>
