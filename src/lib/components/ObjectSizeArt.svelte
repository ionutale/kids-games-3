<script lang="ts">
	let { scene }: { scene: string } = $props();
</script>

{#if scene === 'elephant'}
	<svg class="batch-scene-art object-size-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
		<rect width="120" height="120" rx="18" fill="#e8f4fb" />
		<circle cx="107" cy="15" r="8" fill="#f9d976" stroke="#e0b44a" stroke-width="2.5" />
		<path d="M0,90 H120 V102 Q120,120 102,120 H18 Q0,120 0,102 Z" fill="#a9d99c" />
		<ellipse cx="64" cy="110" rx="52" ry="7" fill="#7fb875" opacity="0.6" />

		<!-- tail -->
		<path
			d="M106,60 Q116,62 113,78"
			fill="none"
			stroke="#4a627a"
			stroke-width="3"
			stroke-linecap="round"
		/>
		<circle cx="113" cy="80" r="4" fill="#4a627a" />

		<!-- legs -->
		<rect
			x="54"
			y="82"
			width="15"
			height="26"
			rx="6"
			fill="#7f9bb3"
			stroke="#4a627a"
			stroke-width="3"
		/>
		<rect
			x="93"
			y="80"
			width="14"
			height="28"
			rx="6"
			fill="#7f9bb3"
			stroke="#4a627a"
			stroke-width="3"
		/>
		<rect
			x="36"
			y="82"
			width="18"
			height="26"
			rx="6"
			fill="#9db7cc"
			stroke="#4a627a"
			stroke-width="3"
		/>
		<rect
			x="76"
			y="80"
			width="18"
			height="28"
			rx="6"
			fill="#9db7cc"
			stroke="#4a627a"
			stroke-width="3"
		/>

		<!-- body -->
		<ellipse cx="72" cy="64" rx="37" ry="29" fill="#9db7cc" stroke="#4a627a" stroke-width="3" />

		<!-- trunk -->
		<path
			d="M31,58 Q14,74 22,94 Q28,106 40,100"
			fill="none"
			stroke="#4a627a"
			stroke-width="20"
			stroke-linecap="round"
		/>
		<path
			d="M31,58 Q14,74 22,94 Q28,106 40,100"
			fill="none"
			stroke="#9db7cc"
			stroke-width="14"
			stroke-linecap="round"
		/>
		<path
			d="M33,99 q3,-3 6,-2"
			fill="none"
			stroke="#4a627a"
			stroke-width="2"
			stroke-linecap="round"
		/>

		<!-- head and big friendly ear -->
		<circle cx="42" cy="54" r="25" fill="#9db7cc" stroke="#4a627a" stroke-width="3" />
		<ellipse cx="53" cy="53" rx="18" ry="21" fill="#a9c4da" stroke="#4a627a" stroke-width="3" />
		<ellipse cx="54" cy="54" rx="11" ry="13.5" fill="#c9dceb" />
		<path
			d="M26,35 Q35,29 45,30"
			fill="none"
			stroke="#c9dceb"
			stroke-width="3"
			stroke-linecap="round"
			opacity="0.8"
		/>

		<!-- tusk, eye, blush -->
		<path
			d="M33,69 Q22,73 19,83 Q28,78 37,75 Z"
			fill="#fff8ea"
			stroke="#4a627a"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M28,44 Q33,41 38,44"
			fill="none"
			stroke="#4a627a"
			stroke-width="2"
			stroke-linecap="round"
		/>
		<circle cx="33" cy="49" r="3.2" fill="#334455" />
		<circle cx="32" cy="48" r="1.1" fill="#ffffff" />
		<circle cx="40" cy="61" r="4.5" fill="#f2a6a0" opacity="0.65" />

		<!-- toenails -->
		<ellipse
			cx="42"
			cy="105"
			rx="2.4"
			ry="2.8"
			fill="#dbe7f0"
			stroke="#4a627a"
			stroke-width="1.6"
		/>
		<ellipse
			cx="48"
			cy="105"
			rx="2.4"
			ry="2.8"
			fill="#dbe7f0"
			stroke="#4a627a"
			stroke-width="1.6"
		/>
		<ellipse
			cx="81"
			cy="105"
			rx="2.4"
			ry="2.8"
			fill="#dbe7f0"
			stroke="#4a627a"
			stroke-width="1.6"
		/>
		<ellipse
			cx="87"
			cy="105"
			rx="2.4"
			ry="2.8"
			fill="#dbe7f0"
			stroke="#4a627a"
			stroke-width="1.6"
		/>
	</svg>
{:else if scene === 'house'}
	<svg class="batch-scene-art object-size-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
		<rect width="120" height="120" rx="18" fill="#e8f4fb" />
		<circle cx="21" cy="21" r="8" fill="#f9d976" stroke="#e0b44a" stroke-width="2.5" />
		<ellipse cx="99" cy="18" rx="11" ry="5" fill="#ffffff" opacity="0.9" />
		<ellipse cx="90" cy="22" rx="8" ry="4.5" fill="#ffffff" opacity="0.9" />
		<path d="M0,92 H120 V102 Q120,120 102,120 H18 Q0,120 0,102 Z" fill="#a9d99c" />
		<ellipse cx="60" cy="103" rx="46" ry="6" fill="#7fb875" opacity="0.55" />

		<!-- chimney -->
		<rect x="78" y="24" width="13" height="28" fill="#c98f6b" stroke="#5c3d2a" stroke-width="3" />
		<rect
			x="75"
			y="20"
			width="19"
			height="7"
			rx="2"
			fill="#b87a5a"
			stroke="#5c3d2a"
			stroke-width="3"
		/>

		<!-- walls -->
		<rect
			x="24"
			y="56"
			width="72"
			height="46"
			rx="4"
			fill="#f6dcaa"
			stroke="#5c3d2a"
			stroke-width="3"
		/>

		<!-- roof -->
		<path
			d="M12,60 L60,18 L108,60 Z"
			fill="#d96b52"
			stroke="#5c3d2a"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M30,48 L56,26"
			fill="none"
			stroke="#ef927c"
			stroke-width="4"
			stroke-linecap="round"
			opacity="0.8"
		/>
		<circle cx="60" cy="45" r="8.5" fill="#cdeaf7" stroke="#5c3d2a" stroke-width="3" />
		<path
			d="M60,36.5 V53.5 M51.5,45 H68.5"
			stroke="#5c3d2a"
			stroke-width="2"
			stroke-linecap="round"
		/>

		<!-- windows -->
		<rect
			x="29"
			y="68"
			width="16"
			height="16"
			rx="3"
			fill="#cdeaf7"
			stroke="#5c3d2a"
			stroke-width="3"
		/>
		<path d="M37,68 V84 M29,76 H45" stroke="#5c3d2a" stroke-width="2" stroke-linecap="round" />
		<rect
			x="27"
			y="84"
			width="20"
			height="5"
			rx="2"
			fill="#c98f6b"
			stroke="#5c3d2a"
			stroke-width="2.2"
		/>
		<rect
			x="75"
			y="68"
			width="16"
			height="16"
			rx="3"
			fill="#cdeaf7"
			stroke="#5c3d2a"
			stroke-width="3"
		/>
		<path d="M83,68 V84 M75,76 H91" stroke="#5c3d2a" stroke-width="2" stroke-linecap="round" />
		<rect
			x="73"
			y="84"
			width="20"
			height="5"
			rx="2"
			fill="#c98f6b"
			stroke="#5c3d2a"
			stroke-width="2.2"
		/>

		<!-- door -->
		<rect
			x="51.5"
			y="72"
			width="19"
			height="30"
			rx="3"
			fill="#8b5a3c"
			stroke="#5c3d2a"
			stroke-width="3"
		/>
		<circle cx="66" cy="88" r="2.2" fill="#f6c94c" stroke="#5c3d2a" stroke-width="1.5" />

		<!-- grass tufts -->
		<path
			d="M10,104 q2,-5 4,-1 q2,-5 4,0"
			fill="none"
			stroke="#6faa65"
			stroke-width="2"
			stroke-linecap="round"
		/>
		<path
			d="M102,104 q2,-5 4,-1 q2,-5 4,0"
			fill="none"
			stroke="#6faa65"
			stroke-width="2"
			stroke-linecap="round"
		/>
	</svg>
{:else if scene === 'truck'}
	<svg class="batch-scene-art object-size-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
		<rect width="120" height="120" rx="18" fill="#e8f4fb" />
		<circle cx="18" cy="18" r="8" fill="#f9d976" stroke="#e0b44a" stroke-width="2.5" />
		<path d="M0,94 H120 V102 Q120,120 102,120 H18 Q0,120 0,102 Z" fill="#a9d99c" />
		<ellipse cx="60" cy="109" rx="48" ry="6" fill="#7fb875" opacity="0.55" />

		<!-- chassis -->
		<rect
			x="10"
			y="78"
			width="98"
			height="10"
			rx="5"
			fill="#5b6472"
			stroke="#333a45"
			stroke-width="3"
		/>

		<!-- cargo box -->
		<rect
			x="12"
			y="40"
			width="58"
			height="42"
			rx="5"
			fill="#f4b24c"
			stroke="#4b3524"
			stroke-width="3"
		/>
		<rect
			x="18"
			y="46"
			width="46"
			height="30"
			rx="4"
			fill="none"
			stroke="#c9852a"
			stroke-width="2.5"
		/>
		<path
			d="M41,51 L43.5,56.6 L49.6,57.2 L45,61.3 L46.3,67.3 L41,64.2 L35.7,67.3 L37,61.3 L32.4,57.2 L38.5,56.6 Z"
			fill="#fff3d6"
			stroke="#b8741e"
			stroke-width="2"
			stroke-linejoin="round"
		/>

		<!-- cab -->
		<path
			d="M68,84 L68,56 Q68,50 74,48 L90,46 Q97,46 101,54 L108,68 L108,84 Z"
			fill="#5b9bd5"
			stroke="#2f4f73"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M76,57 L89,55 Q93,55 96,61 L100,66 L76,66 Z"
			fill="#d5eefb"
			stroke="#2f4f73"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M79,60 L88,58"
			stroke="#ffffff"
			stroke-width="2"
			stroke-linecap="round"
			opacity="0.8"
		/>
		<path d="M84,68 V80" stroke="#2f4f73" stroke-width="2.2" stroke-linecap="round" />
		<rect x="88" y="70" width="7" height="3" rx="1.5" fill="#2f4f73" opacity="0.7" />
		<circle cx="103.5" cy="72" r="3.5" fill="#f9d257" stroke="#2f4f73" stroke-width="2" />
		<rect
			x="104"
			y="77"
			width="10"
			height="5"
			rx="2"
			fill="#c9d2dc"
			stroke="#333a45"
			stroke-width="2.5"
		/>

		<!-- wheels -->
		<circle cx="34" cy="96" r="13" fill="#3d3f4a" stroke="#20222a" stroke-width="3" />
		<circle cx="34" cy="96" r="5.5" fill="#d7dee6" stroke="#20222a" stroke-width="2.2" />
		<circle cx="34" cy="96" r="1.8" fill="#20222a" />
		<circle cx="88" cy="96" r="13" fill="#3d3f4a" stroke="#20222a" stroke-width="3" />
		<circle cx="88" cy="96" r="5.5" fill="#d7dee6" stroke="#20222a" stroke-width="2.2" />
		<circle cx="88" cy="96" r="1.8" fill="#20222a" />
	</svg>
{:else if scene === 'ant'}
	<svg class="batch-scene-art object-size-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
		<rect width="120" height="120" rx="18" fill="#eaf5fb" />
		<circle cx="18" cy="18" r="8" fill="#f9d976" stroke="#e0b44a" stroke-width="2.5" />
		<path d="M0,88 H120 V102 Q120,120 102,120 H18 Q0,120 0,102 Z" fill="#b7e0a6" />

		<!-- tall grass for scale -->
		<path
			d="M14,98 Q10,78 18,64 Q20,82 24,96 Z"
			fill="#6fbf73"
			stroke="#3f8a4c"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M24,98 Q26,82 34,74 Q32,88 32,98 Z"
			fill="#8fd680"
			stroke="#3f8a4c"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M104,98 Q106,78 98,64 Q96,82 94,96 Z"
			fill="#6fbf73"
			stroke="#3f8a4c"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M94,98 Q92,86 86,80 Q88,90 88,98 Z"
			fill="#8fd680"
			stroke="#3f8a4c"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<ellipse cx="60" cy="100.5" rx="16.5" ry="2.8" fill="#6da568" opacity="0.5" />

		<!-- tiny ant -->
		<g transform="translate(60 91) scale(0.78) translate(-60 -91)">
			<path
				d="M65,92 L71,95 L73,100 M61,93 L62,98 L60,102 M56,92 L51,95 L48,100"
				fill="none"
				stroke="#3f2620"
				stroke-width="2.4"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
			<ellipse
				cx="48"
				cy="88"
				rx="8.5"
				ry="6.8"
				fill="#8a4b38"
				stroke="#3f2620"
				stroke-width="2.4"
			/>
			<ellipse cx="61" cy="89" rx="6" ry="5" fill="#8a4b38" stroke="#3f2620" stroke-width="2.4" />
			<circle cx="72" cy="87" r="5.8" fill="#8a4b38" stroke="#3f2620" stroke-width="2.4" />
			<ellipse cx="46" cy="85.5" rx="3.2" ry="1.7" fill="#c98a70" opacity="0.8" />
			<ellipse cx="59.5" cy="87" rx="2.2" ry="1.2" fill="#c98a70" opacity="0.8" />
			<path
				d="M74,82 Q76,76 81,74 M77,84 Q82,80 85,76"
				fill="none"
				stroke="#3f2620"
				stroke-width="2"
				stroke-linecap="round"
			/>
			<circle cx="81" cy="74" r="1.5" fill="#3f2620" />
			<circle cx="85" cy="76" r="1.5" fill="#3f2620" />
			<circle cx="74.5" cy="85.5" r="1.7" fill="#ffffff" />
			<circle cx="75" cy="85.5" r="0.8" fill="#2a1a16" />
			<path
				d="M72,90 Q74,92 77,90.5"
				fill="none"
				stroke="#3f2620"
				stroke-width="1.5"
				stroke-linecap="round"
			/>
		</g>
	</svg>
{:else if scene === 'marble'}
	<svg class="batch-scene-art object-size-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
		<rect width="120" height="120" rx="18" fill="#eaf5fb" />
		<circle cx="18" cy="18" r="8" fill="#f9d976" stroke="#e0b44a" stroke-width="2.5" />

		<!-- wide tabletop for scale -->
		<rect
			x="5"
			y="92"
			width="110"
			height="23"
			rx="11"
			fill="#e9cfa6"
			stroke="#b08a5c"
			stroke-width="2.5"
		/>
		<path
			d="M18,101 H44 M52,108 H78 M88,100 H100"
			fill="none"
			stroke="#cfae80"
			stroke-width="2"
			stroke-linecap="round"
		/>
		<ellipse cx="60" cy="95" rx="13" ry="3" fill="#a9855a" opacity="0.6" />

		<!-- small glass marble -->
		<circle cx="60" cy="83" r="11" fill="#5db6db" stroke="#2f5b73" stroke-width="2.6" />
		<path
			d="M52,87 Q56,76 66,78"
			fill="none"
			stroke="#f6c94c"
			stroke-width="4"
			stroke-linecap="round"
		/>
		<path
			d="M56,89 Q62,82 68,87"
			fill="none"
			stroke="#ff8f8f"
			stroke-width="3"
			stroke-linecap="round"
		/>
		<ellipse
			cx="55.5"
			cy="77"
			rx="3.4"
			ry="2.1"
			fill="#ffffff"
			opacity="0.9"
			transform="rotate(-30 55.5 77)"
		/>
		<circle cx="64" cy="76.5" r="1.2" fill="#ffffff" opacity="0.8" />

		<path
			d="M79,66.5 Q79.9,70.1 83.5,71 Q79.9,71.9 79,75.5 Q78.1,71.9 74.5,71 Q78.1,70.1 79,66.5 Z"
			fill="#f7c948"
			stroke="#b47a1e"
			stroke-width="1.3"
			stroke-linejoin="round"
		/>
	</svg>
{:else}
	<svg class="batch-scene-art object-size-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
		<rect width="120" height="120" rx="18" fill="#eaf5fb" />
		<circle cx="18" cy="18" r="8" fill="#f9d976" stroke="#e0b44a" stroke-width="2.5" />
		<path d="M0,90 H120 V102 Q120,120 102,120 H18 Q0,120 0,102 Z" fill="#b7e0a6" />

		<!-- wide garden soil bed for scale -->
		<ellipse cx="60" cy="106" rx="46" ry="12" fill="#b07a4e" stroke="#7c5334" stroke-width="2.5" />
		<circle cx="32" cy="108" r="1.8" fill="#8f6038" opacity="0.7" />
		<circle cx="44" cy="114" r="1.5" fill="#8f6038" opacity="0.7" />
		<circle cx="86" cy="112" r="1.6" fill="#8f6038" opacity="0.7" />
		<circle cx="96" cy="104" r="1.5" fill="#8f6038" opacity="0.7" />

		<!-- little mound, seed and sprout -->
		<ellipse cx="60" cy="97" rx="21" ry="6.5" fill="#c08a5c" stroke="#7c5334" stroke-width="2.2" />
		<ellipse
			cx="60"
			cy="93"
			rx="5.2"
			ry="3.8"
			fill="#e3aa62"
			stroke="#6b4423"
			stroke-width="2.2"
			transform="rotate(-18 60 93)"
		/>
		<ellipse cx="58.5" cy="92" rx="1.8" ry="1" fill="#f8d7a6" transform="rotate(-18 58.5 92)" />
		<path
			d="M60,93 Q58,85 62,76"
			fill="none"
			stroke="#3f8a4c"
			stroke-width="3.2"
			stroke-linecap="round"
		/>
		<path
			d="M62,79 Q64,68 74,67 Q76,77 63,81 Z"
			fill="#8fd680"
			stroke="#357a44"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<path
			d="M65,78 Q68,73 71,70"
			fill="none"
			stroke="#4f9a52"
			stroke-width="1.5"
			stroke-linecap="round"
		/>
		<path
			d="M60,86 Q48,83 45,90 Q53,93 60,88 Z"
			fill="#7bc96f"
			stroke="#357a44"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
	</svg>
{/if}
