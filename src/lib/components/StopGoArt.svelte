<script lang="ts">
	let { scene }: { scene: string } = $props();
</script>

<svg class="batch-scene-art stop-go-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
	{#if scene === 'red-light'}
		<rect width="120" height="120" rx="18" fill="#e1eef3" />
		<path
			d="M13,30 Q13,24 19,24 Q22,18 29,20 Q35,20 36,26 Q40,27 39,30 Z"
			fill="#f8fcfd"
			opacity="0.92"
		/>
		<path
			d="M82,24 Q82,19 87,19 Q89,14 95,16 Q100,16 101,21 Q104,22 103,24 Z"
			fill="#f8fcfd"
			opacity="0.8"
		/>
		<rect x="8" y="104" width="104" height="7" rx="3.5" fill="#d6c8ad" />
		<rect
			x="55"
			y="72"
			width="10"
			height="34"
			rx="3"
			fill="#565a68"
			stroke="#3a3d49"
			stroke-width="2.5"
		/>
		<rect
			x="45"
			y="102"
			width="30"
			height="8"
			rx="4"
			fill="#464a57"
			stroke="#2f313b"
			stroke-width="2.5"
		/>
		<rect
			x="50"
			y="4"
			width="20"
			height="9"
			rx="3"
			fill="#3c3f4b"
			stroke="#2c2e38"
			stroke-width="2.5"
		/>
		<rect
			x="38"
			y="10"
			width="44"
			height="72"
			rx="12"
			fill="#4a4e5c"
			stroke="#2c2e38"
			stroke-width="3"
		/>
		<rect x="43.5" y="15.5" width="33" height="61" rx="7" fill="#343744" />
		<path
			d="M43,20 Q44,14 52,13"
			stroke="#6b7080"
			stroke-width="2.2"
			stroke-linecap="round"
			fill="none"
		/>
		<g class="glow">
			<circle cx="60" cy="27" r="17" fill="#ff5a4a" opacity="0.28" />
			<circle cx="60" cy="27" r="13" fill="#ff7a5c" opacity="0.42" />
		</g>
		<circle cx="60" cy="27" r="10" fill="#ff5146" stroke="#b82e2a" stroke-width="2.2" />
		<ellipse
			cx="56.3"
			cy="23.3"
			rx="3.2"
			ry="2.1"
			fill="#ffd9d2"
			transform="rotate(-35 56.3 23.3)"
		/>
		<circle cx="60" cy="46" r="10" fill="#7c6b38" stroke="#5c4f29" stroke-width="2" />
		<ellipse
			cx="56.3"
			cy="42.3"
			rx="3"
			ry="1.8"
			fill="#9a874a"
			opacity="0.8"
			transform="rotate(-35 56.3 42.3)"
		/>
		<circle cx="60" cy="65" r="10" fill="#3f5d4e" stroke="#2c4438" stroke-width="2" />
		<ellipse
			cx="56.3"
			cy="61.3"
			rx="3"
			ry="1.8"
			fill="#557866"
			opacity="0.8"
			transform="rotate(-35 56.3 61.3)"
		/>
		<path
			d="M33,19 L28.5,15.5 M33,35 L28.5,38.5 M87,19 L91.5,15.5 M87,35 L91.5,38.5"
			stroke="#ff6a55"
			stroke-width="2.4"
			stroke-linecap="round"
			fill="none"
		/>
	{:else if scene === 'green-light'}
		<rect width="120" height="120" rx="18" fill="#e1eef3" />
		<path
			d="M13,30 Q13,24 19,24 Q22,18 29,20 Q35,20 36,26 Q40,27 39,30 Z"
			fill="#f8fcfd"
			opacity="0.92"
		/>
		<path
			d="M82,24 Q82,19 87,19 Q89,14 95,16 Q100,16 101,21 Q104,22 103,24 Z"
			fill="#f8fcfd"
			opacity="0.8"
		/>
		<rect x="8" y="104" width="104" height="7" rx="3.5" fill="#d6c8ad" />
		<rect
			x="55"
			y="72"
			width="10"
			height="34"
			rx="3"
			fill="#565a68"
			stroke="#3a3d49"
			stroke-width="2.5"
		/>
		<rect
			x="45"
			y="102"
			width="30"
			height="8"
			rx="4"
			fill="#464a57"
			stroke="#2f313b"
			stroke-width="2.5"
		/>
		<rect
			x="50"
			y="4"
			width="20"
			height="9"
			rx="3"
			fill="#3c3f4b"
			stroke="#2c2e38"
			stroke-width="2.5"
		/>
		<rect
			x="38"
			y="10"
			width="44"
			height="72"
			rx="12"
			fill="#4a4e5c"
			stroke="#2c2e38"
			stroke-width="3"
		/>
		<rect x="43.5" y="15.5" width="33" height="61" rx="7" fill="#343744" />
		<path
			d="M43,20 Q44,14 52,13"
			stroke="#6b7080"
			stroke-width="2.2"
			stroke-linecap="round"
			fill="none"
		/>
		<circle cx="60" cy="27" r="10" fill="#7a4340" stroke="#5a302e" stroke-width="2" />
		<ellipse
			cx="56.3"
			cy="23.3"
			rx="3"
			ry="1.8"
			fill="#965853"
			opacity="0.8"
			transform="rotate(-35 56.3 23.3)"
		/>
		<circle cx="60" cy="46" r="10" fill="#7c6b38" stroke="#5c4f29" stroke-width="2" />
		<ellipse
			cx="56.3"
			cy="42.3"
			rx="3"
			ry="1.8"
			fill="#9a874a"
			opacity="0.8"
			transform="rotate(-35 56.3 42.3)"
		/>
		<g class="glow">
			<circle cx="60" cy="65" r="17" fill="#4be07c" opacity="0.28" />
			<circle cx="60" cy="65" r="13" fill="#6af092" opacity="0.42" />
		</g>
		<circle cx="60" cy="65" r="10" fill="#49dd78" stroke="#1e8a4c" stroke-width="2.2" />
		<ellipse
			cx="56.3"
			cy="61.3"
			rx="3.2"
			ry="2.1"
			fill="#d9ffe2"
			transform="rotate(-35 56.3 61.3)"
		/>
		<path
			d="M33,57 L28.5,53.5 M33,73 L28.5,76.5 M87,57 L91.5,53.5 M87,73 L91.5,76.5"
			stroke="#49dd78"
			stroke-width="2.4"
			stroke-linecap="round"
			fill="none"
		/>
	{:else if scene === 'hand-stop'}
		<rect width="120" height="120" rx="18" fill="#fbe7c9" />
		<circle cx="60" cy="60" r="46" fill="#f8d9b0" opacity="0.75" />
		<rect x="10" y="105" width="100" height="6" rx="3" fill="#e6c79b" />
		<g>
			<path d="M99,34 V55" stroke="#8a5433" stroke-width="4.5" stroke-linecap="round" />
			<polygon
				points="111.5,28.2 104.2,35.5 93.8,35.5 86.5,28.2 86.5,17.8 93.8,10.5 104.2,10.5 111.5,17.8"
				fill="#e8514a"
				stroke="#4a2c2a"
				stroke-width="2.6"
				stroke-linejoin="round"
			/>
			<polygon
				points="108.2,26.8 102.8,32.2 95.2,32.2 89.8,26.8 89.8,19.2 95.2,13.8 102.8,13.8 108.2,19.2"
				fill="none"
				stroke="#fff4e4"
				stroke-width="2.2"
				stroke-linejoin="round"
			/>
			<path
				d="M92,17.2 Q93.4,15 96,14.4"
				stroke="#ffb3aa"
				stroke-width="2"
				stroke-linecap="round"
				fill="none"
			/>
		</g>
		<path d="M43,84 L32,114 Q31,118 35,118 H85 Q89,118 88,114 L77,84 Z" fill="#ff9640" />
		<path
			d="M72,86 L82,116"
			stroke="#e07a28"
			stroke-width="2.4"
			stroke-linecap="round"
			opacity="0.55"
			fill="none"
		/>
		<path d="M41.2,93.6 L78.6,90 L80.2,96.3 L40,99.8 Z" fill="#fff2d2" />
		<path d="M37,105.5 L80,101.7 L81.8,108.2 L35.2,111.8 Z" fill="#fff2d2" />
		<path
			d="M43,84 L32,114 Q31,118 35,118 H85 Q89,118 88,114 L77,84"
			fill="none"
			stroke="#4a2c2a"
			stroke-width="3"
			stroke-linejoin="round"
			stroke-linecap="round"
		/>
		<path
			d="M47,84 C44,74 41,66 40,60 C39,57 36,56 33,54 L27,50 C23,47 25,41 30,41 C35,41 39,45 42,48 L42,29 A5.5,5.5 0 0 1 53,29 L53,39 L53,28 A5.5,5.5 0 0 1 64,28 L64,41 L64,30 A5.5,5.5 0 0 1 75,30 L75,44 L75,35 A4.5,4.5 0 0 1 84,35 L84,56 C86,64 84,70 80,76 L78,84 Z"
			fill="#f8cb9d"
			stroke="#8a5433"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<ellipse
			cx="71"
			cy="70"
			rx="5.5"
			ry="3.4"
			fill="#ffe0c2"
			opacity="0.7"
			transform="rotate(-18 71 70)"
		/>
		<path
			d="M46,62 Q58,58.5 70,63"
			stroke="#d9986a"
			stroke-width="2"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M35,48 Q38,51 39.5,55"
			stroke="#d9986a"
			stroke-width="2"
			stroke-linecap="round"
			fill="none"
		/>
		<rect
			x="41"
			y="73"
			width="38"
			height="13"
			rx="6"
			fill="#ffd45c"
			stroke="#4a2c2a"
			stroke-width="3"
		/>
		<path d="M46,79.5 H74" stroke="#e9b23c" stroke-width="2" stroke-linecap="round" />
		<path d="M45.5,76.6 H60" stroke="#fff0b0" stroke-width="2" stroke-linecap="round" />
	{:else if scene === 'walk'}
		<rect width="120" height="120" rx="18" fill="#e1eef3" />
		<path
			d="M12,29 Q12,23 18,23 Q21,17 28,19 Q34,19 35,25 Q39,26 38,29 Z"
			fill="#f8fcfd"
			opacity="0.92"
		/>
		<circle cx="100" cy="21" r="13" fill="#fbe3a0" opacity="0.55" />
		<circle cx="100" cy="21" r="9" fill="#f9d67a" stroke="#e2b550" stroke-width="2.5" />
		<path d="M0,86 H120 V102 Q120,120 102,120 H18 Q0,120 0,102 Z" fill="#59606d" />
		<path d="M0,86 H120 V89.5 H0 Z" fill="#6f7785" />
		<rect
			x="56.5"
			y="70"
			width="7"
			height="22"
			rx="2"
			fill="#4a4e5c"
			stroke="#2c2e38"
			stroke-width="2.5"
		/>
		<rect x="38" y="92" width="44" height="5.5" rx="2.2" fill="#fff8ea" />
		<rect x="33" y="100.5" width="54" height="5.5" rx="2.2" fill="#fff8ea" />
		<rect x="28" y="109" width="64" height="5.5" rx="2.2" fill="#fff8ea" />
		<rect
			x="53"
			y="4"
			width="14"
			height="8"
			rx="3"
			fill="#4a4e5c"
			stroke="#2c2e38"
			stroke-width="2.5"
		/>
		<rect
			x="34"
			y="8"
			width="52"
			height="64"
			rx="11"
			fill="#4a4e5c"
			stroke="#2c2e38"
			stroke-width="3"
		/>
		<rect x="38.5" y="12.5" width="43" height="55" rx="7" fill="#2f3340" />
		<rect x="41" y="15" width="38" height="50" rx="5.5" fill="#12382b" />
		<path
			d="M39,20 Q38.5,15 43,13.5"
			stroke="#6d7282"
			stroke-width="2"
			stroke-linecap="round"
			fill="none"
		/>
		<g
			fill="none"
			stroke="#5cf29a"
			stroke-width="10"
			stroke-linecap="round"
			stroke-linejoin="round"
			opacity="0.35"
		>
			<path d="M61,33 L58,44" />
			<path d="M61,35 L68,38 L74,35" />
			<path d="M60,35 L53,38 L48,42" />
			<path d="M58,44 L65.5,49 L69,57" />
			<path d="M58,44 L52,51 L46,55.5" />
		</g>
		<circle cx="63.5" cy="26.5" r="9" fill="#5cf29a" opacity="0.35" />
		<g
			fill="none"
			stroke="#e9fff1"
			stroke-width="5.5"
			stroke-linecap="round"
			stroke-linejoin="round"
		>
			<path d="M61,33 L58,44" />
		</g>
		<g
			fill="none"
			stroke="#e9fff1"
			stroke-width="4.2"
			stroke-linecap="round"
			stroke-linejoin="round"
		>
			<path d="M61,35 L68,38 L74,35" />
			<path d="M60,35 L53,38 L48,42" />
		</g>
		<g
			fill="none"
			stroke="#e9fff1"
			stroke-width="5.2"
			stroke-linecap="round"
			stroke-linejoin="round"
		>
			<path d="M58,44 L65.5,49 L69,57" />
			<path d="M58,44 L52,51 L46,55.5" />
		</g>
		<circle cx="63.5" cy="26.5" r="5" fill="#e9fff1" />
	{:else if scene === 'closed-gate'}
		<rect width="120" height="120" rx="18" fill="#eef3dc" />
		<circle cx="98" cy="23" r="16" fill="#fbe3a0" opacity="0.5" />
		<circle cx="98" cy="23" r="11" fill="#f9d67a" stroke="#e2b550" stroke-width="2.5" />
		<path
			d="M12,29 Q12,23 18,23 Q21,17 28,19 Q34,19 35,25 Q39,26 38,29 Z"
			fill="#fbfdf6"
			opacity="0.92"
		/>
		<path d="M0,88 H120 V102 Q120,120 102,120 H18 Q0,120 0,102 Z" fill="#cfe3b8" />
		<ellipse cx="60" cy="90" rx="26" ry="12" fill="#a9d094" />
		<path d="M48,96 H72 L82,116 H38 Z" fill="#f2e2c2" />
		<path
			d="M48,96 L38,116 M72,96 L82,116"
			stroke="#dcc8a0"
			stroke-width="2"
			fill="none"
			stroke-linecap="round"
		/>
		<rect
			x="0"
			y="60"
			width="26"
			height="6"
			rx="2"
			fill="#d9ab7c"
			stroke="#4a2c2a"
			stroke-width="2.4"
		/>
		<rect
			x="0"
			y="79"
			width="26"
			height="6"
			rx="2"
			fill="#d9ab7c"
			stroke="#4a2c2a"
			stroke-width="2.4"
		/>
		<rect
			x="94"
			y="60"
			width="26"
			height="6"
			rx="2"
			fill="#d9ab7c"
			stroke="#4a2c2a"
			stroke-width="2.4"
		/>
		<rect
			x="94"
			y="79"
			width="26"
			height="6"
			rx="2"
			fill="#d9ab7c"
			stroke="#4a2c2a"
			stroke-width="2.4"
		/>
		<rect
			x="35"
			y="61"
			width="50"
			height="6.5"
			rx="2"
			fill="#c99a66"
			stroke="#4a2c2a"
			stroke-width="2.4"
		/>
		<rect
			x="35"
			y="81"
			width="50"
			height="6.5"
			rx="2"
			fill="#c99a66"
			stroke="#4a2c2a"
			stroke-width="2.4"
		/>
		<path
			d="M36,57.5 L39.3,48.5 L42.6,57.5 V97 H36 Z"
			fill="#f0cfa0"
			stroke="#4a2c2a"
			stroke-width="2.6"
			stroke-linejoin="round"
		/>
		<path
			d="M44.3,57.5 L47.6,48.5 L50.9,57.5 V97 H44.3 Z"
			fill="#f0cfa0"
			stroke="#4a2c2a"
			stroke-width="2.6"
			stroke-linejoin="round"
		/>
		<path
			d="M52.6,57.5 L55.9,48.5 L59.2,57.5 V97 H52.6 Z"
			fill="#f0cfa0"
			stroke="#4a2c2a"
			stroke-width="2.6"
			stroke-linejoin="round"
		/>
		<path
			d="M60.9,57.5 L64.2,48.5 L67.5,57.5 V97 H60.9 Z"
			fill="#f0cfa0"
			stroke="#4a2c2a"
			stroke-width="2.6"
			stroke-linejoin="round"
		/>
		<path
			d="M69.2,57.5 L72.5,48.5 L75.8,57.5 V97 H69.2 Z"
			fill="#f0cfa0"
			stroke="#4a2c2a"
			stroke-width="2.6"
			stroke-linejoin="round"
		/>
		<path
			d="M77.5,57.5 L80.8,48.5 L84.1,57.5 V97 H77.5 Z"
			fill="#f0cfa0"
			stroke="#4a2c2a"
			stroke-width="2.6"
			stroke-linejoin="round"
		/>
		<rect
			x="52.5"
			y="63.5"
			width="15"
			height="6"
			rx="3"
			fill="#bfc6d0"
			stroke="#4a2c2a"
			stroke-width="2.2"
		/>
		<path d="M56,73 V68.5 A4,4 0 0 1 64,68.5 V73" fill="none" stroke="#6f7582" stroke-width="3" />
		<rect
			x="52"
			y="72"
			width="16"
			height="13"
			rx="3.5"
			fill="#f5c84c"
			stroke="#4a2c2a"
			stroke-width="2.6"
		/>
		<circle cx="60" cy="77" r="2" fill="#4a2c2a" />
		<path d="M60,77 V81.5" stroke="#4a2c2a" stroke-width="2" stroke-linecap="round" />
		<path d="M55,75 H57.5" stroke="#fff0b0" stroke-width="2" stroke-linecap="round" />
		<rect
			x="24"
			y="44"
			width="12"
			height="54"
			rx="3"
			fill="#cf9f6c"
			stroke="#4a2c2a"
			stroke-width="3"
		/>
		<rect
			x="84"
			y="44"
			width="12"
			height="54"
			rx="3"
			fill="#cf9f6c"
			stroke="#4a2c2a"
			stroke-width="3"
		/>
		<path
			d="M27.5,51 V91 M87.5,51 V91"
			stroke="#e8c08c"
			stroke-width="2"
			stroke-linecap="round"
			opacity="0.8"
		/>
		<rect
			x="21.5"
			y="39"
			width="17"
			height="8"
			rx="3"
			fill="#e2b888"
			stroke="#4a2c2a"
			stroke-width="2.8"
		/>
		<rect
			x="81.5"
			y="39"
			width="17"
			height="8"
			rx="3"
			fill="#e2b888"
			stroke="#4a2c2a"
			stroke-width="2.8"
		/>
		<g>
			<path d="M12,107 V113" stroke="#6f9f5a" stroke-width="2" stroke-linecap="round" />
			<ellipse cx="19.5" cy="111" rx="4" ry="2" fill="#8fbf7a" />
			<circle cx="12" cy="100.3" r="2.4" fill="#fff8ec" stroke="#d9b98a" stroke-width="1.2" />
			<circle cx="12" cy="104.7" r="2.4" fill="#fff8ec" stroke="#d9b98a" stroke-width="1.2" />
			<circle cx="9.8" cy="102.5" r="2.4" fill="#fff8ec" stroke="#d9b98a" stroke-width="1.2" />
			<circle cx="14.2" cy="102.5" r="2.4" fill="#fff8ec" stroke="#d9b98a" stroke-width="1.2" />
			<circle cx="12" cy="102.5" r="2.2" fill="#f5c84c" />
		</g>
		<g>
			<path d="M108,108 V113" stroke="#6f9f5a" stroke-width="2" stroke-linecap="round" />
			<ellipse cx="101" cy="111" rx="4" ry="2" fill="#8fbf7a" />
			<circle cx="108" cy="101.3" r="2.4" fill="#ffe1e6" stroke="#d9a0ac" stroke-width="1.2" />
			<circle cx="108" cy="105.7" r="2.4" fill="#ffe1e6" stroke="#d9a0ac" stroke-width="1.2" />
			<circle cx="105.8" cy="103.5" r="2.4" fill="#ffe1e6" stroke="#d9a0ac" stroke-width="1.2" />
			<circle cx="110.2" cy="103.5" r="2.4" fill="#ffe1e6" stroke="#d9a0ac" stroke-width="1.2" />
			<circle cx="108" cy="103.5" r="2.2" fill="#f5c84c" />
		</g>
	{:else}
		<rect width="120" height="120" rx="18" fill="#eef3dc" />
		<circle cx="98" cy="23" r="16" fill="#fbe3a0" opacity="0.5" />
		<circle cx="98" cy="23" r="11" fill="#f9d67a" stroke="#e2b550" stroke-width="2.5" />
		<path
			d="M12,29 Q12,23 18,23 Q21,17 28,19 Q34,19 35,25 Q39,26 38,29 Z"
			fill="#fbfdf6"
			opacity="0.92"
		/>
		<path d="M0,88 H120 V102 Q120,120 102,120 H18 Q0,120 0,102 Z" fill="#cfe3b8" />
		<ellipse cx="60" cy="68" rx="25" ry="27" fill="#fdf3c9" opacity="0.75" />
		<ellipse cx="44" cy="88" rx="11" ry="9" fill="#9ccb88" stroke="#669a55" stroke-width="2.4" />
		<ellipse cx="77" cy="88" rx="10" ry="8" fill="#9ccb88" stroke="#669a55" stroke-width="2.4" />
		<path d="M51,90 H69 L92,118 H28 Z" fill="#f6e4bd" />
		<path
			d="M51,90 L28,118 M69,90 L92,118"
			stroke="#e2c898"
			stroke-width="2.2"
			fill="none"
			stroke-linecap="round"
		/>
		<ellipse cx="60" cy="96" rx="6" ry="2.4" fill="#ead6ab" stroke="#cdb383" stroke-width="1.6" />
		<ellipse cx="60" cy="103.5" rx="8" ry="3" fill="#ead6ab" stroke="#cdb383" stroke-width="1.6" />
		<ellipse
			cx="60"
			cy="112"
			rx="10.5"
			ry="3.6"
			fill="#ead6ab"
			stroke="#cdb383"
			stroke-width="1.6"
		/>
		<path d="M48,82 V87" stroke="#6f9f5a" stroke-width="1.8" stroke-linecap="round" />
		<circle cx="48" cy="80.5" r="2" fill="#ffd257" stroke="#d9a93a" stroke-width="0.9" />
		<circle cx="46.3" cy="82" r="1.7" fill="#ffd257" stroke="#d9a93a" stroke-width="0.9" />
		<circle cx="49.7" cy="82" r="1.7" fill="#ffd257" stroke="#d9a93a" stroke-width="0.9" />
		<circle cx="48" cy="81.8" r="1.5" fill="#f08a4a" />
		<path d="M72,78 V83" stroke="#6f9f5a" stroke-width="1.8" stroke-linecap="round" />
		<circle cx="72" cy="76.5" r="2" fill="#ffe1e6" stroke="#d9a0ac" stroke-width="0.9" />
		<circle cx="70.3" cy="78" r="1.7" fill="#ffe1e6" stroke="#d9a0ac" stroke-width="0.9" />
		<circle cx="73.7" cy="78" r="1.7" fill="#ffe1e6" stroke="#d9a0ac" stroke-width="0.9" />
		<circle cx="72" cy="77.8" r="1.5" fill="#f5c84c" />
		<g>
			<ellipse
				cx="71.5"
				cy="59"
				rx="3.6"
				ry="5"
				fill="#f7a8bf"
				stroke="#b05a78"
				stroke-width="1.6"
				transform="rotate(-25 71.5 59)"
			/>
			<ellipse
				cx="78.5"
				cy="59"
				rx="3.6"
				ry="5"
				fill="#f7a8bf"
				stroke="#b05a78"
				stroke-width="1.6"
				transform="rotate(25 78.5 59)"
			/>
			<path d="M75,57 V64" stroke="#4a2c2a" stroke-width="2" stroke-linecap="round" />
		</g>
		<rect
			x="0"
			y="60"
			width="26"
			height="6"
			rx="2"
			fill="#d9ab7c"
			stroke="#4a2c2a"
			stroke-width="2.4"
		/>
		<rect
			x="0"
			y="79"
			width="26"
			height="6"
			rx="2"
			fill="#d9ab7c"
			stroke="#4a2c2a"
			stroke-width="2.4"
		/>
		<rect
			x="94"
			y="60"
			width="26"
			height="6"
			rx="2"
			fill="#d9ab7c"
			stroke="#4a2c2a"
			stroke-width="2.4"
		/>
		<rect
			x="94"
			y="79"
			width="26"
			height="6"
			rx="2"
			fill="#d9ab7c"
			stroke="#4a2c2a"
			stroke-width="2.4"
		/>
		<g>
			<path
				d="M36,56 L8,63 L8,106 L36,97 Z"
				fill="#eec894"
				stroke="#4a2c2a"
				stroke-width="3"
				stroke-linejoin="round"
			/>
			<path
				d="M36,69.1 L8,76.8 M36,85.5 L8,94"
				stroke="#c9965f"
				stroke-width="4"
				stroke-linecap="round"
				fill="none"
			/>
			<path
				d="M26.7,58.3 V100 M17.3,60.7 V103"
				stroke="#4a2c2a"
				stroke-width="2.2"
				stroke-linecap="round"
				fill="none"
			/>
			<path
				d="M32,58.8 L12,64.2"
				stroke="#fbe2ba"
				stroke-width="2"
				stroke-linecap="round"
				fill="none"
				opacity="0.85"
			/>
			<circle cx="35" cy="62" r="2.4" fill="#8a8f9a" stroke="#4a2c2a" stroke-width="1.6" />
			<circle cx="35" cy="91" r="2.4" fill="#8a8f9a" stroke="#4a2c2a" stroke-width="1.6" />
		</g>
		<g transform="translate(120 0) scale(-1 1)">
			<path
				d="M36,56 L8,63 L8,106 L36,97 Z"
				fill="#eec894"
				stroke="#4a2c2a"
				stroke-width="3"
				stroke-linejoin="round"
			/>
			<path
				d="M36,69.1 L8,76.8 M36,85.5 L8,94"
				stroke="#c9965f"
				stroke-width="4"
				stroke-linecap="round"
				fill="none"
			/>
			<path
				d="M26.7,58.3 V100 M17.3,60.7 V103"
				stroke="#4a2c2a"
				stroke-width="2.2"
				stroke-linecap="round"
				fill="none"
			/>
			<path
				d="M32,58.8 L12,64.2"
				stroke="#fbe2ba"
				stroke-width="2"
				stroke-linecap="round"
				fill="none"
				opacity="0.85"
			/>
			<circle cx="35" cy="62" r="2.4" fill="#8a8f9a" stroke="#4a2c2a" stroke-width="1.6" />
			<circle cx="35" cy="91" r="2.4" fill="#8a8f9a" stroke="#4a2c2a" stroke-width="1.6" />
		</g>
		<rect
			x="24"
			y="44"
			width="12"
			height="54"
			rx="3"
			fill="#cf9f6c"
			stroke="#4a2c2a"
			stroke-width="3"
		/>
		<rect
			x="84"
			y="44"
			width="12"
			height="54"
			rx="3"
			fill="#cf9f6c"
			stroke="#4a2c2a"
			stroke-width="3"
		/>
		<path
			d="M27.5,51 V91 M87.5,51 V91"
			stroke="#e8c08c"
			stroke-width="2"
			stroke-linecap="round"
			opacity="0.8"
		/>
		<rect
			x="21.5"
			y="39"
			width="17"
			height="8"
			rx="3"
			fill="#e2b888"
			stroke="#4a2c2a"
			stroke-width="2.8"
		/>
		<rect
			x="81.5"
			y="39"
			width="17"
			height="8"
			rx="3"
			fill="#e2b888"
			stroke="#4a2c2a"
			stroke-width="2.8"
		/>
	{/if}
</svg>

<style>
	.stop-go-art {
		width: 11rem;
		height: 11rem;
		display: block;
		margin: 0.35rem auto;
	}
	.stop-go-art .glow {
		transform-box: fill-box;
		transform-origin: center;
		animation: sg-glow 1.6s ease-in-out infinite;
	}
	@keyframes sg-glow {
		0%,
		100% {
			opacity: 0.75;
			transform: scale(0.9);
		}
		50% {
			opacity: 1;
			transform: scale(1.1);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.stop-go-art .glow {
			animation: none;
		}
	}
</style>
