<script lang="ts">
	let { scene }: { scene: string } = $props();
</script>

<svg class="batch-scene-art full-empty-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
	{#if scene === 'bowl-full'}
		<rect width="120" height="120" rx="18" fill="#fbf0e2" />
		<ellipse cx="60" cy="105" rx="40" ry="7" fill="#e6d2b4" />
		<circle cx="88" cy="52" r="6.5" fill="#9a6fc0" stroke="#5f3f86" stroke-width="2.4" />
		<circle cx="93" cy="60" r="6.5" fill="#9a6fc0" stroke="#5f3f86" stroke-width="2.4" />
		<circle cx="83" cy="61" r="6" fill="#a678cc" stroke="#5f3f86" stroke-width="2.4" />
		<circle cx="44" cy="48" r="15" fill="#f5a53c" stroke="#a8651a" stroke-width="3" />
		<circle cx="39" cy="53" r="1.2" fill="#d98a28" />
		<circle cx="48" cy="55" r="1.2" fill="#d98a28" />
		<circle cx="46" cy="45" r="1.2" fill="#d98a28" />
		<path
			d="M36,44 Q38,38 44,36"
			fill="none"
			stroke="#ffd394"
			stroke-width="2.6"
			stroke-linecap="round"
		/>
		<path d="M52,34 Q60,26 67,30 Q61,39 52,36 Z" fill="#71b35f" stroke="#3f7a36" stroke-width="2" />
		<circle cx="74" cy="49" r="14" fill="#e36565" stroke="#8f3636" stroke-width="3" />
		<path
			d="M74,36 Q75,30 79,28"
			fill="none"
			stroke="#6b4423"
			stroke-width="2.6"
			stroke-linecap="round"
		/>
		<path d="M75,33 Q83,26 89,31 Q83,38 76,36 Z" fill="#71b35f" stroke="#3f7a36" stroke-width="2" />
		<path
			d="M67,45 Q68,40 73,38"
			fill="none"
			stroke="#ffb3b3"
			stroke-width="2.4"
			stroke-linecap="round"
		/>
		<path
			d="M28,46 Q50,18 88,32 Q56,27 36,53 Z"
			fill="#f7d64f"
			stroke="#9e8222"
			stroke-width="2.8"
			stroke-linejoin="round"
		/>
		<path
			d="M37,43 Q54,28 78,31"
			fill="none"
			stroke="#d9b432"
			stroke-width="2"
			stroke-linecap="round"
		/>
		<rect
			x="44"
			y="99"
			width="32"
			height="8"
			rx="3"
			fill="#c9653f"
			stroke="#8f4a26"
			stroke-width="2.6"
		/>
		<path
			d="M20,64 Q22,94 46,101 H74 Q98,94 100,64 Z"
			fill="#e07a52"
			stroke="#8f4a26"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<ellipse cx="60" cy="64" rx="40" ry="11" fill="#f4a57c" stroke="#8f4a26" stroke-width="3" />
		<path
			d="M32,76 Q34,87 44,94"
			fill="none"
			stroke="#f7b593"
			stroke-width="3"
			stroke-linecap="round"
			opacity="0.85"
		/>
		<circle cx="52" cy="86" r="2.4" fill="#ffe3c8" opacity="0.9" />
		<circle cx="60" cy="88" r="2.4" fill="#ffe3c8" opacity="0.9" />
		<circle cx="68" cy="86" r="2.4" fill="#ffe3c8" opacity="0.9" />
		<circle cx="26" cy="72" r="6.2" fill="#9a6fc0" stroke="#5f3f86" stroke-width="2.4" />
		<circle cx="35" cy="77" r="6.2" fill="#a678cc" stroke="#5f3f86" stroke-width="2.4" />
		<circle cx="22" cy="61" r="5.6" fill="#9a6fc0" stroke="#5f3f86" stroke-width="2.4" />
		<circle cx="24" cy="70" r="1.6" fill="#d4b8ea" />
		<circle cx="89" cy="73" r="6.5" fill="#e35555" stroke="#8f2f2f" stroke-width="2.4" />
		<path
			d="M89,67 Q92,58 98,56"
			fill="none"
			stroke="#4f7a3a"
			stroke-width="2.2"
			stroke-linecap="round"
		/>
		<circle cx="87" cy="71" r="1.6" fill="#ffb3b3" />
	{:else if scene === 'bowl-empty'}
		<rect width="120" height="120" rx="18" fill="#fbf0e2" />
		<ellipse cx="60" cy="104" rx="38" ry="6.5" fill="#e6d2b4" />
		<g transform="translate(0 -7)">
			<rect
				x="44"
				y="99"
				width="32"
				height="8"
				rx="3"
				fill="#c9653f"
				stroke="#8f4a26"
				stroke-width="2.6"
			/>
			<path
				d="M20,64 Q22,94 46,101 H74 Q98,94 100,64 Z"
				fill="#e07a52"
				stroke="#8f4a26"
				stroke-width="3"
				stroke-linejoin="round"
			/>
			<ellipse cx="60" cy="64" rx="40" ry="11" fill="#f4a57c" stroke="#8f4a26" stroke-width="3" />
			<ellipse
				cx="60"
				cy="65.5"
				rx="31"
				ry="7.2"
				fill="#b85a38"
				stroke="#8a4426"
				stroke-width="2.2"
			/>
			<path
				d="M44,68 Q60,75 76,68"
				fill="none"
				stroke="#d98a66"
				stroke-width="2.4"
				stroke-linecap="round"
				opacity="0.9"
			/>
			<path
				d="M47,66 Q54,69.5 62,70.2"
				fill="none"
				stroke="#f8cdb4"
				stroke-width="1.8"
				stroke-linecap="round"
				opacity="0.8"
			/>
			<path
				d="M27,67 Q34,72.5 46,74.5"
				fill="none"
				stroke="#ffd3b8"
				stroke-width="2.4"
				stroke-linecap="round"
				opacity="0.85"
			/>
			<path
				d="M32,76 Q34,87 44,94"
				fill="none"
				stroke="#f7b593"
				stroke-width="3"
				stroke-linecap="round"
				opacity="0.85"
			/>
			<circle cx="52" cy="86" r="2.4" fill="#ffe3c8" opacity="0.9" />
			<circle cx="60" cy="88" r="2.4" fill="#ffe3c8" opacity="0.9" />
			<circle cx="68" cy="86" r="2.4" fill="#ffe3c8" opacity="0.9" />
		</g>
	{:else if scene === 'glass-full'}
		<rect width="120" height="120" rx="18" fill="#e9f3f8" />
		<ellipse cx="60" cy="103" rx="32" ry="6.5" fill="#c4dbe8" />
		<path
			d="M34,26 L41,94 Q60,102 79,94 L86,26 Z"
			fill="#d6edf8"
			stroke="#3f7f9f"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path d="M39.5,32 L45.5,91.5 Q60,97.5 74.5,91.5 L80.5,32 Z" fill="#eef8fd" opacity="0.65" />
		<path d="M40,38 L45.3,90.5 Q60,96.5 74.7,90.5 L80,38 Z" fill="#58b4e8" />
		<path
			d="M45.5,50 L48.5,82"
			fill="none"
			stroke="#b8e8fc"
			stroke-width="2.4"
			stroke-linecap="round"
			opacity="0.75"
		/>
		<circle cx="50" cy="54" r="2.6" fill="#dcf4ff" opacity="0.8" />
		<circle cx="66" cy="47" r="2" fill="#dcf4ff" opacity="0.8" />
		<circle cx="58" cy="70" r="3" fill="#dcf4ff" opacity="0.75" />
		<circle cx="70" cy="64" r="1.8" fill="#dcf4ff" opacity="0.8" />
		<circle cx="49" cy="76" r="1.8" fill="#dcf4ff" opacity="0.8" />
		<ellipse cx="60" cy="38" rx="20" ry="5.8" fill="#93d8f7" stroke="#3b8fc0" stroke-width="2.4" />
		<path d="M38,34 L43,34 L41,84 L38,86 Z" fill="#ffffff" opacity="0.5" />
		<path d="M79,40 L82,40 L79,72 L76,78 Z" fill="#ffffff" opacity="0.35" />
		<ellipse cx="60" cy="26" rx="26" ry="7.5" fill="#eaf6fc" stroke="#3f7f9f" stroke-width="3" />
		<path
			d="M43,24 Q53,21 68,22"
			fill="none"
			stroke="#ffffff"
			stroke-width="2.4"
			stroke-linecap="round"
		/>
		<path
			d="M41,93 Q60,101 79,93"
			fill="none"
			stroke="#2f6f8f"
			stroke-width="2.6"
			stroke-linecap="round"
		/>
		<path
			d="M46,90 Q60,96.5 74,90"
			fill="none"
			stroke="#ffffff"
			stroke-width="2"
			stroke-linecap="round"
			opacity="0.7"
		/>
		<path
			d="M96,14 L98.4,21.6 L106,24 L98.4,26.4 L96,34 L93.6,26.4 L86,24 L93.6,21.6 Z"
			fill="#ffffff"
			stroke="#9cc6da"
			stroke-width="1.3"
			stroke-linejoin="round"
		/>
	{:else if scene === 'glass-empty'}
		<rect width="120" height="120" rx="18" fill="#e9f3f8" />
		<ellipse cx="60" cy="103" rx="32" ry="6.5" fill="#c4dbe8" />
		<path
			d="M34,26 L41,94 Q60,102 79,94 L86,26 Z"
			fill="#e3f2fa"
			stroke="#3f7f9f"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path d="M39.5,32 L45.5,91.5 Q60,97.5 74.5,91.5 L80.5,32 Z" fill="#f5fcff" opacity="0.9" />
		<path
			d="M46,86 Q60,92 74,86 Q71,94 60,95 Q49,94 46,86 Z"
			fill="#bcdcec"
			stroke="#7fb0c8"
			stroke-width="1.8"
			stroke-linejoin="round"
		/>
		<path d="M38,34 L44,34 L42,80 L38,84 Z" fill="#ffffff" opacity="0.7" />
		<path d="M54,36 L57,36 L55,66 L52,68 Z" fill="#ffffff" opacity="0.45" />
		<path
			d="M81,40 L78,74"
			fill="none"
			stroke="#ffffff"
			stroke-width="2.2"
			stroke-linecap="round"
			opacity="0.5"
		/>
		<path
			d="M62,54 L64,60 L70,62 L64,64 L62,70 L60,64 L54,62 L60,60 Z"
			fill="#ffffff"
			stroke="#cfe6f2"
			stroke-width="1"
			stroke-linejoin="round"
		/>
		<circle cx="53" cy="76" r="1.8" fill="#ffffff" opacity="0.9" />
		<ellipse cx="60" cy="26" rx="26" ry="7.5" fill="#eaf6fc" stroke="#3f7f9f" stroke-width="3" />
		<path
			d="M43,24 Q53,21 68,22"
			fill="none"
			stroke="#ffffff"
			stroke-width="2.4"
			stroke-linecap="round"
		/>
		<path
			d="M41,93 Q60,101 79,93"
			fill="none"
			stroke="#2f6f8f"
			stroke-width="2.6"
			stroke-linecap="round"
		/>
		<path
			d="M46,90 Q60,96.5 74,90"
			fill="none"
			stroke="#ffffff"
			stroke-width="2"
			stroke-linecap="round"
			opacity="0.7"
		/>
		<path
			d="M96,14 L98.4,21.6 L106,24 L98.4,26.4 L96,34 L93.6,26.4 L86,24 L93.6,21.6 Z"
			fill="#ffffff"
			stroke="#9cc6da"
			stroke-width="1.3"
			stroke-linejoin="round"
		/>
	{:else if scene === 'box-full'}
		<rect width="120" height="120" rx="18" fill="#f8efdf" />
		<ellipse cx="60" cy="105" rx="46" ry="7" fill="#e5d2b4" />
		<path
			d="M24,54 L8,36 L34,26 L46,48 Z"
			fill="#d48e3a"
			stroke="#8a5a24"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M96,54 L112,36 L86,26 L74,48 Z"
			fill="#d48e3a"
			stroke="#8a5a24"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<rect
			x="26"
			y="33"
			width="68"
			height="25"
			rx="5"
			fill="#ffc46a"
			stroke="#8a5a24"
			stroke-width="3"
		/>
		<rect x="31" y="36.5" width="58" height="19" rx="4" fill="#6b4423" />
		<circle cx="35" cy="40" r="14" fill="#e36565" stroke="#8f3636" stroke-width="3" />
		<path
			d="M35,33.5 L36.7,36.9 L40.4,37.9 L37.7,41.1 L38.4,44.9 L35,43 L31.6,44.9 L32.3,41.1 L29.6,37.9 L33.3,36.9 Z"
			fill="#ffe08a"
			stroke="#b8862a"
			stroke-width="1.3"
			stroke-linejoin="round"
		/>
		<path
			d="M26.5,33.5 Q29.5,29.5 34,29"
			fill="none"
			stroke="#ffb3b3"
			stroke-width="2.2"
			stroke-linecap="round"
		/>
		<circle cx="51" cy="24" r="7.5" fill="#b47c4c" stroke="#5c3b22" stroke-width="2.8" />
		<circle cx="73" cy="24" r="7.5" fill="#b47c4c" stroke="#5c3b22" stroke-width="2.8" />
		<circle cx="51" cy="24" r="3.6" fill="#e8c39a" />
		<circle cx="73" cy="24" r="3.6" fill="#e8c39a" />
		<circle cx="62" cy="36.5" r="14" fill="#b47c4c" stroke="#5c3b22" stroke-width="2.8" />
		<ellipse cx="62" cy="42" rx="7.5" ry="5.5" fill="#e8c39a" />
		<circle cx="56.5" cy="35" r="2" fill="#3a2416" />
		<circle cx="67.5" cy="35" r="2" fill="#3a2416" />
		<circle cx="57.2" cy="34.3" r="0.7" fill="#ffffff" />
		<circle cx="68.2" cy="34.3" r="0.7" fill="#ffffff" />
		<circle cx="52" cy="41" r="2.8" fill="#e8928a" opacity="0.5" />
		<circle cx="72" cy="41" r="2.8" fill="#e8928a" opacity="0.5" />
		<ellipse cx="62" cy="40.5" rx="2.8" ry="2.1" fill="#4a2e1c" />
		<path
			d="M58,44 Q62,47.5 66,44"
			fill="none"
			stroke="#4a2e1c"
			stroke-width="1.8"
			stroke-linecap="round"
		/>
		<g transform="rotate(-12 82 38)">
			<rect
				x="73"
				y="27"
				width="19"
				height="19"
				rx="3"
				fill="#6fc4c9"
				stroke="#2f7f86"
				stroke-width="2.8"
			/>
			<rect
				x="77"
				y="31"
				width="11"
				height="11"
				rx="2"
				fill="none"
				stroke="#b8ecee"
				stroke-width="1.8"
			/>
		</g>
		<g transform="rotate(14 96 46)">
			<rect
				x="88"
				y="38"
				width="16"
				height="16"
				rx="3"
				fill="#f5c84c"
				stroke="#a8821c"
				stroke-width="2.8"
			/>
			<path d="M96,41 L101,46 L96,51 L91,46 Z" fill="#fff0b8" opacity="0.85" />
		</g>
		<rect
			x="22"
			y="56"
			width="76"
			height="48"
			rx="5"
			fill="#f2aa50"
			stroke="#8a5a24"
			stroke-width="3"
		/>
		<path d="M25,96 H95 V100 Q95,102 93,102 H27 Q25,102 25,100 Z" fill="#dc9239" opacity="0.75" />
		<rect
			x="18"
			y="54"
			width="84"
			height="10"
			rx="4"
			fill="#ffc870"
			stroke="#8a5a24"
			stroke-width="3"
		/>
		<rect
			x="46"
			y="72"
			width="28"
			height="22"
			rx="4"
			fill="#fff6e0"
			stroke="#b8863e"
			stroke-width="2.2"
		/>
		<path
			d="M60,75 L62.1,79 L67.6,80.5 L63.4,85.4 L64.7,89.5 L60,87.1 L55.3,89.5 L56.6,85.4 L52.4,80.5 L57.9,79 Z"
			fill="#f5c84c"
			stroke="#b8863e"
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
		<circle cx="28" cy="70" r="1.8" fill="#ffd9a0" />
		<circle cx="92" cy="70" r="1.8" fill="#ffd9a0" />
	{:else}
		<rect width="120" height="120" rx="18" fill="#f8efdf" />
		<ellipse cx="60" cy="105" rx="46" ry="7" fill="#e5d2b4" />
		<path
			d="M24,54 L8,36 L34,26 L46,48 Z"
			fill="#d48e3a"
			stroke="#8a5a24"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M96,54 L112,36 L86,26 L74,48 Z"
			fill="#d48e3a"
			stroke="#8a5a24"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<rect
			x="26"
			y="33"
			width="68"
			height="25"
			rx="5"
			fill="#ffc46a"
			stroke="#8a5a24"
			stroke-width="3"
		/>
		<rect x="31" y="36.5" width="58" height="19" rx="4" fill="#6b4423" />
		<path
			d="M37,44 H83 L78,53 H42 Z"
			fill="#c08848"
			stroke="#8a5a24"
			stroke-width="2"
			stroke-linejoin="round"
		/>
		<path
			d="M50,48 H70"
			fill="none"
			stroke="#e6b878"
			stroke-width="2"
			stroke-linecap="round"
			opacity="0.8"
		/>
		<rect
			x="22"
			y="56"
			width="76"
			height="48"
			rx="5"
			fill="#f2aa50"
			stroke="#8a5a24"
			stroke-width="3"
		/>
		<path d="M25,96 H95 V100 Q95,102 93,102 H27 Q25,102 25,100 Z" fill="#dc9239" opacity="0.75" />
		<rect
			x="18"
			y="54"
			width="84"
			height="10"
			rx="4"
			fill="#ffc870"
			stroke="#8a5a24"
			stroke-width="3"
		/>
		<rect
			x="46"
			y="72"
			width="28"
			height="22"
			rx="4"
			fill="#fff6e0"
			stroke="#b8863e"
			stroke-width="2.2"
		/>
		<path
			d="M60,75 L62.1,79 L67.6,80.5 L63.4,85.4 L64.7,89.5 L60,87.1 L55.3,89.5 L56.6,85.4 L52.4,80.5 L57.9,79 Z"
			fill="#f5c84c"
			stroke="#b8863e"
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
		<circle cx="28" cy="70" r="1.8" fill="#ffd9a0" />
		<circle cx="92" cy="70" r="1.8" fill="#ffd9a0" />
	{/if}
</svg>

<style>
	.full-empty-art {
		width: 11rem;
		height: 11rem;
		display: block;
		margin: 0.35rem auto;
	}
</style>
