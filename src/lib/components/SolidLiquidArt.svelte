<script lang="ts">
	let { scene }: { scene: string } = $props();
</script>

{#if scene === 'block'}
	<svg class="batch-scene-art solid-liquid-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
		<rect width="120" height="120" rx="18" fill="#fbf0de" />
		<ellipse cx="62" cy="106" rx="44" ry="7" fill="#dcc39c" />

		<!-- wooden toy cube -->
		<path
			d="M28,48 L50,32 L98,32 L76,48 Z"
			fill="#f0c486"
			stroke="#6b4423"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M76,48 L98,32 L98,78 L76,94 Z"
			fill="#bf8041"
			stroke="#6b4423"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M28,48 L76,48 L76,94 L32,94 Q28,94 28,90 Z"
			fill="#dda05c"
			stroke="#6b4423"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M44,40 L84,40"
			stroke="#fbe2b8"
			stroke-width="3"
			stroke-linecap="round"
			opacity="0.85"
		/>
		<path d="M35,56 V86" stroke="#f2c084" stroke-width="3" stroke-linecap="round" opacity="0.7" />
		<path
			d="M52,63 L54.5,68.6 L60.6,69.2 L56,73.3 L57.3,79.3 L52,76.2 L46.7,79.3 L48,73.3 L43.4,69.2 L49.5,68.6 Z"
			fill="#fbe3a8"
			stroke="#a86a2a"
			stroke-width="2"
			stroke-linejoin="round"
		/>
		<circle cx="85" cy="63" r="2.2" fill="#a86a2a" opacity="0.5" />
		<circle cx="90" cy="72" r="2.2" fill="#a86a2a" opacity="0.5" />
	</svg>
{:else if scene === 'rock'}
	<svg class="batch-scene-art solid-liquid-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
		<rect width="120" height="120" rx="18" fill="#eaf0f1" />
		<ellipse cx="62" cy="100" rx="44" ry="7" fill="#c3cfc8" />

		<!-- grey stone with facets -->
		<path
			d="M20,86 Q16,66 32,52 Q46,38 66,42 Q86,38 96,56 Q104,72 92,88 Q74,98 46,96 Q28,94 20,86 Z"
			fill="#9aa5b0"
			stroke="#4a5563"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M32,52 Q46,40 64,43 Q54,54 46,66 Q34,66 28,66 Q26,58 32,52 Z"
			fill="#bcc6d0"
			stroke="#4a5563"
			stroke-width="2.4"
			stroke-linejoin="round"
		/>
		<path
			d="M66,70 Q84,62 97,58 Q102,72 91,86 Q80,93 68,91 Z"
			fill="#7e8a97"
			stroke="#4a5563"
			stroke-width="2.4"
			stroke-linejoin="round"
		/>
		<path
			d="M36,56 Q44,47 54,45"
			fill="none"
			stroke="#e8eef3"
			stroke-width="3"
			stroke-linecap="round"
			opacity="0.85"
		/>
		<path
			d="M48,66 L54,73 L50,79 L56,85"
			fill="none"
			stroke="#4a5563"
			stroke-width="2.2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<ellipse cx="24" cy="98" rx="7" ry="4.5" fill="#a8b2bc" stroke="#4a5563" stroke-width="2.4" />
		<ellipse cx="98" cy="96" rx="6" ry="4" fill="#a8b2bc" stroke="#4a5563" stroke-width="2.4" />
	</svg>
{:else if scene === 'ice-cube'}
	<svg class="batch-scene-art solid-liquid-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
		<rect width="120" height="120" rx="18" fill="#e6f4fb" />
		<ellipse cx="62" cy="102" rx="40" ry="8" fill="#c3e2f2" />

		<!-- cold sparkles -->
		<path
			d="M22,24 Q23.2,28.8 28,30 Q23.2,31.2 22,36 Q20.8,31.2 16,30 Q20.8,28.8 22,24 Z"
			fill="#ffffff"
			stroke="#6fb3d9"
			stroke-width="1.6"
			stroke-linejoin="round"
		/>
		<path
			d="M101,21.5 Q101.9,25.1 105.5,26 Q101.9,26.9 101,30.5 Q100.1,26.9 96.5,26 Q100.1,25.1 101,21.5 Z"
			fill="#ffffff"
			stroke="#6fb3d9"
			stroke-width="1.6"
			stroke-linejoin="round"
		/>
		<circle cx="16" cy="48" r="2.2" fill="#8fc9e8" />
		<circle cx="104" cy="44" r="2" fill="#8fc9e8" />

		<!-- translucent ice cube -->
		<path
			d="M26,50 L48,34 L98,36 L76,52 Z"
			fill="#e9f8ff"
			opacity="0.92"
			stroke="#4f96c2"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M76,52 L98,36 L97,82 L74,98 Z"
			fill="#9bd5f2"
			opacity="0.82"
			stroke="#4f96c2"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M26,50 L76,52 L74,98 L26,96 Z"
			fill="#bfe6fa"
			opacity="0.86"
			stroke="#4f96c2"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M44,44 L70,40"
			fill="none"
			stroke="#ffffff"
			stroke-width="4"
			stroke-linecap="round"
			opacity="0.9"
		/>
		<path
			d="M36,60 Q34,72 36,88"
			fill="none"
			stroke="#ffffff"
			stroke-width="5"
			stroke-linecap="round"
			opacity="0.9"
		/>
		<path
			d="M46,62 V71"
			fill="none"
			stroke="#ffffff"
			stroke-width="3"
			stroke-linecap="round"
			opacity="0.85"
		/>
		<path d="M80,60 L90,52 L90,76 L80,84 Z" fill="#7cc4e8" opacity="0.55" />
		<ellipse cx="60" cy="103" rx="14" ry="2.6" fill="#e3f4fd" opacity="0.9" />
	</svg>
{:else if scene === 'water'}
	<svg class="batch-scene-art solid-liquid-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
		<rect width="120" height="120" rx="18" fill="#e9f4fb" />
		<rect
			x="6"
			y="91"
			width="108"
			height="23"
			rx="11"
			fill="#ecd3ae"
			stroke="#bd9668"
			stroke-width="2.5"
		/>
		<ellipse cx="60" cy="96" rx="26" ry="4.6" fill="#cdb188" />

		<!-- glass of clear water -->
		<path
			d="M38,34 L82,34 L75,92 Q74,96 70,96 L50,96 Q46,96 45,92 Z"
			fill="#dceff8"
			opacity="0.55"
			stroke="#4f7a94"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M41,52 Q50,47 60,52 Q69,57 79,52 L74,91 Q73,94 69,94 L51,94 Q47,94 46,91 Z"
			fill="#7cc4e8"
			opacity="0.92"
			stroke="#3f8dbd"
			stroke-width="2.4"
			stroke-linejoin="round"
		/>
		<circle cx="58" cy="72" r="3" fill="#ffffff" opacity="0.7" />
		<circle cx="65" cy="80" r="2.2" fill="#ffffff" opacity="0.7" />
		<circle cx="54" cy="84" r="1.8" fill="#ffffff" opacity="0.7" />
		<path
			d="M48,60 Q46,74 49,88"
			fill="none"
			stroke="#ffffff"
			stroke-width="4"
			stroke-linecap="round"
			opacity="0.85"
		/>
		<ellipse cx="60" cy="34" rx="22" ry="5.5" fill="#eef8fd" stroke="#4f7a94" stroke-width="3" />
	</svg>
{:else if scene === 'juice'}
	<svg class="batch-scene-art solid-liquid-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
		<rect width="120" height="120" rx="18" fill="#fff2de" />
		<rect
			x="6"
			y="91"
			width="108"
			height="23"
			rx="11"
			fill="#ecd3ae"
			stroke="#bd9668"
			stroke-width="2.5"
		/>
		<ellipse cx="60" cy="96" rx="26" ry="4.6" fill="#cdb188" />

		<!-- glass of orange juice with straw and orange slice -->
		<path
			d="M40,38 L80,38 L74,92 Q73,96 69,96 L51,96 Q47,96 46,92 Z"
			fill="#fdf0d8"
			opacity="0.55"
			stroke="#55707f"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M43,54 Q51,49 60,54 Q68,59 77,54 L73,91 Q72,94 68,94 L52,94 Q48,94 47,91 Z"
			fill="#f7a63a"
			stroke="#c47a1c"
			stroke-width="2.4"
			stroke-linejoin="round"
		/>
		<circle cx="57" cy="71" r="2.2" fill="#ffd28a" />
		<circle cx="67" cy="80" r="2" fill="#ffd28a" />
		<circle cx="59" cy="86" r="1.7" fill="#ffd28a" />
		<path
			d="M50,62 Q48,74 51,88"
			fill="none"
			stroke="#ffd28a"
			stroke-width="4"
			stroke-linecap="round"
			opacity="0.9"
		/>
		<ellipse cx="60" cy="38" rx="20" ry="5.5" fill="#fff6e6" stroke="#55707f" stroke-width="3" />

		<!-- striped straw -->
		<path d="M62,66 L86,14" stroke="#7a2f2f" stroke-width="9.5" stroke-linecap="round" />
		<path d="M62,66 L86,14" stroke="#e35a5a" stroke-width="6.6" stroke-linecap="round" />
		<path
			d="M62,66 L86,14"
			stroke="#fff8ee"
			stroke-width="6.6"
			stroke-linecap="round"
			stroke-dasharray="4 8"
		/>

		<!-- orange slice on the rim -->
		<circle cx="44" cy="36" r="12" fill="#ffb347" stroke="#b8741e" stroke-width="3" />
		<circle cx="44" cy="36" r="8.5" fill="#ffd27a" stroke="#e09a3a" stroke-width="2" />
		<path
			d="M44,36 L52,36 M44,36 L48.3,42.9 M44,36 L39.7,42.9 M44,36 L36,36 M44,36 L39.7,29.1 M44,36 L48.3,29.1"
			fill="none"
			stroke="#e09a3a"
			stroke-width="1.6"
			stroke-linecap="round"
		/>
	</svg>
{:else}
	<svg class="batch-scene-art solid-liquid-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
		<rect width="120" height="120" rx="18" fill="#eef4fb" />
		<rect
			x="6"
			y="91"
			width="108"
			height="23"
			rx="11"
			fill="#e8d6bc"
			stroke="#b99b74"
			stroke-width="2.5"
		/>
		<ellipse cx="60" cy="99" rx="25" ry="4.6" fill="#c9b39a" />

		<!-- glass bottle of milk -->
		<path
			d="M50,22 L50,40 Q38,46 38,58 L38,94 Q38,100 44,100 L76,100 Q82,100 82,94 L82,58 Q82,46 70,40 L70,22 Z"
			fill="#f2f8fc"
			stroke="#55707f"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M41,56 Q50,52 60,56 Q70,60 79,56 L79,94 Q79,97 76,97 L44,97 Q41,97 41,94 Z"
			fill="#fffdf7"
		/>
		<path
			d="M41,56 Q50,52 60,56 Q70,60 79,56"
			fill="none"
			stroke="#9fc3dd"
			stroke-width="2.4"
			stroke-linecap="round"
		/>
		<path
			d="M44,60 Q43,74 44,88"
			fill="none"
			stroke="#ffffff"
			stroke-width="3"
			stroke-linecap="round"
			opacity="0.9"
		/>
		<rect
			x="39.5"
			y="67"
			width="41"
			height="17"
			rx="4"
			fill="#8fc3e8"
			stroke="#3a668c"
			stroke-width="2.2"
		/>
		<path
			d="M60,70 Q65,77 63,80.5 Q60,83.5 57,80.5 Q55,77 60,70 Z"
			fill="#ffffff"
			stroke="#3a668c"
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
		<path
			d="M50,22 L50,40 Q38,46 38,58 L38,94 Q38,100 44,100 L76,100 Q82,100 82,94 L82,58 Q82,46 70,40 L70,22 Z"
			fill="none"
			stroke="#55707f"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path d="M50,30 H70" stroke="#55707f" stroke-width="2.2" stroke-linecap="round" opacity="0.7" />

		<!-- blue bottle cap -->
		<rect
			x="46"
			y="14"
			width="28"
			height="11"
			rx="3"
			fill="#6ea8d8"
			stroke="#3a668c"
			stroke-width="3"
		/>
		<path d="M51,18.5 H62" stroke="#b7d9f2" stroke-width="2" stroke-linecap="round" />
	</svg>
{/if}
