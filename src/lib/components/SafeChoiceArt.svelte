<script lang="ts">
	import type { SafeScene } from '#lib/safe-choice.js';
	let { scene }: { scene: SafeScene } = $props();
</script>

<svg class="safe-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
	{#if scene === 'crosswalk'}
		<rect width="120" height="120" rx="18" fill="#cfe8f5" />
		<!-- cloud -->
		<g
			transform="translate(4 6) scale(0.85)"
			fill="#fff"
			stroke="#a9c9dc"
			stroke-width="2"
			stroke-linejoin="round"
		>
			<path
				d="M17,24 C12,24 9,21 10,17 C11,13 15,12 18,13 C19,8 25,6 29,9 C32,6 38,7 39,12 C43,12 46,15 45,19 C44,23 41,24 38,24 Z"
			/>
		</g>
		<!-- grass, curb, road -->
		<rect x="0" y="60" width="120" height="23" fill="#a6d98e" />
		<path
			d="M8,77 l2.5,-5.5 l2,5.5 M16,77 l2,-4.5 l1.8,4.5 M78,77 l2.5,-5 l2,5"
			fill="none"
			stroke="#6cb35a"
			stroke-width="2.2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<g transform="translate(88 68)">
			<circle cx="0" cy="-3.2" r="2.4" fill="#fff" />
			<circle cx="3.2" cy="0" r="2.4" fill="#fff" />
			<circle cx="0" cy="3.2" r="2.4" fill="#fff" />
			<circle cx="-3.2" cy="0" r="2.4" fill="#fff" />
			<circle cx="0" cy="0" r="2.2" fill="#f5c84c" stroke="#c99a22" stroke-width="1.4" />
		</g>
		<rect x="0" y="78" width="120" height="5" fill="#d9cdb9" />
		<rect x="0" y="82" width="120" height="28" fill="#8a929c" />
		{#each [24, 40, 56, 72] as x}
			<rect {x} y="84" width="11" height="24" rx="2" fill="#fffdf6" />
		{/each}
		<path
			d="M0,110 H120 V102 C120,112.5 112.5,120 102,120 H18 C7.5,120 0,112.5 0,102 Z"
			fill="#eadfce"
		/>
		<!-- green walk signal -->
		<g stroke-linecap="round" stroke-linejoin="round">
			<rect
				x="98"
				y="78"
				width="14"
				height="5.5"
				rx="2.7"
				fill="#5d6772"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="102.5"
				y="46"
				width="5"
				height="35"
				rx="2.5"
				fill="#5d6772"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="93"
				y="8"
				width="24"
				height="38"
				rx="7"
				fill="#3c4650"
				stroke="#4a2c2a"
				stroke-width="2.4"
			/>
			<circle cx="105" cy="19" r="5.5" fill="#844545" stroke="#2c343c" stroke-width="1.6" />
			<circle class="idle-pulse" cx="105" cy="34" r="10" fill="#52e085" opacity="0.3" />
			<circle cx="105" cy="34" r="6.2" fill="#52e085" stroke="#2c343c" stroke-width="1.6" />
			<circle cx="103.2" cy="32.2" r="1.6" fill="#d6ffe6" />
		</g>
		<!-- girl walking safely on the zebra crossing -->
		<g class="idle-bob" stroke-linecap="round" stroke-linejoin="round">
			<ellipse cx="50" cy="107" rx="16" ry="3.6" fill="#6f7882" opacity="0.55" />
			<path d="M43,63 L35,75" fill="none" stroke="#4a2c2a" stroke-width="7.6" />
			<path d="M43,63 L35,75" fill="none" stroke="#f7c548" stroke-width="4.4" />
			<circle cx="34" cy="76" r="3.4" fill="#f6d3ae" stroke="#4a2c2a" stroke-width="2.1" />
			<path d="M46,82 L40,100" fill="none" stroke="#4a2c2a" stroke-width="8.6" />
			<path d="M46,82 L40,100" fill="none" stroke="#4a72b8" stroke-width="5.4" />
			<path d="M53,82 L58,99" fill="none" stroke="#4a2c2a" stroke-width="8.6" />
			<path d="M53,82 L58,99" fill="none" stroke="#4a72b8" stroke-width="5.4" />
			<ellipse
				cx="39"
				cy="103"
				rx="6.2"
				ry="3.8"
				fill="#e2574f"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<ellipse
				cx="59"
				cy="102"
				rx="6.2"
				ry="3.8"
				fill="#e2574f"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<path
				d="M42,62 C42,58 45,56 50,56 C55,56 58,58 58,62 L59,82 C59,85 56,86 50,86 C44,86 41,85 41,82 Z"
				fill="#f7c548"
				stroke="#4a2c2a"
				stroke-width="2.3"
			/>
			<path d="M50,61 V84" fill="none" stroke="#d9a51f" stroke-width="2.2" />
			<circle cx="50" cy="69" r="1.6" fill="#c47a28" />
			<circle cx="50" cy="77" r="1.6" fill="#c47a28" />
			<path d="M54,58 L60,66 L55,67.5 L52,60 Z" fill="#5aa9e6" stroke="#4a2c2a" stroke-width="2" />
			<rect
				x="43"
				y="55.5"
				width="14"
				height="5.5"
				rx="2.7"
				fill="#5aa9e6"
				stroke="#4a2c2a"
				stroke-width="2.1"
			/>
			<path d="M57,63 L66,71" fill="none" stroke="#4a2c2a" stroke-width="7.6" />
			<path d="M57,63 L66,71" fill="none" stroke="#f7c548" stroke-width="4.4" />
			<circle cx="67" cy="72" r="3.4" fill="#f6d3ae" stroke="#4a2c2a" stroke-width="2.1" />
			<ellipse
				cx="36.5"
				cy="48.5"
				rx="4.8"
				ry="6"
				fill="#7a4a2a"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<ellipse
				cx="63.5"
				cy="48.5"
				rx="4.8"
				ry="6"
				fill="#7a4a2a"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<circle cx="50" cy="46" r="10" fill="#f6d3ae" stroke="#4a2c2a" stroke-width="2.3" />
			<path
				d="M39.5,46 C39.5,36 44,33 50,33 C57,33 61,37 60.5,46 C57.5,42 54,40.5 50,40.5 C45.5,40.5 42.5,42.5 39.5,46 Z"
				fill="#7a4a2a"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<circle cx="39" cy="42" r="2.4" fill="#e2574f" stroke="#4a2c2a" stroke-width="1.5" />
			<circle cx="61" cy="42" r="2.4" fill="#e2574f" stroke="#4a2c2a" stroke-width="1.5" />
			<circle cx="46" cy="47" r="1.8" fill="#3a2522" />
			<circle cx="54" cy="47" r="1.8" fill="#3a2522" />
			<circle cx="45.4" cy="46.4" r="0.55" fill="#fff" />
			<circle cx="53.4" cy="46.4" r="0.55" fill="#fff" />
			<path d="M45,52 Q50,56.5 55,52" fill="none" stroke="#4a2c2a" stroke-width="2" />
			<circle cx="42.5" cy="51.5" r="2.2" fill="#f29a9a" opacity="0.6" />
			<circle cx="57.5" cy="51.5" r="2.2" fill="#f29a9a" opacity="0.6" />
		</g>
	{:else if scene === 'helmet'}
		<rect width="120" height="120" rx="18" fill="#cfe8f5" />
		<!-- sun -->
		<g stroke-linecap="round">
			<circle cx="38" cy="18" r="8.5" fill="#f8c948" stroke="#e0a820" stroke-width="2.2" />
			<path
				d="M38,5.5 V3 M38,30.5 V33 M25.5,18 H23 M50.5,18 H53 M29.2,9.2 L27.4,7.4 M46.8,9.2 L48.6,7.4 M29.2,26.8 L27.4,28.6 M46.8,26.8 L48.6,28.6"
				fill="none"
				stroke="#f0b429"
				stroke-width="2.2"
			/>
		</g>
		<!-- cloud -->
		<g
			transform="translate(72 4) scale(0.72)"
			fill="#fff"
			stroke="#a9c9dc"
			stroke-width="2.4"
			stroke-linejoin="round"
		>
			<path
				d="M17,24 C12,24 9,21 10,17 C11,13 15,12 18,13 C19,8 25,6 29,9 C32,6 38,7 39,12 C43,12 46,15 45,19 C44,23 41,24 38,24 Z"
			/>
		</g>
		<!-- grass and path -->
		<path d="M0,60 H120 V102 C120,112 112,120 102,120 H18 C8,120 0,112 0,102 Z" fill="#a6d98e" />
		<path
			d="M0,100 H120 V102 C120,112.5 112.5,120 102,120 H18 C7.5,120 0,112.5 0,102 Z"
			fill="#ecdcc2"
		/>
		<path d="M1,101 H119" fill="none" stroke="#d8c5a2" stroke-width="2" />
		<!-- tree -->
		<g stroke-linecap="round" stroke-linejoin="round">
			<rect
				x="11"
				y="48"
				width="6.5"
				height="38"
				rx="3.2"
				fill="#a06a44"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<g transform="translate(14 44) scale(0.5)">
				<path
					d="M-16,8 C-24,6 -27,-4 -21,-11 C-25,-19 -17,-27 -8,-24 C-5,-32 8,-33 13,-26 C22,-29 30,-21 26,-12 C31,-5 27,5 18,6 C14,12 3,14 -3,10 C-7,12 -13,11 -16,8 Z"
					fill="#7cc46a"
					stroke="#4a2c2a"
					stroke-width="4.4"
				/>
			</g>
		</g>
		<!-- bush -->
		<g transform="translate(106 92) scale(0.36)" stroke-linejoin="round">
			<path
				d="M-16,8 C-24,6 -27,-4 -21,-11 C-25,-19 -17,-27 -8,-24 C-5,-32 8,-33 13,-26 C22,-29 30,-21 26,-12 C31,-5 27,5 18,6 C14,12 3,14 -3,10 C-7,12 -13,11 -16,8 Z"
				fill="#7cc46a"
				stroke="#4a2c2a"
				stroke-width="6"
			/>
		</g>
		<path
			d="M52,98 l2.5,-5.5 l2,5.5 M72,98 l2,-4.5 l1.8,4.5"
			fill="none"
			stroke="#6cb35a"
			stroke-width="2.2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<!-- scooter -->
		<g stroke-linecap="round" stroke-linejoin="round">
			<ellipse cx="60" cy="111" rx="38" ry="4.5" fill="#d6c5a5" />
			<circle cx="34" cy="103" r="9.5" fill="#3f444c" stroke="#4a2c2a" stroke-width="2.4" />
			<circle cx="34" cy="103" r="3.6" fill="#cfd8de" />
			<circle cx="88" cy="103" r="9.5" fill="#3f444c" stroke="#4a2c2a" stroke-width="2.4" />
			<circle cx="88" cy="103" r="3.6" fill="#cfd8de" />
			<rect
				x="36"
				y="92.5"
				width="44"
				height="6"
				rx="3"
				fill="#e8674f"
				stroke="#4a2c2a"
				stroke-width="2.3"
			/>
			<path d="M44,95.5 H72" fill="none" stroke="#b4472f" stroke-width="2" />
			<path d="M78,96.5 L88,103" fill="none" stroke="#4a2c2a" stroke-width="7" />
			<path d="M78,96.5 L88,103" fill="none" stroke="#d3dbe2" stroke-width="3.8" />
			<path d="M88,103 L84,62" fill="none" stroke="#4a2c2a" stroke-width="8" />
			<path d="M88,103 L84,62" fill="none" stroke="#d3dbe2" stroke-width="4.4" />
			<path d="M75,62 H93" fill="none" stroke="#4a2c2a" stroke-width="8" />
			<path d="M75,62 H93" fill="none" stroke="#d3dbe2" stroke-width="4.4" />
			<rect
				x="71.5"
				y="59"
				width="8"
				height="6"
				rx="3"
				fill="#e8674f"
				stroke="#4a2c2a"
				stroke-width="2.1"
			/>
			<rect
				x="88.5"
				y="59"
				width="8"
				height="6"
				rx="3"
				fill="#e8674f"
				stroke="#4a2c2a"
				stroke-width="2.1"
			/>
		</g>
		<!-- child riding with a helmet -->
		<g stroke-linecap="round" stroke-linejoin="round">
			<path d="M51,76 L50,90" fill="none" stroke="#4a2c2a" stroke-width="8.4" />
			<path d="M51,76 L50,90" fill="none" stroke="#4a72b8" stroke-width="5.2" />
			<path d="M58,76 L59,90" fill="none" stroke="#4a2c2a" stroke-width="8.4" />
			<path d="M58,76 L59,90" fill="none" stroke="#4a72b8" stroke-width="5.2" />
			<ellipse
				cx="50"
				cy="92"
				rx="5.6"
				ry="3.2"
				fill="#e2574f"
				stroke="#4a2c2a"
				stroke-width="2.1"
			/>
			<ellipse
				cx="60"
				cy="92"
				rx="5.6"
				ry="3.2"
				fill="#e2574f"
				stroke="#4a2c2a"
				stroke-width="2.1"
			/>
			<path
				d="M44,60 C44,56 47,54 53,54 C59,54 62,56 62,60 L63,78 C63,81 60,82 53,82 C46,82 43,81 43,78 Z"
				fill="#4fb3a6"
				stroke="#4a2c2a"
				stroke-width="2.3"
			/>
			<path d="M45,69 H61" fill="none" stroke="#fffaf0" stroke-width="3.2" />
			<path d="M59,60 L76,63" fill="none" stroke="#4a2c2a" stroke-width="7.4" />
			<path d="M59,60 L76,63" fill="none" stroke="#4fb3a6" stroke-width="4.4" />
			<circle cx="77" cy="63.2" r="3.3" fill="#f2c9a0" stroke="#4a2c2a" stroke-width="2.1" />
			<circle cx="44.5" cy="48" r="4.5" fill="#6b4226" stroke="#4a2c2a" stroke-width="2" />
			<circle cx="54" cy="44" r="10" fill="#f2c9a0" stroke="#4a2c2a" stroke-width="2.3" />
			<circle cx="51" cy="45" r="1.8" fill="#3a2522" />
			<circle cx="57.5" cy="45" r="1.8" fill="#3a2522" />
			<circle cx="50.4" cy="44.4" r="0.55" fill="#fff" />
			<circle cx="56.9" cy="44.4" r="0.55" fill="#fff" />
			<path d="M50,50 Q54.5,54.5 59,50" fill="none" stroke="#4a2c2a" stroke-width="2" />
			<circle cx="47.5" cy="50" r="2.2" fill="#f29a9a" opacity="0.6" />
			<circle cx="61" cy="50" r="2.2" fill="#f29a9a" opacity="0.6" />
			<path
				d="M42,44 C42,33 47,27 55,27 C62,27 66,33 66,43 C60,40 49,40 42,44 Z"
				fill="#3f86d6"
				stroke="#4a2c2a"
				stroke-width="2.4"
			/>
			<path
				d="M63,41 L72,43.5 C72,45.8 70,47 67,47 L62,46 Z"
				fill="#2f74c0"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<path
				d="M48.5,34.5 L50.5,38.5 M55.5,33.5 L57.5,37.5"
				fill="none"
				stroke="#2a5f9e"
				stroke-width="2.4"
			/>
			<path
				d="M46.5,30.5 C48.5,28.4 51,27.4 53.5,27.4"
				fill="none"
				stroke="#8fc0f2"
				stroke-width="2.2"
			/>
			<path
				d="M44,43 C44,52.5 48,57 54,57 C59,57 62,53 63,46.5"
				fill="none"
				stroke="#3f4a57"
				stroke-width="2.2"
			/>
		</g>
	{:else if scene === 'hand-adult'}
		<rect width="120" height="120" rx="18" fill="#cfe8f5" />
		<!-- cloud -->
		<g
			transform="translate(58 3) scale(0.7)"
			fill="#fff"
			stroke="#a9c9dc"
			stroke-width="2.4"
			stroke-linejoin="round"
		>
			<path
				d="M17,24 C12,24 9,21 10,17 C11,13 15,12 18,13 C19,8 25,6 29,9 C32,6 38,7 39,12 C43,12 46,15 45,19 C44,23 41,24 38,24 Z"
			/>
		</g>
		<!-- sun -->
		<g stroke-linecap="round">
			<circle cx="102" cy="24" r="7.5" fill="#f8c948" stroke="#e0a820" stroke-width="2.2" />
			<path
				d="M102,12.5 V10 M102,35.5 V38 M90.5,24 H88 M113.5,24 H116 M93.9,15.9 L92.1,14.1 M110.1,15.9 L111.9,14.1 M93.9,32.1 L92.1,33.9 M110.1,32.1 L111.9,33.9"
				fill="none"
				stroke="#f0b429"
				stroke-width="2.2"
			/>
		</g>
		<!-- grass, curb, road -->
		<rect x="0" y="60" width="120" height="23" fill="#a6d98e" />
		<g transform="translate(12 70) scale(0.38)" stroke-linejoin="round">
			<path
				d="M-16,8 C-24,6 -27,-4 -21,-11 C-25,-19 -17,-27 -8,-24 C-5,-32 8,-33 13,-26 C22,-29 30,-21 26,-12 C31,-5 27,5 18,6 C14,12 3,14 -3,10 C-7,12 -13,11 -16,8 Z"
				fill="#7cc46a"
				stroke="#4a2c2a"
				stroke-width="5.8"
			/>
		</g>
		<g transform="translate(86 71)">
			<circle cx="0" cy="-3.2" r="2.4" fill="#fff" />
			<circle cx="3.2" cy="0" r="2.4" fill="#fff" />
			<circle cx="0" cy="3.2" r="2.4" fill="#fff" />
			<circle cx="-3.2" cy="0" r="2.4" fill="#fff" />
			<circle cx="0" cy="0" r="2.2" fill="#f5c84c" stroke="#c99a22" stroke-width="1.4" />
		</g>
		<g transform="translate(72 76)">
			<circle cx="0" cy="-2.6" r="2" fill="#fff" />
			<circle cx="2.6" cy="0" r="2" fill="#fff" />
			<circle cx="0" cy="2.6" r="2" fill="#fff" />
			<circle cx="-2.6" cy="0" r="2" fill="#fff" />
			<circle cx="0" cy="0" r="1.8" fill="#f5c84c" stroke="#c99a22" stroke-width="1.3" />
		</g>
		<rect x="0" y="80" width="120" height="4.5" fill="#d9cdb9" />
		<rect x="0" y="84" width="120" height="26" fill="#8a929c" />
		{#each [10, 27, 44, 61, 78, 95] as x}
			<rect {x} y="86" width="12" height="22" rx="1.5" fill="#fffdf6" />
		{/each}
		<path
			d="M0,110 H120 V102 C120,112.5 112.5,120 102,120 H18 C7.5,120 0,112.5 0,102 Z"
			fill="#eadfce"
		/>
		<!-- grown-up and child crossing hand in hand -->
		<g stroke-linecap="round" stroke-linejoin="round">
			<ellipse cx="40" cy="107" rx="15" ry="3.5" fill="#6f7882" opacity="0.55" />
			<ellipse cx="81" cy="106.5" rx="11.5" ry="3" fill="#6f7882" opacity="0.55" />
			<!-- adult legs & shoes -->
			<path d="M38,74 L33,101" fill="none" stroke="#4a2c2a" stroke-width="9" />
			<path d="M38,74 L33,101" fill="none" stroke="#3f4e78" stroke-width="5.8" />
			<path d="M46,74 L50,101" fill="none" stroke="#4a2c2a" stroke-width="9" />
			<path d="M46,74 L50,101" fill="none" stroke="#3f4e78" stroke-width="5.8" />
			<ellipse
				cx="31"
				cy="103.5"
				rx="6.5"
				ry="4"
				fill="#8b5a3c"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<ellipse
				cx="52"
				cy="103"
				rx="6.5"
				ry="4"
				fill="#8b5a3c"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<!-- child legs & shoes -->
			<path d="M79,82 L75,101" fill="none" stroke="#4a2c2a" stroke-width="7.4" />
			<path d="M79,82 L75,101" fill="none" stroke="#4a72b8" stroke-width="4.6" />
			<path d="M85,82 L88,101" fill="none" stroke="#4a2c2a" stroke-width="7.4" />
			<path d="M85,82 L88,101" fill="none" stroke="#4a72b8" stroke-width="4.6" />
			<ellipse
				cx="73.5"
				cy="103"
				rx="5.2"
				ry="3.3"
				fill="#e2574f"
				stroke="#4a2c2a"
				stroke-width="2.1"
			/>
			<ellipse
				cx="89.5"
				cy="102.5"
				rx="5.2"
				ry="3.3"
				fill="#e2574f"
				stroke="#4a2c2a"
				stroke-width="2.1"
			/>
			<!-- adult far arm -->
			<path d="M34,47 L25,66" fill="none" stroke="#4a2c2a" stroke-width="7.8" />
			<path d="M34,47 L25,66" fill="none" stroke="#4f9d8a" stroke-width="4.8" />
			<circle cx="24" cy="67.5" r="3.4" fill="#e8b88a" stroke="#4a2c2a" stroke-width="2.1" />
			<!-- adult coat -->
			<path
				d="M31,46 C31,41 35,39 42,39 C49,39 53,41 53,46 L55,76 C55,79 52,80 42,80 C32,80 29,79 29,76 Z"
				fill="#4f9d8a"
				stroke="#4a2c2a"
				stroke-width="2.4"
			/>
			<path d="M45,44 V78" fill="none" stroke="#357567" stroke-width="2.2" />
			<circle cx="45" cy="55" r="1.6" fill="#f5c548" />
			<circle cx="45" cy="64" r="1.6" fill="#f5c548" />
			<path d="M47,42 L53,53 L48,54 L44,45 Z" fill="#f5c548" stroke="#4a2c2a" stroke-width="2" />
			<rect
				x="34"
				y="37.5"
				width="18"
				height="6"
				rx="3"
				fill="#f5c548"
				stroke="#4a2c2a"
				stroke-width="2.1"
			/>
			<!-- adult reaching arm & hand -->
			<path d="M52,47 L64,64" fill="none" stroke="#4a2c2a" stroke-width="7.8" />
			<path d="M52,47 L64,64" fill="none" stroke="#4f9d8a" stroke-width="4.8" />
			<circle cx="65.5" cy="65" r="4.2" fill="#e8b88a" stroke="#4a2c2a" stroke-width="2.2" />
			<!-- adult head -->
			<circle cx="33" cy="22" r="5.5" fill="#3a2a26" stroke="#4a2c2a" stroke-width="2.2" />
			<circle cx="42" cy="31" r="11" fill="#e8b88a" stroke="#4a2c2a" stroke-width="2.4" />
			<path
				d="M31,32 C30,21 35,17 42,17 C49,17 53,22 53,31 C49,26 45,24 41,24 C36,24 33,27 31,32 Z"
				fill="#3a2a26"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<circle cx="41" cy="31" r="1.9" fill="#3a2522" />
			<circle cx="48" cy="31" r="1.9" fill="#3a2522" />
			<circle cx="40.3" cy="30.3" r="0.6" fill="#fff" />
			<circle cx="47.3" cy="30.3" r="0.6" fill="#fff" />
			<path d="M40,36.5 Q45,41 50,36.5" fill="none" stroke="#4a2c2a" stroke-width="2" />
			<circle cx="38.5" cy="36" r="2.2" fill="#d98a7a" opacity="0.5" />
			<circle cx="52.5" cy="36" r="2.2" fill="#d98a7a" opacity="0.5" />
			<!-- child reaching arm & hand -->
			<path d="M74,66 L68,66.3" fill="none" stroke="#4a2c2a" stroke-width="7" />
			<path d="M74,66 L68,66.3" fill="none" stroke="#f49a8a" stroke-width="4.2" />
			<circle cx="67.8" cy="66.5" r="3" fill="#f6d3ae" stroke="#4a2c2a" stroke-width="2.1" />
			<!-- child dress -->
			<path
				d="M73,64 C73,60 76,58 81,58 C86,58 89,60 89,64 L91,83 C91,85 88,86 81,86 C75,86 72,85 72,83 Z"
				fill="#f49a8a"
				stroke="#4a2c2a"
				stroke-width="2.3"
			/>
			<rect
				x="75.5"
				y="56.5"
				width="11"
				height="4.5"
				rx="2.2"
				fill="#fffaf2"
				stroke="#4a2c2a"
				stroke-width="1.8"
			/>
			<circle cx="81" cy="69" r="1.5" fill="#fffaf2" />
			<circle cx="81" cy="76" r="1.5" fill="#fffaf2" />
			<!-- child waving arm -->
			<path d="M88,65 L95,57" fill="none" stroke="#4a2c2a" stroke-width="7" />
			<path d="M88,65 L95,57" fill="none" stroke="#f49a8a" stroke-width="4.2" />
			<circle cx="96" cy="55.5" r="3.2" fill="#f6d3ae" stroke="#4a2c2a" stroke-width="2.1" />
			<!-- child head -->
			<circle cx="70.5" cy="53" r="4.2" fill="#6b4226" stroke="#4a2c2a" stroke-width="2" />
			<circle cx="91.5" cy="53" r="4.2" fill="#6b4226" stroke="#4a2c2a" stroke-width="2" />
			<circle cx="72" cy="47.5" r="2.1" fill="#f5c84c" stroke="#4a2c2a" stroke-width="1.6" />
			<circle cx="90" cy="48" r="2.1" fill="#f5c84c" stroke="#4a2c2a" stroke-width="1.6" />
			<circle cx="81" cy="51" r="8.5" fill="#f6d3ae" stroke="#4a2c2a" stroke-width="2.3" />
			<path
				d="M73,51 C72,42 77,39 82,39 C88,39 91,44 90,51 C87,47 84,46 80,46 C77,46 75,48 73,51 Z"
				fill="#6b4226"
				stroke="#4a2c2a"
				stroke-width="2.1"
			/>
			<circle cx="78" cy="51.5" r="1.7" fill="#3a2522" />
			<circle cx="84.5" cy="51.5" r="1.7" fill="#3a2522" />
			<circle cx="77.4" cy="50.9" r="0.55" fill="#fff" />
			<circle cx="83.9" cy="50.9" r="0.55" fill="#fff" />
			<path d="M77.5,56 Q81,60 85,56" fill="none" stroke="#4a2c2a" stroke-width="1.9" />
			<circle cx="75.5" cy="56" r="2" fill="#f29a9a" opacity="0.6" />
			<circle cx="87" cy="56" r="2" fill="#f29a9a" opacity="0.6" />
		</g>
	{:else if scene === 'mid-street'}
		<rect width="120" height="120" rx="18" fill="#cfe8f5" />
		<!-- cloud -->
		<g
			transform="translate(4 6) scale(0.8)"
			fill="#fff"
			stroke="#a9c9dc"
			stroke-width="2.2"
			stroke-linejoin="round"
		>
			<path
				d="M17,24 C12,24 9,21 10,17 C11,13 15,12 18,13 C19,8 25,6 29,9 C32,6 38,7 39,12 C43,12 46,15 45,19 C44,23 41,24 38,24 Z"
			/>
		</g>
		<!-- sun -->
		<g stroke-linecap="round">
			<circle cx="102" cy="20" r="8" fill="#f8c948" stroke="#e0a820" stroke-width="2.2" />
			<path
				d="M102,8 V5.5 M102,32 V34.5 M90,20 H87.5 M114,20 H116.5 M93.5,11.5 L91.7,9.7 M110.5,11.5 L112.3,9.7 M93.5,28.5 L91.7,30.3 M110.5,28.5 L112.3,30.3"
				fill="none"
				stroke="#f0b429"
				stroke-width="2.2"
			/>
		</g>
		<!-- grass, road -->
		<rect x="0" y="58" width="120" height="24" fill="#a6d98e" />
		<g transform="translate(16 68) scale(0.4)" stroke-linejoin="round">
			<path
				d="M-16,8 C-24,6 -27,-4 -21,-11 C-25,-19 -17,-27 -8,-24 C-5,-32 8,-33 13,-26 C22,-29 30,-21 26,-12 C31,-5 27,5 18,6 C14,12 3,14 -3,10 C-7,12 -13,11 -16,8 Z"
				fill="#7cc46a"
				stroke="#4a2c2a"
				stroke-width="5.5"
			/>
		</g>
		<g transform="translate(43 69)">
			<circle cx="0" cy="-3.2" r="2.4" fill="#fff" />
			<circle cx="3.2" cy="0" r="2.4" fill="#fff" />
			<circle cx="0" cy="3.2" r="2.4" fill="#fff" />
			<circle cx="-3.2" cy="0" r="2.4" fill="#fff" />
			<circle cx="0" cy="0" r="2.2" fill="#f5c84c" stroke="#c99a22" stroke-width="1.4" />
		</g>
		<rect x="0" y="82" width="120" height="28" fill="#8a929c" />
		{#each [95, 108] as x}
			<rect {x} y="84" width="8" height="23" rx="1.5" fill="#fffdf6" />
		{/each}
		<path
			d="M0,110 H120 V102 C120,112.5 112.5,120 102,120 H18 C7.5,120 0,112.5 0,102 Z"
			fill="#eadfce"
		/>
		<!-- approaching car -->
		<g stroke-linecap="round" stroke-linejoin="round">
			<ellipse cx="24" cy="105.5" rx="22" ry="3.5" fill="#6f7882" opacity="0.5" />
			<path d="M46.5,89 L52,86.5 L52,95.5 L46.5,93 Z" fill="#fde68a" opacity="0.6" />
			<rect
				x="3"
				y="83"
				width="42"
				height="17"
				rx="7"
				fill="#f5b942"
				stroke="#4a2c2a"
				stroke-width="2.4"
			/>
			<path
				d="M10,85 C12,74 18,70 25,70 C32,70 37,76 39,85 Z"
				fill="#f8cb5c"
				stroke="#4a2c2a"
				stroke-width="2.4"
			/>
			<path
				d="M16,83 C18,77 21,74 26,74 C30,74 33,78 34,83 Z"
				fill="#cfe8f5"
				stroke="#4a2c2a"
				stroke-width="2"
			/>
			<path d="M25,74 V83" fill="none" stroke="#4a2c2a" stroke-width="2" />
			<circle cx="15" cy="100" r="6.6" fill="#3f444c" stroke="#4a2c2a" stroke-width="2.3" />
			<circle cx="15" cy="100" r="2.7" fill="#cfd8de" />
			<circle cx="35" cy="100" r="6.6" fill="#3f444c" stroke="#4a2c2a" stroke-width="2.3" />
			<circle cx="35" cy="100" r="2.7" fill="#cfd8de" />
			<circle cx="43.5" cy="91" r="3" fill="#fff2b0" stroke="#4a2c2a" stroke-width="2" />
		</g>
		<!-- child stepping into the street, away from the zebra crossing -->
		<g stroke-linecap="round" stroke-linejoin="round">
			<ellipse cx="75" cy="100.5" rx="11" ry="3" fill="#6f7882" opacity="0.5" />
			<path d="M66,75 L62,80.5" fill="none" stroke="#4a2c2a" stroke-width="8.6" />
			<path d="M66,75 L62,80.5" fill="none" stroke="#455a8a" stroke-width="5.4" />
			<path d="M72,75 L76,96" fill="none" stroke="#4a2c2a" stroke-width="8.6" />
			<path d="M72,75 L76,96" fill="none" stroke="#455a8a" stroke-width="5.4" />
			<ellipse
				cx="61"
				cy="80.5"
				rx="5.4"
				ry="3.1"
				fill="#e2574f"
				stroke="#4a2c2a"
				stroke-width="2.1"
			/>
			<ellipse
				cx="77.5"
				cy="97.5"
				rx="5.8"
				ry="3.4"
				fill="#e2574f"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<path d="M62,62 L53,67" fill="none" stroke="#4a2c2a" stroke-width="7.4" />
			<path d="M62,62 L53,67" fill="none" stroke="#9b7ed9" stroke-width="4.4" />
			<circle cx="52" cy="68" r="3.2" fill="#f6d3ae" stroke="#4a2c2a" stroke-width="2.1" />
			<ellipse cx="63" cy="58" rx="5" ry="4" fill="#8a6cc8" stroke="#4a2c2a" stroke-width="2.1" />
			<path
				d="M61,61 C61,57 64,55 70,55 C76,55 79,57 79,61 L80,77 C80,80 77,81 70,81 C63,81 60,80 60,77 Z"
				fill="#9b7ed9"
				stroke="#4a2c2a"
				stroke-width="2.3"
			/>
			<path d="M65,73 H76" fill="none" stroke="#6f55ad" stroke-width="2.2" />
			<path d="M78,62 L88,59" fill="none" stroke="#4a2c2a" stroke-width="7.4" />
			<path d="M78,62 L88,59" fill="none" stroke="#9b7ed9" stroke-width="4.4" />
			<circle cx="89" cy="58.5" r="3.2" fill="#f6d3ae" stroke="#4a2c2a" stroke-width="2.1" />
			<path
				d="M68,34 C68.5,29.5 72.5,28.5 74.5,30.5 C72,31.5 71,33 70.5,35 Z"
				fill="#5a3a2a"
				stroke="#4a2c2a"
				stroke-width="2.1"
			/>
			<circle cx="70" cy="46" r="9.5" fill="#f6d3ae" stroke="#4a2c2a" stroke-width="2.3" />
			<path
				d="M60.5,47 C59.5,37 64.5,33 70,33 C77,33 81,38 80,46 C77,42 73,41 69,41 C65,41 62.5,43 60.5,47 Z"
				fill="#5a3a2a"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<circle cx="69" cy="46" r="1.7" fill="#3a2522" />
			<circle cx="75.5" cy="46" r="1.7" fill="#3a2522" />
			<circle cx="68.4" cy="45.4" r="0.55" fill="#fff" />
			<circle cx="74.9" cy="45.4" r="0.55" fill="#fff" />
			<ellipse cx="73" cy="51.5" rx="1.7" ry="1.9" fill="#7a3b30" />
			<circle cx="65.5" cy="51" r="2" fill="#f29a9a" opacity="0.5" />
			<circle cx="78.5" cy="51" r="2" fill="#f29a9a" opacity="0.5" />
		</g>
	{:else if scene === 'no-helmet'}
		<rect width="120" height="120" rx="18" fill="#cfe8f5" />
		<!-- cloud -->
		<g
			transform="translate(2 4) scale(0.7)"
			fill="#fff"
			stroke="#a9c9dc"
			stroke-width="2.4"
			stroke-linejoin="round"
		>
			<path
				d="M17,24 C12,24 9,21 10,17 C11,13 15,12 18,13 C19,8 25,6 29,9 C32,6 38,7 39,12 C43,12 46,15 45,19 C44,23 41,24 38,24 Z"
			/>
		</g>
		<!-- sun -->
		<g stroke-linecap="round">
			<circle cx="60" cy="20" r="8" fill="#f8c948" stroke="#e0a820" stroke-width="2.2" />
			<path
				d="M60,8.5 V5.5 M60,31.5 V34.5 M48.5,20 H45.5 M71.5,20 H74.5 M51.9,11.9 L49.7,9.7 M68.1,11.9 L70.3,9.7 M51.9,28.1 L49.7,30.3 M68.1,28.1 L70.3,30.3"
				fill="none"
				stroke="#f0b429"
				stroke-width="2.2"
			/>
		</g>
		<!-- grass and path -->
		<path d="M0,60 H120 V102 C120,112 112,120 102,120 H18 C8,120 0,112 0,102 Z" fill="#a6d98e" />
		<path
			d="M0,100 H120 V102 C120,112.5 112.5,120 102,120 H18 C7.5,120 0,112.5 0,102 Z"
			fill="#ecdcc2"
		/>
		<path d="M1,101 H119" fill="none" stroke="#d8c5a2" stroke-width="2" />
		<!-- tree -->
		<g stroke-linecap="round" stroke-linejoin="round">
			<rect
				x="99"
				y="44"
				width="6.5"
				height="32"
				rx="3.2"
				fill="#a06a44"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<g transform="translate(102 40) scale(0.5)">
				<path
					d="M-16,8 C-24,6 -27,-4 -21,-11 C-25,-19 -17,-27 -8,-24 C-5,-32 8,-33 13,-26 C22,-29 30,-21 26,-12 C31,-5 27,5 18,6 C14,12 3,14 -3,10 C-7,12 -13,11 -16,8 Z"
					fill="#7cc46a"
					stroke="#4a2c2a"
					stroke-width="4.4"
				/>
			</g>
		</g>
		<!-- helmet left behind on the grass -->
		<ellipse cx="100" cy="97.5" rx="14" ry="3" fill="#8bc474" />
		<g stroke-linecap="round" stroke-linejoin="round">
			<path d="M88,93 C84,95 83,98.5 85.5,99.5" fill="none" stroke="#4a2c2a" stroke-width="2" />
			<ellipse
				cx="100"
				cy="93.5"
				rx="13.5"
				ry="4.8"
				fill="#2f74c0"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<path
				d="M89,93 C89,82 94,77.5 100,77.5 C106,77.5 111,82 111,93 Z"
				fill="#3f86d6"
				stroke="#4a2c2a"
				stroke-width="2.3"
			/>
			<path
				d="M92,89.5 C92.8,85.5 95,83.3 97.5,82.3"
				fill="none"
				stroke="#8fc0f2"
				stroke-width="2.2"
			/>
			<path
				d="M95.5,84.5 L96.8,87.5 M104,84.5 L102.7,87.5"
				fill="none"
				stroke="#2a5f9e"
				stroke-width="2.2"
			/>
			<path
				d="M99.5,78.5 C101.8,82 103.6,86.5 104.5,91"
				fill="none"
				stroke="#e8f3fb"
				stroke-width="2.4"
			/>
		</g>
		<!-- flower -->
		<path d="M12,97 V92" fill="none" stroke="#4f9a55" stroke-width="2.2" stroke-linecap="round" />
		<g transform="translate(12 88.5)">
			<circle cx="0" cy="-3.2" r="2.4" fill="#fff" />
			<circle cx="3.2" cy="0" r="2.4" fill="#fff" />
			<circle cx="0" cy="3.2" r="2.4" fill="#fff" />
			<circle cx="-3.2" cy="0" r="2.4" fill="#fff" />
			<circle cx="0" cy="0" r="2.2" fill="#f5c84c" stroke="#c99a22" stroke-width="1.4" />
		</g>
		<!-- scooter (facing left) -->
		<g stroke-linecap="round" stroke-linejoin="round">
			<ellipse cx="58" cy="111" rx="38" ry="4.5" fill="#d6c5a5" />
			<circle cx="32" cy="103" r="9.5" fill="#3f444c" stroke="#4a2c2a" stroke-width="2.4" />
			<circle cx="32" cy="103" r="3.6" fill="#cfd8de" />
			<circle cx="86" cy="103" r="9.5" fill="#3f444c" stroke="#4a2c2a" stroke-width="2.4" />
			<circle cx="86" cy="103" r="3.6" fill="#cfd8de" />
			<rect
				x="40"
				y="92.5"
				width="46"
				height="6"
				rx="3"
				fill="#e8674f"
				stroke="#4a2c2a"
				stroke-width="2.3"
			/>
			<path d="M48,95.5 H74" fill="none" stroke="#b4472f" stroke-width="2" />
			<path d="M44,96.5 L32,103" fill="none" stroke="#4a2c2a" stroke-width="7" />
			<path d="M44,96.5 L32,103" fill="none" stroke="#d3dbe2" stroke-width="3.8" />
			<path d="M32,103 L36,62" fill="none" stroke="#4a2c2a" stroke-width="8" />
			<path d="M32,103 L36,62" fill="none" stroke="#d3dbe2" stroke-width="4.4" />
			<path d="M27,62 H45" fill="none" stroke="#4a2c2a" stroke-width="8" />
			<path d="M27,62 H45" fill="none" stroke="#d3dbe2" stroke-width="4.4" />
			<rect
				x="23.5"
				y="59"
				width="8"
				height="6"
				rx="3"
				fill="#e8674f"
				stroke="#4a2c2a"
				stroke-width="2.1"
			/>
			<rect
				x="40.5"
				y="59"
				width="8"
				height="6"
				rx="3"
				fill="#e8674f"
				stroke="#4a2c2a"
				stroke-width="2.1"
			/>
		</g>
		<!-- child riding without a helmet -->
		<g stroke-linecap="round" stroke-linejoin="round">
			<path d="M62,76 L61,90" fill="none" stroke="#4a2c2a" stroke-width="8.4" />
			<path d="M62,76 L61,90" fill="none" stroke="#4a72b8" stroke-width="5.2" />
			<path d="M69,76 L70,90" fill="none" stroke="#4a2c2a" stroke-width="8.4" />
			<path d="M69,76 L70,90" fill="none" stroke="#4a72b8" stroke-width="5.2" />
			<ellipse
				cx="60"
				cy="92"
				rx="5.6"
				ry="3.2"
				fill="#4fb3a6"
				stroke="#4a2c2a"
				stroke-width="2.1"
			/>
			<ellipse
				cx="71"
				cy="92"
				rx="5.6"
				ry="3.2"
				fill="#4fb3a6"
				stroke="#4a2c2a"
				stroke-width="2.1"
			/>
			<path
				d="M55,60 C55,56 58,54 64,54 C70,54 73,56 73,60 L74,78 C74,81 71,82 64,82 C57,82 54,81 54,78 Z"
				fill="#f08a4b"
				stroke="#4a2c2a"
				stroke-width="2.3"
			/>
			<path d="M56,69 H72" fill="none" stroke="#fffaf0" stroke-width="3.2" />
			<path d="M59,60 L43,63" fill="none" stroke="#4a2c2a" stroke-width="7.4" />
			<path d="M59,60 L43,63" fill="none" stroke="#f08a4b" stroke-width="4.4" />
			<circle cx="42" cy="63" r="3.3" fill="#f6d3ae" stroke="#4a2c2a" stroke-width="2.1" />
			<path
				d="M55,39 C47,37 42,40 37,35.5 C41,43 46,45 54,45 Z"
				fill="#b5653a"
				stroke="#4a2c2a"
				stroke-width="2.1"
			/>
			<path
				d="M54,46 C47,47 43,50 38.5,49 C43,54 49,53.5 55,51 Z"
				fill="#b5653a"
				stroke="#4a2c2a"
				stroke-width="2.1"
			/>
			<circle cx="63" cy="44" r="10" fill="#f6d3ae" stroke="#4a2c2a" stroke-width="2.3" />
			<path
				d="M53,44 C52,34 57,30 63,30 C70,30 74,35 73,44 C70,39 66,38 62,38 C58,38 55,40 53,44 Z"
				fill="#b5653a"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<circle cx="59" cy="45" r="1.8" fill="#3a2522" />
			<circle cx="65.5" cy="45" r="1.8" fill="#3a2522" />
			<circle cx="58.4" cy="44.4" r="0.55" fill="#fff" />
			<circle cx="64.9" cy="44.4" r="0.55" fill="#fff" />
			<path d="M58.5,50 Q63,54.5 67.5,50" fill="none" stroke="#4a2c2a" stroke-width="2" />
			<circle cx="56.5" cy="50" r="2.2" fill="#f29a9a" opacity="0.6" />
			<circle cx="69" cy="50" r="2.2" fill="#f29a9a" opacity="0.6" />
			<path
				d="M28,33 H35 M24.5,39 H33"
				fill="none"
				stroke="#fff"
				stroke-width="2.2"
				opacity="0.9"
			/>
		</g>
	{:else}
		<rect width="120" height="120" rx="18" fill="#cfe8f5" />
		<!-- cloud -->
		<g
			transform="translate(4 6) scale(0.8)"
			fill="#fff"
			stroke="#a9c9dc"
			stroke-width="2.2"
			stroke-linejoin="round"
		>
			<path
				d="M17,24 C12,24 9,21 10,17 C11,13 15,12 18,13 C19,8 25,6 29,9 C32,6 38,7 39,12 C43,12 46,15 45,19 C44,23 41,24 38,24 Z"
			/>
		</g>
		<!-- sun -->
		<g stroke-linecap="round">
			<circle cx="102" cy="18" r="8.5" fill="#f8c948" stroke="#e0a820" stroke-width="2.2" />
			<path
				d="M102,6 V3.5 M102,30 V32.5 M90,18 H87.5 M114,18 H116.5 M93.5,9.5 L91.7,7.7 M110.5,9.5 L112.3,7.7 M93.5,26.5 L91.7,28.3 M110.5,26.5 L112.3,28.3"
				fill="none"
				stroke="#f0b429"
				stroke-width="2.2"
			/>
		</g>
		<!-- grass, curb, road -->
		<rect x="0" y="56" width="120" height="23" fill="#a6d98e" />
		<g transform="translate(48 68) scale(0.34)" stroke-linejoin="round">
			<path
				d="M-16,8 C-24,6 -27,-4 -21,-11 C-25,-19 -17,-27 -8,-24 C-5,-32 8,-33 13,-26 C22,-29 30,-21 26,-12 C31,-5 27,5 18,6 C14,12 3,14 -3,10 C-7,12 -13,11 -16,8 Z"
				fill="#7cc46a"
				stroke="#4a2c2a"
				stroke-width="6.5"
			/>
		</g>
		<g transform="translate(64 68)">
			<circle cx="0" cy="-2.8" r="2.1" fill="#fff" />
			<circle cx="2.8" cy="0" r="2.1" fill="#fff" />
			<circle cx="0" cy="2.8" r="2.1" fill="#fff" />
			<circle cx="-2.8" cy="0" r="2.1" fill="#fff" />
			<circle cx="0" cy="0" r="1.9" fill="#f5c84c" stroke="#c99a22" stroke-width="1.3" />
		</g>
		<rect x="0" y="77" width="120" height="3.5" fill="#d9cdb9" />
		<rect x="0" y="80" width="120" height="28" fill="#8a929c" />
		<rect x="40" y="94.5" width="8" height="2.6" rx="1.3" fill="#f3e7c8" />
		<path
			d="M0,108 H120 V102 C120,112.5 112.5,120 102,120 H18 C7.5,120 0,112.5 0,102 Z"
			fill="#eadfce"
		/>
		<!-- distant car -->
		<g stroke-linecap="round" stroke-linejoin="round">
			<ellipse cx="103" cy="96.5" rx="15" ry="2.6" fill="#6f7882" opacity="0.45" />
			<rect
				x="88"
				y="80"
				width="29"
				height="12.5"
				rx="5.5"
				fill="#5a9bd4"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<path
				d="M94,81.5 C96,74.5 100,72 104,72 C109,72 112,76 113,81.5 Z"
				fill="#74b0e0"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<path
				d="M99,80 C100,75.8 102.5,74.3 105,74.3 C108,74.3 110,76.8 110.5,80 Z"
				fill="#e6f3fa"
				stroke="#4a2c2a"
				stroke-width="1.8"
			/>
			<circle cx="96" cy="92.5" r="4.6" fill="#3f444c" stroke="#4a2c2a" stroke-width="2.1" />
			<circle cx="96" cy="92.5" r="1.8" fill="#cfd8de" />
			<circle cx="111" cy="92.5" r="4.6" fill="#3f444c" stroke="#4a2c2a" stroke-width="2.1" />
			<circle cx="111" cy="92.5" r="1.8" fill="#cfd8de" />
			<circle cx="89" cy="86.8" r="2.2" fill="#fff2b0" stroke="#4a2c2a" stroke-width="1.8" />
		</g>
		<!-- nearer car -->
		<g stroke-linecap="round" stroke-linejoin="round">
			<ellipse cx="63" cy="105.5" rx="19" ry="3.2" fill="#6f7882" opacity="0.5" />
			<rect
				x="46"
				y="88"
				width="34"
				height="14"
				rx="6"
				fill="#e2675a"
				stroke="#4a2c2a"
				stroke-width="2.3"
			/>
			<path
				d="M53,89 C55,80 60,77 66,77 C72,77 75,82 77,89 Z"
				fill="#ea8577"
				stroke="#4a2c2a"
				stroke-width="2.3"
			/>
			<path
				d="M58.5,87.5 C59.5,82.5 62.5,80 66.5,80 C70,80 72,83 73,87.5 Z"
				fill="#cfe8f5"
				stroke="#4a2c2a"
				stroke-width="1.9"
			/>
			<circle cx="55" cy="102" r="5.6" fill="#3f444c" stroke="#4a2c2a" stroke-width="2.2" />
			<circle cx="55" cy="102" r="2.2" fill="#cfd8de" />
			<circle cx="71" cy="102" r="5.6" fill="#3f444c" stroke="#4a2c2a" stroke-width="2.2" />
			<circle cx="71" cy="102" r="2.2" fill="#cfd8de" />
			<circle cx="47.5" cy="94.5" r="2.6" fill="#fff2b0" stroke="#4a2c2a" stroke-width="1.8" />
		</g>
		<!-- small child standing alone at the roadside -->
		<g stroke-linecap="round" stroke-linejoin="round">
			<ellipse cx="22" cy="114" rx="11.5" ry="3" fill="#d3c4a8" />
			<path d="M19,93 L19,110" fill="none" stroke="#4a2c2a" stroke-width="7.2" />
			<path d="M19,93 L19,110" fill="none" stroke="#6b4e3d" stroke-width="4.4" />
			<path d="M25,93 L25,110" fill="none" stroke="#4a2c2a" stroke-width="7.2" />
			<path d="M25,93 L25,110" fill="none" stroke="#6b4e3d" stroke-width="4.4" />
			<ellipse
				cx="18"
				cy="112"
				rx="5.2"
				ry="3.1"
				fill="#f5c84c"
				stroke="#4a2c2a"
				stroke-width="2.1"
			/>
			<ellipse
				cx="26"
				cy="112"
				rx="5.2"
				ry="3.1"
				fill="#f5c84c"
				stroke="#4a2c2a"
				stroke-width="2.1"
			/>
			<path d="M14,80 L10,91" fill="none" stroke="#4a2c2a" stroke-width="6.6" />
			<path d="M14,80 L10,91" fill="none" stroke="#52a99a" stroke-width="4" />
			<circle cx="9.5" cy="92.5" r="2.9" fill="#f6d3ae" stroke="#4a2c2a" stroke-width="2" />
			<path d="M30,80 L35,90" fill="none" stroke="#4a2c2a" stroke-width="6.6" />
			<path d="M30,80 L35,90" fill="none" stroke="#52a99a" stroke-width="4" />
			<circle cx="36" cy="91.5" r="2.9" fill="#f6d3ae" stroke="#4a2c2a" stroke-width="2" />
			<path
				d="M13,80 C13,77 15,75 22,75 C29,75 31,77 31,80 L32,93 C32,95 29,96 22,96 C15,96 12,95 12,93 Z"
				fill="#52a99a"
				stroke="#4a2c2a"
				stroke-width="2.3"
			/>
			<path d="M14,86 H30" fill="none" stroke="#fffaf0" stroke-width="2.8" />
			<circle cx="22" cy="68" r="9" fill="#f6d3ae" stroke="#4a2c2a" stroke-width="2.3" />
			<path
				d="M12.5,68 C12,57.5 16.5,54 22,54 C28.5,54 31.5,59.5 31,68 C28.5,64 25.5,63 21.5,63 C18,63 15,64.5 12.5,68 Z"
				fill="#4a3328"
				stroke="#4a2c2a"
				stroke-width="2.1"
			/>
			<path d="M20,54.5 C20,51 23.5,50.5 25,52.5" fill="none" stroke="#4a3328" stroke-width="2.2" />
			<circle cx="21.5" cy="68.5" r="1.7" fill="#3a2522" />
			<circle cx="27" cy="68.5" r="1.7" fill="#3a2522" />
			<circle cx="21.9" cy="68" r="0.5" fill="#fff" />
			<circle cx="27.4" cy="68" r="0.5" fill="#fff" />
			<path d="M21.5,73.3 H26.5" fill="none" stroke="#4a2c2a" stroke-width="1.9" />
			<circle cx="16.8" cy="72.5" r="1.8" fill="#f29a9a" opacity="0.55" />
			<circle cx="27" cy="72.4" r="1.6" fill="#f29a9a" opacity="0.55" />
		</g>
	{/if}
</svg>
