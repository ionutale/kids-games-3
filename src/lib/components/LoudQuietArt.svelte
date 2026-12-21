<script lang="ts">
	let { scene }: { scene: string } = $props();
</script>

<svg class="batch-scene-art loud-quiet-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
	{#if scene === 'drum'}
		<rect width="120" height="120" rx="18" fill="#ffe2a6" />
		<circle cx="60" cy="66" r="44" fill="#ffd27d" />
		<path d="M60,66 L14,16 L34,4 Z" fill="#ffeab9" opacity="0.75" />
		<path d="M60,66 L106,16 L86,4 Z" fill="#ffeab9" opacity="0.75" />
		<ellipse cx="60" cy="106" rx="34" ry="5.5" fill="#e9bd7c" />

		<!-- loud sound waves -->
		<g class="lq-wave" fill="none" stroke="#2f9db5" stroke-width="4" stroke-linecap="round">
			<path d="M25,60 Q18,72 25,84" />
			<path d="M17,52 Q8,72 17,92" />
			<path d="M9,44 Q-2,72 9,100" />
			<path d="M95,60 Q102,72 95,84" />
			<path d="M103,52 Q112,72 103,92" />
			<path d="M111,44 Q122,72 111,100" />
		</g>

		<!-- drumsticks -->
		<g class="lq-tap">
			<path
				d="M18,22 L47,49"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.5"
				stroke-linecap="round"
			/>
			<path
				d="M18,22 L47,49"
				fill="none"
				stroke="#dfa25c"
				stroke-width="3.4"
				stroke-linecap="round"
			/>
			<path
				d="M102,22 L73,49"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.5"
				stroke-linecap="round"
			/>
			<path
				d="M102,22 L73,49"
				fill="none"
				stroke="#dfa25c"
				stroke-width="3.4"
				stroke-linecap="round"
			/>
			<circle cx="18" cy="22" r="5.2" fill="#eab873" stroke="#4a2c2a" stroke-width="2.5" />
			<circle cx="102" cy="22" r="5.2" fill="#eab873" stroke="#4a2c2a" stroke-width="2.5" />
		</g>

		<!-- drum -->
		<g
			class="lq-bounce"
			stroke="#4a2c2a"
			stroke-width="2.5"
			stroke-linejoin="round"
			stroke-linecap="round"
		>
			<ellipse cx="60" cy="88" rx="28" ry="11" fill="#e8a93a" />
			<path d="M34,58 V86 A26,10 0 0 0 86,86 V58 Z" fill="#e2574c" />
			<path d="M40,67 V83" fill="none" stroke="#ff9a8a" stroke-width="4" opacity="0.75" />
			<path
				d="M34,67 L43,77 L52,67 L60,77 L68,67 L77,77 L86,67"
				fill="none"
				stroke="#ffe3a6"
				stroke-width="4.5"
			/>
			<ellipse cx="60" cy="58" rx="28" ry="11" fill="#e8a93a" />
			<ellipse cx="60" cy="57.5" rx="22.5" ry="8" fill="#fff4dc" stroke-width="2.2" />
			<ellipse cx="60" cy="57.5" rx="16" ry="5" fill="none" stroke="#e7cfa0" stroke-width="1.8" />
		</g>

		<polygon
			class="lq-spark"
			points="60,28 62.2,32.8 67,35 62.2,37.2 60,42 57.8,37.2 53,35 57.8,32.8"
			fill="#fff4dc"
			stroke="#e8a93a"
			stroke-width="2"
			stroke-linejoin="round"
		/>
		<polygon
			points="11,10 12.6,13.4 16,15 12.6,16.6 11,20 9.4,16.6 6,15 9.4,13.4"
			fill="#fff4dc"
			stroke="#e8a93a"
			stroke-width="1.6"
			stroke-linejoin="round"
		/>
		<polygon
			points="108,9 109.4,12.1 112.5,13.5 109.4,14.9 108,18 106.6,14.9 103.5,13.5 106.6,12.1"
			fill="#ff9a8a"
			stroke="#e2574c"
			stroke-width="1.6"
			stroke-linejoin="round"
		/>
	{:else if scene === 'siren'}
		<rect width="120" height="120" rx="18" fill="#b3e2f8" />
		<circle cx="60" cy="60" r="46" fill="#d4effc" />
		<circle cx="60" cy="60" r="34" fill="#e8f7fe" opacity="0.8" />
		<ellipse cx="60" cy="106" rx="34" ry="5.5" fill="#8fc6de" />

		<!-- big siren sound waves -->
		<g class="lq-wave" fill="none" stroke="#ff8a3d" stroke-width="4.5" stroke-linecap="round">
			<path d="M28,50 Q16,64 28,78" />
			<path d="M20,42 Q4,64 20,86" />
			<path d="M12,34 Q-8,64 12,94" />
			<path d="M92,50 Q104,64 92,78" />
			<path d="M100,42 Q116,64 100,86" />
			<path d="M108,34 Q128,64 108,94" />
		</g>

		<!-- alarm flash rays -->
		<g class="lq-flash" fill="none" stroke="#ffc53d" stroke-width="4" stroke-linecap="round">
			<path d="M60,32 V22" />
			<path d="M40,38 L32,30" />
			<path d="M80,38 L88,30" />
			<path d="M29,54 H18" />
			<path d="M91,54 H102" />
		</g>

		<!-- base -->
		<path
			d="M40,90 H80 L86,103 H34 Z"
			fill="#96abbd"
			stroke="#4a3d52"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path d="M47,95 H73" fill="none" stroke="#c2d2df" stroke-width="3" stroke-linecap="round" />

		<!-- red dome -->
		<path
			d="M38,86 V66 A22,22 0 0 1 82,66 V86 Z"
			fill="#e8433f"
			stroke="#4a2c2a"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M46,78 A16,16 0 0 1 58,54"
			fill="none"
			stroke="#ff9a93"
			stroke-width="4.5"
			stroke-linecap="round"
		/>
		<ellipse
			cx="69"
			cy="58"
			rx="3.2"
			ry="5.5"
			transform="rotate(30 69 58)"
			fill="#ffc4bf"
			opacity="0.85"
		/>

		<!-- collar -->
		<rect
			x="32"
			y="81"
			width="56"
			height="9"
			rx="4.5"
			fill="#ffd166"
			stroke="#4a2c2a"
			stroke-width="2.5"
		/>
	{:else if scene === 'cheer'}
		<rect width="120" height="120" rx="18" fill="#c9ecd6" />
		<circle cx="60" cy="62" r="46" fill="#e2f6e9" opacity="0.85" />
		<ellipse cx="60" cy="108" rx="46" ry="5" fill="#9ecfb4" opacity="0.8" />

		<!-- cheering girl -->
		<g class="lq-cheer">
			<path
				d="M22,88 Q6,68 6,44"
				fill="none"
				stroke="#45322c"
				stroke-width="9.5"
				stroke-linecap="round"
			/>
			<path
				d="M22,88 Q6,68 6,44"
				fill="none"
				stroke="#f8d0a4"
				stroke-width="5"
				stroke-linecap="round"
			/>
			<circle cx="6" cy="40" r="5.2" fill="#f8d0a4" stroke="#45322c" stroke-width="2.5" />
			<path
				d="M46,88 Q56,62 52,42"
				fill="none"
				stroke="#45322c"
				stroke-width="9.5"
				stroke-linecap="round"
			/>
			<path
				d="M46,88 Q56,62 52,42"
				fill="none"
				stroke="#f8d0a4"
				stroke-width="5"
				stroke-linecap="round"
			/>
			<circle cx="52" cy="37" r="5.2" fill="#f8d0a4" stroke="#45322c" stroke-width="2.5" />

			<rect
				x="30"
				y="71"
				width="8"
				height="11"
				rx="4"
				fill="#f8d0a4"
				stroke="#45322c"
				stroke-width="2.5"
			/>
			<path
				d="M20,104 V91 Q20,81 31,80 L34,85 L37,80 Q48,81 48,91 V104 Z"
				fill="#f08a3e"
				stroke="#45322c"
				stroke-width="2.5"
				stroke-linejoin="round"
			/>
			<path
				d="M21,97 Q34,102 47,97"
				fill="none"
				stroke="#ffd08a"
				stroke-width="3"
				stroke-linecap="round"
			/>
			<circle cx="21" cy="88" r="6.5" fill="#f08a3e" stroke="#45322c" stroke-width="2.5" />
			<circle cx="47" cy="88" r="6.5" fill="#f08a3e" stroke="#45322c" stroke-width="2.5" />

			<circle cx="14" cy="52" r="6.2" fill="#7a4a2b" stroke="#45322c" stroke-width="2.5" />
			<circle cx="54" cy="52" r="6.2" fill="#7a4a2b" stroke="#45322c" stroke-width="2.5" />
			<circle cx="18.5" cy="52.5" r="2" fill="#ffd166" stroke="#45322c" stroke-width="1.5" />
			<circle cx="49.5" cy="52.5" r="2" fill="#ffd166" stroke="#45322c" stroke-width="1.5" />

			<circle cx="34" cy="56" r="17" fill="#f8d0a4" stroke="#45322c" stroke-width="2.5" />
			<path
				d="M17,56 Q16,36 34,36 Q52,36 51,56 Q45,46 34,45 Q23,46 17,56 Z"
				fill="#7a4a2b"
				stroke="#45322c"
				stroke-width="2.5"
				stroke-linejoin="round"
			/>
			<path
				d="M25,55 Q28,51 31,55"
				fill="none"
				stroke="#45322c"
				stroke-width="2.4"
				stroke-linecap="round"
			/>
			<path
				d="M37,55 Q40,51 43,55"
				fill="none"
				stroke="#45322c"
				stroke-width="2.4"
				stroke-linecap="round"
			/>
			<circle cx="24" cy="62" r="3.5" fill="#f29b9b" opacity="0.75" />
			<circle cx="44" cy="62" r="3.5" fill="#f29b9b" opacity="0.75" />
			<ellipse
				cx="34"
				cy="66"
				rx="6.2"
				ry="6.8"
				fill="#a83a3a"
				stroke="#45322c"
				stroke-width="2.2"
			/>
			<ellipse cx="34" cy="70.4" rx="3.7" ry="2.3" fill="#f07a7a" />
		</g>

		<!-- cheering boy -->
		<g class="lq-cheer">
			<path
				d="M74,88 Q66,62 68,42"
				fill="none"
				stroke="#45322c"
				stroke-width="9.5"
				stroke-linecap="round"
			/>
			<path
				d="M74,88 Q66,62 68,42"
				fill="none"
				stroke="#f8d0a4"
				stroke-width="5"
				stroke-linecap="round"
			/>
			<circle cx="68" cy="37" r="5.2" fill="#f8d0a4" stroke="#45322c" stroke-width="2.5" />
			<path
				d="M98,88 Q114,68 113,44"
				fill="none"
				stroke="#45322c"
				stroke-width="9.5"
				stroke-linecap="round"
			/>
			<path
				d="M98,88 Q114,68 113,44"
				fill="none"
				stroke="#f8d0a4"
				stroke-width="5"
				stroke-linecap="round"
			/>
			<circle cx="113" cy="40" r="5.2" fill="#f8d0a4" stroke="#45322c" stroke-width="2.5" />

			<rect
				x="82"
				y="71"
				width="8"
				height="11"
				rx="4"
				fill="#f8d0a4"
				stroke="#45322c"
				stroke-width="2.5"
			/>
			<path
				d="M72,104 V91 Q72,81 83,80 L86,85 L89,80 Q100,81 100,91 V104 Z"
				fill="#3f8fc0"
				stroke="#45322c"
				stroke-width="2.5"
				stroke-linejoin="round"
			/>
			<path
				d="M73,97 Q86,102 99,97"
				fill="none"
				stroke="#a9d8f0"
				stroke-width="3"
				stroke-linecap="round"
			/>
			<circle cx="73" cy="88" r="6.5" fill="#3f8fc0" stroke="#45322c" stroke-width="2.5" />
			<circle cx="99" cy="88" r="6.5" fill="#3f8fc0" stroke="#45322c" stroke-width="2.5" />

			<circle cx="86" cy="55" r="17.8" fill="#3f2a2a" stroke="#45322c" stroke-width="2.5" />
			<circle cx="86" cy="57" r="17" fill="#f8d0a4" stroke="#45322c" stroke-width="2.5" />
			<path
				d="M69,48 Q69,32 86,32 Q103,32 103,48 Z"
				fill="#e8604c"
				stroke="#45322c"
				stroke-width="2.5"
				stroke-linejoin="round"
			/>
			<path
				d="M69,47 H105 Q109,48 108,52 Q107,54.5 103,54.5 H70 Q67,52 69,47 Z"
				fill="#c94b3a"
				stroke="#45322c"
				stroke-width="2.5"
				stroke-linejoin="round"
			/>
			<circle cx="86" cy="31" r="2.8" fill="#ffd166" stroke="#45322c" stroke-width="1.8" />
			<path
				d="M74.5,59 Q78,55 81.5,59"
				fill="none"
				stroke="#45322c"
				stroke-width="2.4"
				stroke-linecap="round"
			/>
			<path
				d="M90.5,59 Q94,55 97.5,59"
				fill="none"
				stroke="#45322c"
				stroke-width="2.4"
				stroke-linecap="round"
			/>
			<circle cx="75.5" cy="65.5" r="3.3" fill="#f29b9b" opacity="0.75" />
			<circle cx="96.5" cy="65.5" r="3.3" fill="#f29b9b" opacity="0.75" />
			<ellipse
				cx="86"
				cy="67.5"
				rx="5.8"
				ry="6.2"
				fill="#a83a3a"
				stroke="#45322c"
				stroke-width="2.2"
			/>
			<ellipse cx="86" cy="71.6" rx="3.5" ry="2.1" fill="#f07a7a" />
		</g>

		<!-- cheer sound lines -->
		<g class="lq-wave" fill="none" stroke="#f08a3e" stroke-width="3.2" stroke-linecap="round">
			<path d="M60,35 V27" />
			<path d="M53,37 L48,30" />
			<path d="M67,37 L72,30" />
		</g>

		<!-- confetti -->
		<g class="lq-confetti">
			<circle cx="12" cy="24" r="3" fill="#e8604c" />
			<circle cx="27" cy="10" r="2.6" fill="#ffd166" />
			<polygon
				points="38,17 44,9 46,18"
				fill="#3fa7bd"
				stroke="#2f8799"
				stroke-width="1.5"
				stroke-linejoin="round"
			/>
			<circle cx="41" cy="24" r="2.2" fill="#9a86c8" />
			<polygon
				points="73,15 80,16 75,22"
				fill="#ffd166"
				stroke="#e0a93a"
				stroke-width="1.5"
				stroke-linejoin="round"
			/>
			<circle cx="99" cy="11" r="2.6" fill="#3fa7bd" />
			<circle cx="110" cy="25" r="3" fill="#9a86c8" />
			<polygon
				points="10,42 15,37 17,43"
				fill="#ffd166"
				stroke="#e0a93a"
				stroke-width="1.4"
				stroke-linejoin="round"
			/>
			<circle cx="111" cy="76" r="2.8" fill="#e8604c" />
			<circle cx="9" cy="92" r="2.6" fill="#3fa7bd" />
			<circle cx="112" cy="96" r="2.6" fill="#ffd166" />
		</g>
		<path
			d="M55,6 Q61,12 67,6"
			fill="none"
			stroke="#e8604c"
			stroke-width="2.6"
			stroke-linecap="round"
		/>
		<path
			d="M94,18 q4,5 8,0 q3,-4 6,1"
			fill="none"
			stroke="#9a86c8"
			stroke-width="2.4"
			stroke-linecap="round"
		/>
	{:else if scene === 'whisper'}
		<rect width="120" height="120" rx="18" fill="#dbe7f6" />
		<circle cx="60" cy="58" r="44" fill="#ecf3fb" />
		<ellipse cx="60" cy="112" rx="48" ry="7" fill="#c5d8ec" />

		<!-- hair behind -->
		<path
			d="M36,62 Q33,32 60,31 Q87,32 84,62 Q86,76 74,79 L46,79 Q34,76 36,62 Z"
			fill="#8a5a44"
			stroke="#3d3a55"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<rect
			x="51"
			y="72"
			width="18"
			height="16"
			rx="8"
			fill="#f8d2aa"
			stroke="#3d3a55"
			stroke-width="2.5"
		/>
		<path
			d="M25,117 Q21,94 44,88 L76,88 Q99,94 95,117 Z"
			fill="#7fb7d9"
			stroke="#3d3a55"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M48,91 Q60,101 72,91"
			fill="none"
			stroke="#3d3a55"
			stroke-width="2.2"
			stroke-linecap="round"
		/>

		<!-- face -->
		<ellipse cx="60" cy="57" rx="18.5" ry="20" fill="#f8d2aa" stroke="#3d3a55" stroke-width="2.5" />
		<path
			d="M41,56 Q41,36 60,36 Q79,36 79,56 Q73,47 65,45 Q59,51 51,47 Q45,50 41,56 Z"
			fill="#8a5a44"
			stroke="#3d3a55"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M46,49 Q50,46.5 54,48.5"
			fill="none"
			stroke="#3d3a55"
			stroke-width="2"
			stroke-linecap="round"
		/>
		<path
			d="M66,48.5 Q70,46.5 74,49"
			fill="none"
			stroke="#3d3a55"
			stroke-width="2"
			stroke-linecap="round"
		/>
		<circle cx="50" cy="56" r="2.4" fill="#3d3a55" />
		<circle cx="70" cy="56" r="2.4" fill="#3d3a55" />
		<circle cx="50.8" cy="55.2" r="0.8" fill="#fff" />
		<circle cx="70.8" cy="55.2" r="0.8" fill="#fff" />
		<circle cx="44" cy="65" r="3.8" fill="#f4a6a6" opacity="0.75" />
		<circle cx="76" cy="65" r="3.8" fill="#f4a6a6" opacity="0.75" />
		<path
			d="M58,60.5 Q60,63 62,60.5"
			fill="none"
			stroke="#3d3a55"
			stroke-width="2"
			stroke-linecap="round"
		/>
		<path
			d="M53,69 Q60,75 67,69"
			fill="none"
			stroke="#3d3a55"
			stroke-width="2.4"
			stroke-linecap="round"
		/>

		<!-- raised hand: finger to lips -->
		<path
			d="M88,112 Q78,96 68,88"
			fill="none"
			stroke="#3d3a55"
			stroke-width="12"
			stroke-linecap="round"
		/>
		<path
			d="M88,112 Q78,96 68,88"
			fill="none"
			stroke="#f8d2aa"
			stroke-width="7"
			stroke-linecap="round"
		/>
		<path
			d="M78,118 Q80,108 90,108 Q98,108 98,118 Z"
			fill="#7fb7d9"
			stroke="#3d3a55"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<rect
			x="56.5"
			y="62.5"
			width="7"
			height="23"
			rx="3.5"
			fill="#f8d2aa"
			stroke="#3d3a55"
			stroke-width="2.5"
		/>
		<ellipse cx="64.5" cy="84" rx="9" ry="8.5" fill="#f8d2aa" stroke="#3d3a55" stroke-width="2.5" />
		<circle cx="72" cy="80.5" r="3.8" fill="#f8d2aa" stroke="#3d3a55" stroke-width="2.2" />

		<!-- tiny whisper lines -->
		<g class="lq-whisper" fill="none" stroke="#6f93bd" stroke-width="2.4" stroke-linecap="round">
			<path d="M89,68 Q93,65.5 96,67.5" />
			<path d="M92,75 Q97,72 102,74" />
			<path d="M93,61 Q98,58 103,60" />
		</g>
		<circle cx="26" cy="34" r="1.6" fill="#fff" opacity="0.8" />
		<circle cx="99" cy="42" r="1.4" fill="#fff" opacity="0.8" />
	{:else if scene === 'library'}
		<rect width="120" height="120" rx="18" fill="#e8eff4" />
		<path d="M0,96 H120 V102 Q120,120 102,120 H18 Q0,120 0,102 Z" fill="#d9c8b0" />

		<g class="lq-motes" fill="#fff" opacity="0.75">
			<circle cx="30" cy="15" r="1.6" />
			<circle cx="64" cy="28" r="1.3" />
			<circle cx="111" cy="66" r="1.5" />
		</g>

		<!-- framed picture -->
		<rect
			x="76"
			y="16"
			width="28"
			height="24"
			rx="3"
			fill="#c79a6b"
			stroke="#4a3a34"
			stroke-width="2.5"
		/>
		<rect x="80" y="20" width="20" height="16" rx="1.5" fill="#dcecf6" />
		<polygon
			points="90,23 91.8,27 96,27.4 92.8,30.2 93.8,34.4 90,32.2 86.2,34.4 87.2,30.2 84,27.4 88.2,27"
			fill="#f2b84b"
			stroke="#d99a2e"
			stroke-width="1.2"
			stroke-linejoin="round"
		/>

		<!-- bookshelf -->
		<rect
			x="10"
			y="24"
			width="46"
			height="72"
			rx="4"
			fill="#c79a6b"
			stroke="#4a3a34"
			stroke-width="2.5"
		/>
		<rect x="14" y="28" width="38" height="29" fill="#7a5a40" />
		<rect
			x="16"
			y="35"
			width="7"
			height="22"
			rx="1.5"
			fill="#e07060"
			stroke="#4a3a34"
			stroke-width="1.8"
		/>
		<rect
			x="24"
			y="31"
			width="6.5"
			height="26"
			rx="1.5"
			fill="#3f9fb5"
			stroke="#4a3a34"
			stroke-width="1.8"
		/>
		<rect
			x="31.5"
			y="37"
			width="8"
			height="20"
			rx="1.5"
			fill="#f2b84b"
			stroke="#4a3a34"
			stroke-width="1.8"
		/>
		<rect
			x="40.5"
			y="33"
			width="6.5"
			height="24"
			rx="1.5"
			fill="#9a86c8"
			stroke="#4a3a34"
			stroke-width="1.8"
		/>
		<path
			d="M16,39 H23 M24,35 H30.5 M31.5,41 H39.5 M40.5,37 H47"
			fill="none"
			stroke="#fff"
			stroke-width="1.6"
			stroke-linecap="round"
			opacity="0.55"
		/>
		<rect x="14" y="57" width="38" height="5" fill="#b58556" stroke="#4a3a34" stroke-width="2" />
		<rect x="14" y="62" width="38" height="28" fill="#7a5a40" />
		<rect
			x="16"
			y="67"
			width="8"
			height="23"
			rx="1.5"
			fill="#6fae6a"
			stroke="#4a3a34"
			stroke-width="1.8"
		/>
		<rect
			x="25"
			y="71"
			width="6.5"
			height="19"
			rx="1.5"
			fill="#e07060"
			stroke="#4a3a34"
			stroke-width="1.8"
		/>
		<rect
			x="33"
			y="83"
			width="17"
			height="6.5"
			rx="1.5"
			fill="#f2b84b"
			stroke="#4a3a34"
			stroke-width="1.8"
		/>
		<rect
			x="34.5"
			y="76.5"
			width="14.5"
			height="6.5"
			rx="1.5"
			fill="#3f9fb5"
			stroke="#4a3a34"
			stroke-width="1.8"
		/>
		<rect
			x="36"
			y="70"
			width="11.5"
			height="6.5"
			rx="1.5"
			fill="#e07060"
			stroke="#4a3a34"
			stroke-width="1.8"
		/>

		<!-- book pile on the floor -->
		<rect
			x="13"
			y="103"
			width="26"
			height="6"
			rx="2"
			fill="#3f9fb5"
			stroke="#4a3a34"
			stroke-width="2"
		/>
		<rect
			x="16"
			y="97.5"
			width="21"
			height="6"
			rx="2"
			fill="#e07060"
			stroke="#4a3a34"
			stroke-width="2"
		/>

		<!-- rug -->
		<ellipse cx="82" cy="106" rx="31" ry="6.5" fill="#b7d3c7" stroke="#8fb5a4" stroke-width="1.8" />

		<!-- seated child reading quietly -->
		<g class="lq-breathe">
			<path
				d="M72,95 Q62,97 60,103 Q61,108 74,106 L90,106 Q103,109 102,103 Q100,97 92,95 Z"
				fill="#5c7fae"
				stroke="#3d3a55"
				stroke-width="2.5"
				stroke-linejoin="round"
			/>
			<circle cx="62" cy="102" r="4" fill="#f2b84b" stroke="#3d3a55" stroke-width="2.2" />
			<circle cx="100" cy="102" r="4" fill="#f2b84b" stroke="#3d3a55" stroke-width="2.2" />
			<rect
				x="78.5"
				y="75"
				width="7"
				height="12"
				rx="3.5"
				fill="#f8d2aa"
				stroke="#3d3a55"
				stroke-width="2.5"
			/>
			<path
				d="M70,98 Q69,84 82,84 Q95,84 94,98 Q88,102 82,102 Q76,102 70,98 Z"
				fill="#f2a65a"
				stroke="#3d3a55"
				stroke-width="2.5"
				stroke-linejoin="round"
			/>
			<circle cx="82" cy="50.5" r="5.2" fill="#6b4636" stroke="#3d3a55" stroke-width="2.5" />
			<ellipse
				cx="82"
				cy="66"
				rx="13.5"
				ry="14"
				fill="#f8d2aa"
				stroke="#3d3a55"
				stroke-width="2.5"
			/>
			<path
				d="M68.5,68 Q67.5,51.5 82,51.5 Q96.5,51.5 95.5,68 Q92,60 84,59 Q75,60 68.5,68 Z"
				fill="#6b4636"
				stroke="#3d3a55"
				stroke-width="2.5"
				stroke-linejoin="round"
			/>
			<path
				d="M75.5,67.5 Q78,70 80.5,67.5"
				fill="none"
				stroke="#3d3a55"
				stroke-width="2.2"
				stroke-linecap="round"
			/>
			<path
				d="M83.5,67.5 Q86,70 88.5,67.5"
				fill="none"
				stroke="#3d3a55"
				stroke-width="2.2"
				stroke-linecap="round"
			/>
			<circle cx="73" cy="72" r="2.6" fill="#f4a6a6" opacity="0.75" />
			<circle cx="91" cy="72" r="2.6" fill="#f4a6a6" opacity="0.75" />
			<path
				d="M79.5,73.5 Q82,76 84.5,73.5"
				fill="none"
				stroke="#3d3a55"
				stroke-width="2.2"
				stroke-linecap="round"
			/>

			<!-- arms -->
			<path
				d="M72,90 Q68,92 66,95"
				fill="none"
				stroke="#3d3a55"
				stroke-width="7.5"
				stroke-linecap="round"
			/>
			<path
				d="M72,90 Q68,92 66,95"
				fill="none"
				stroke="#f8d2aa"
				stroke-width="4.2"
				stroke-linecap="round"
			/>
			<circle cx="73" cy="89" r="5" fill="#f2a65a" stroke="#3d3a55" stroke-width="2.2" />
			<path
				d="M92,90 Q96,92 98,95"
				fill="none"
				stroke="#3d3a55"
				stroke-width="7.5"
				stroke-linecap="round"
			/>
			<path
				d="M92,90 Q96,92 98,95"
				fill="none"
				stroke="#f8d2aa"
				stroke-width="4.2"
				stroke-linecap="round"
			/>
			<circle cx="91" cy="89" r="5" fill="#f2a65a" stroke="#3d3a55" stroke-width="2.2" />

			<!-- open book -->
			<polygon
				points="62,88 82,92 102,88 102,99 82,104 62,99"
				fill="#e07060"
				stroke="#3d3a55"
				stroke-width="2.5"
				stroke-linejoin="round"
			/>
			<polygon
				points="64,89 82,93 82,103 64,98"
				fill="#fff8e8"
				stroke="#3d3a55"
				stroke-width="2.2"
				stroke-linejoin="round"
			/>
			<polygon
				points="82,93 100,89 100,98 82,103"
				fill="#fffdf5"
				stroke="#3d3a55"
				stroke-width="2.2"
				stroke-linejoin="round"
			/>
			<path d="M82,93 V103" fill="none" stroke="#3d3a55" stroke-width="2.2" />
			<path
				d="M67,92.5 L79,95.2 M67,95.5 L79,98.2 M85,95.2 L97,92.5 M85,98.2 L97,95.5"
				fill="none"
				stroke="#cbb89a"
				stroke-width="1.6"
				stroke-linecap="round"
			/>
			<circle cx="64" cy="95" r="4" fill="#f8d2aa" stroke="#3d3a55" stroke-width="2.2" />
			<circle cx="100" cy="95" r="4" fill="#f8d2aa" stroke="#3d3a55" stroke-width="2.2" />
		</g>
	{:else if scene === 'sleep'}
		<rect width="120" height="120" rx="18" fill="#2f3d68" />
		<path d="M0,107 H120 V102 Q120,120 102,120 H18 Q0,120 0,102 Z" fill="#283663" />

		<!-- crescent moon -->
		<circle cx="93" cy="25" r="19" fill="#ffe9a8" opacity="0.16" />
		<circle cx="93" cy="25" r="12" fill="#ffe9a8" />
		<circle cx="98.5" cy="21" r="10" fill="#2f3d68" />

		<!-- stars -->
		<g class="lq-twinkle" fill="#ffe9a8">
			<polygon points="20,16 21.6,20.4 26,22 21.6,23.6 20,28 18.4,23.6 14,22 18.4,20.4" />
			<polygon points="44,10 45.2,13.3 48.5,14.5 45.2,15.7 44,19 42.8,15.7 39.5,14.5 42.8,13.3" />
			<polygon points="68,22 69.2,25.3 72.5,26.5 69.2,27.7 68,31 66.8,27.7 63.5,26.5 66.8,25.3" />
			<circle cx="12" cy="44" r="1.8" />
			<circle cx="32" cy="36" r="1.5" />
			<circle cx="54" cy="32" r="1.6" />
			<circle cx="110" cy="46" r="1.8" />
			<circle cx="76" cy="44" r="1.4" />
			<circle cx="22" cy="54" r="1.3" />
		</g>

		<!-- bed -->
		<ellipse cx="60" cy="114" rx="50" ry="5" fill="#1f294d" />
		<rect
			x="6"
			y="68"
			width="11"
			height="46"
			rx="5"
			fill="#8a5a44"
			stroke="#2a2238"
			stroke-width="2.5"
		/>
		<circle cx="11.5" cy="66" r="5" fill="#b97c4e" stroke="#2a2238" stroke-width="2.5" />
		<rect
			x="103"
			y="84"
			width="11"
			height="30"
			rx="5"
			fill="#8a5a44"
			stroke="#2a2238"
			stroke-width="2.5"
		/>
		<circle cx="108.5" cy="82" r="4.5" fill="#b97c4e" stroke="#2a2238" stroke-width="2.5" />
		<rect
			x="12"
			y="101"
			width="96"
			height="9"
			rx="4"
			fill="#8a5a44"
			stroke="#2a2238"
			stroke-width="2.5"
		/>
		<rect
			x="14"
			y="89"
			width="88"
			height="14"
			rx="6"
			fill="#f4eddc"
			stroke="#2a2238"
			stroke-width="2.5"
		/>
		<rect
			x="16"
			y="78"
			width="38"
			height="19"
			rx="9.5"
			fill="#fff6e6"
			stroke="#2a2238"
			stroke-width="2.5"
		/>
		<path
			d="M25,85 Q33,88.5 41,85"
			fill="none"
			stroke="#dcc9a8"
			stroke-width="2"
			stroke-linecap="round"
		/>

		<!-- sleeping child -->
		<circle cx="46.5" cy="85" r="3.2" fill="#f8d2aa" stroke="#2a2238" stroke-width="2.2" />
		<circle cx="33" cy="83" r="13.5" fill="#f8d2aa" stroke="#2a2238" stroke-width="2.5" />
		<path
			d="M20,82 Q19,67 33,67 Q47,67 46,82 Q41,73 33,73 Q25,73 20,82 Z"
			fill="#6b4636"
			stroke="#2a2238"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M25.5,84 Q28.5,87 31.5,84"
			fill="none"
			stroke="#2a2238"
			stroke-width="2.2"
			stroke-linecap="round"
		/>
		<path
			d="M34.5,84 Q37.5,87 40.5,84"
			fill="none"
			stroke="#2a2238"
			stroke-width="2.2"
			stroke-linecap="round"
		/>
		<circle cx="24.5" cy="89.5" r="2.6" fill="#f4a6a6" opacity="0.75" />
		<circle cx="41.5" cy="89.5" r="2.6" fill="#f4a6a6" opacity="0.75" />
		<path
			d="M30.5,90.5 Q33,93 35.5,90.5"
			fill="none"
			stroke="#2a2238"
			stroke-width="2.2"
			stroke-linecap="round"
		/>

		<!-- blanket -->
		<path
			d="M46,103 V89 Q46,84 51,84 H98 Q103,84 103,89 V103 Z"
			fill="#6f9fd8"
			stroke="#2a2238"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M46,93 V89 Q46,84 51,84 H98 Q103,84 103,89 V93 Z"
			fill="#a9d3ee"
			stroke="#2a2238"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<circle cx="53" cy="98" r="1.7" fill="#dcecf8" />
		<circle cx="62" cy="97" r="1.7" fill="#dcecf8" />
		<circle cx="70" cy="99" r="1.7" fill="#dcecf8" />

		<!-- teddy bear -->
		<g class="lq-sleep" stroke="#2a2238" stroke-linejoin="round">
			<ellipse cx="83" cy="89" rx="3.2" ry="5" fill="#c98a55" stroke-width="2.2" />
			<ellipse cx="101" cy="89" rx="3.2" ry="5" fill="#c98a55" stroke-width="2.2" />
			<ellipse cx="92" cy="90" rx="9.5" ry="10" fill="#c98a55" stroke-width="2.5" />
			<ellipse cx="92" cy="91" rx="5" ry="5.5" fill="#ecd0ab" stroke="none" />
			<ellipse cx="86" cy="99" rx="4.5" ry="3.5" fill="#c98a55" stroke-width="2.2" />
			<ellipse cx="98" cy="99" rx="4.5" ry="3.5" fill="#c98a55" stroke-width="2.2" />
			<circle cx="85" cy="69" r="4" fill="#c98a55" stroke-width="2.2" />
			<circle cx="99" cy="69" r="4" fill="#c98a55" stroke-width="2.2" />
			<circle cx="85" cy="69" r="1.8" fill="#e8b07a" stroke="none" />
			<circle cx="99" cy="69" r="1.8" fill="#e8b07a" stroke="none" />
			<circle cx="92" cy="75" r="8.5" fill="#c98a55" stroke-width="2.5" />
			<ellipse cx="92" cy="78" rx="4.2" ry="3.2" fill="#f2d3ad" stroke="none" />
			<ellipse cx="92" cy="76.8" rx="1.5" ry="1.1" fill="#2a2238" stroke="none" />
			<path
				d="M86.5,74.5 Q88,76.3 89.5,74.5"
				fill="none"
				stroke-width="1.8"
				stroke-linecap="round"
			/>
			<path
				d="M94.5,74.5 Q96,76.3 97.5,74.5"
				fill="none"
				stroke-width="1.8"
				stroke-linecap="round"
			/>
		</g>
	{/if}
</svg>

<style>
	.loud-quiet-art .lq-bounce {
		animation: lq-bounce 0.9s ease-in-out infinite;
	}
	.loud-quiet-art .lq-tap {
		animation: lq-tap 0.9s ease-in-out infinite;
	}
	.loud-quiet-art .lq-wave {
		animation: lq-wave 1s ease-in-out infinite;
	}
	.loud-quiet-art .lq-flash {
		animation: lq-flash 0.8s ease-in-out infinite;
	}
	.loud-quiet-art .lq-spark {
		transform-box: fill-box;
		transform-origin: center;
		animation: lq-spark 0.9s ease-in-out infinite;
	}
	.loud-quiet-art .lq-cheer {
		animation: lq-cheer 1s ease-in-out infinite;
	}
	.loud-quiet-art .lq-cheer:nth-of-type(2) {
		animation-delay: 0.18s;
	}
	.loud-quiet-art .lq-whisper {
		animation: lq-whisper 2.6s ease-in-out infinite;
	}
	.loud-quiet-art .lq-motes {
		animation: lq-twinkle 3s ease-in-out infinite;
	}
	.loud-quiet-art .lq-breathe {
		animation: lq-breathe 3.2s ease-in-out infinite;
	}
	.loud-quiet-art .lq-twinkle {
		animation: lq-twinkle 3s ease-in-out infinite;
	}
	.loud-quiet-art .lq-sleep {
		animation: lq-breathe 3.2s ease-in-out infinite;
	}
	@keyframes lq-bounce {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-2.2px);
		}
	}
	@keyframes lq-tap {
		0%,
		100% {
			transform: translateY(0) rotate(0deg);
		}
		50% {
			transform: translateY(-2px) rotate(1.2deg);
		}
	}
	@keyframes lq-wave {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.45;
		}
	}
	@keyframes lq-flash {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.35;
		}
	}
	@keyframes lq-spark {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(0.75);
		}
	}
	@keyframes lq-cheer {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-2.5px);
		}
	}
	@keyframes lq-whisper {
		0%,
		100% {
			opacity: 0.4;
		}
		50% {
			opacity: 1;
		}
	}
	@keyframes lq-twinkle {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.5;
		}
	}
	@keyframes lq-breathe {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-1px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.loud-quiet-art * {
			animation: none !important;
		}
	}
</style>
