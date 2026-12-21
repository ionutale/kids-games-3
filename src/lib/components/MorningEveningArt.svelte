<script lang="ts">
	let { scene }: { scene: string } = $props();
</script>

<svg
	class="batch-scene-art morning-evening-art"
	viewBox="0 0 120 120"
	role="img"
	aria-hidden="true"
>
	<defs>
		<clipPath id="me-frame">
			<rect x="1" y="1" width="118" height="118" rx="18" />
		</clipPath>
		<linearGradient id="me-sky-sunrise" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0%" stop-color="#7ec4ee" />
			<stop offset="45%" stop-color="#b9e2f5" />
			<stop offset="72%" stop-color="#ffe4b0" />
			<stop offset="100%" stop-color="#ffd08f" />
		</linearGradient>
		<linearGradient id="me-sky-sunset" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0%" stop-color="#3b3a78" />
			<stop offset="32%" stop-color="#7a4a8f" />
			<stop offset="60%" stop-color="#d86a86" />
			<stop offset="82%" stop-color="#ff9d5c" />
			<stop offset="100%" stop-color="#ffd07a" />
		</linearGradient>
		<linearGradient id="me-dusk-sky" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0%" stop-color="#232a5e" />
			<stop offset="60%" stop-color="#4b3d86" />
			<stop offset="100%" stop-color="#a05e93" />
		</linearGradient>
		<linearGradient id="me-night-sky" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0%" stop-color="#141a3f" />
			<stop offset="100%" stop-color="#33306e" />
		</linearGradient>
	</defs>
	<g clip-path="url(#me-frame)">
		{#if scene === 'sunrise'}
			<rect x="1" y="1" width="118" height="118" fill="url(#me-sky-sunrise)" />

			<!-- soft morning clouds -->
			<g fill="#fff5e6">
				<ellipse cx="21" cy="29" rx="12" ry="5.5" />
				<ellipse cx="29" cy="25.5" rx="8.5" ry="5.5" />
				<ellipse cx="14.5" cy="27" rx="6" ry="4.5" />
				<ellipse cx="23" cy="31.5" rx="14" ry="4" />
			</g>
			<g fill="#ffe9d2">
				<ellipse cx="95" cy="21" rx="10" ry="4.5" />
				<ellipse cx="101.5" cy="18.5" rx="7" ry="4.5" />
				<ellipse cx="89" cy="19.5" rx="5.5" ry="3.8" />
				<ellipse cx="96" cy="23" rx="12" ry="3.4" />
			</g>

			<!-- rising sun -->
			<circle cx="62" cy="74" r="35" fill="#ffe08a" opacity="0.4" />
			<circle cx="62" cy="74" r="27" fill="#ffd166" opacity="0.6" />
			<g stroke="#ffb52e" stroke-width="3.4" stroke-linecap="round">
				<line x1="35.9" y1="67" x2="28.2" y2="64.9" />
				<line x1="42.9" y1="54.9" x2="37.3" y2="49.3" />
				<line x1="55" y1="47.9" x2="52.9" y2="40.2" />
				<line x1="69" y1="47.9" x2="71.1" y2="40.2" />
				<line x1="81.1" y1="54.9" x2="86.7" y2="49.3" />
				<line x1="88.1" y1="67" x2="95.8" y2="64.9" />
			</g>
			<circle cx="62" cy="74" r="20" fill="#ffc93c" stroke="#f29f2e" stroke-width="2.6" />
			<path
				d="M50,66 Q56,58 65,57.5"
				fill="none"
				stroke="#ffe89a"
				stroke-width="3"
				stroke-linecap="round"
			/>

			<!-- birds -->
			<g
				fill="none"
				stroke="#5a4632"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"
			>
				<path d="M15,45 Q18.5,41 22,45 Q25.5,41 29,45" />
				<path d="M88,46 Q91,42.6 94,46 Q97,42.6 100,46" />
				<path d="M103,37 Q105,34.6 107,37 Q109,34.6 111,37" />
			</g>

			<!-- hills -->
			<path
				d="M1,91 Q24,68 52,84 Q62,91 74,86 Q96,70 119,89 L119,119 L1,119 Z"
				fill="#8fd18a"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<!-- tree on the right hill -->
			<rect
				x="99.5"
				y="72.5"
				width="4"
				height="11"
				fill="#8a5a3b"
				stroke="#4a2c2a"
				stroke-width="1.7"
			/>
			<circle cx="101.5" cy="68.5" r="8" fill="#4fa65a" stroke="#4a2c2a" stroke-width="1.9" />
			<path
				d="M97.2,66.5 Q99.2,63 103.2,62.8"
				fill="none"
				stroke="#7fd18a"
				stroke-width="2"
				stroke-linecap="round"
			/>
			<path
				d="M1,105 Q28,91 58,101 Q92,91 119,103 L119,119 L1,119 Z"
				fill="#5fae64"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<!-- little bush -->
			<circle cx="17" cy="101.5" r="5" fill="#4fa65a" stroke="#4a2c2a" stroke-width="1.8" />
			<circle cx="24" cy="103" r="4" fill="#4fa65a" stroke="#4a2c2a" stroke-width="1.8" />
			<circle cx="11" cy="103.5" r="3.6" fill="#4fa65a" stroke="#4a2c2a" stroke-width="1.8" />
		{:else if scene === 'breakfast'}
			<!-- sunny kitchen wall -->
			<rect x="1" y="1" width="118" height="118" fill="#ffe6bf" />
			<path d="M78,42 L106,42 L88,82 L36,82 Z" fill="#fff6d6" opacity="0.5" />

			<!-- window -->
			<rect
				x="73"
				y="8"
				width="37"
				height="37"
				rx="5"
				fill="#fff8ec"
				stroke="#4a2c2a"
				stroke-width="2.4"
			/>
			<rect x="77.5" y="12.5" width="28" height="28" rx="2.5" fill="#8fd3f4" />
			<circle cx="98.5" cy="20.5" r="5.2" fill="#ffd23f" stroke="#f2a52e" stroke-width="1.5" />
			<g fill="#fff">
				<ellipse cx="85" cy="33" rx="6" ry="2.6" />
				<ellipse cx="89.5" cy="31.8" rx="4" ry="2.4" />
			</g>
			<path
				d="M91.5,12.5 V40.5 M77.5,26.5 H105.5"
				fill="none"
				stroke="#fff8ec"
				stroke-width="2.6"
			/>
			<rect
				x="77.5"
				y="12.5"
				width="28"
				height="28"
				rx="2.5"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="1.8"
			/>
			<rect
				x="73"
				y="8"
				width="37"
				height="37"
				rx="5"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2.4"
			/>

			<!-- table -->
			<rect x="1" y="80" width="118" height="39" fill="#e2ae78" />
			<rect x="1" y="80" width="118" height="4" fill="#efc490" />
			<line x1="1" y1="80" x2="119" y2="80" stroke="#4a2c2a" stroke-width="2.2" />
			<rect
				x="6"
				y="86"
				width="108"
				height="24"
				rx="9"
				fill="#fbeed8"
				stroke="#e6c49b"
				stroke-width="1.6"
			/>

			<!-- steam -->
			<g class="me-steam" fill="none" stroke="#e8b98a" stroke-width="2.2" stroke-linecap="round">
				<path d="M23,76 Q26.5,71 23,67 Q19.5,63 22.5,58.5" />
				<path d="M35,76 Q38,71.5 35,67.5 Q32,64 35,60" />
			</g>

			<!-- bowl of porridge -->
			<path
				d="M11,88 Q12,106 30,106 Q48,106 49,88 Z"
				fill="#5aa9e6"
				stroke="#4a2c2a"
				stroke-width="2.3"
				stroke-linejoin="round"
			/>
			<ellipse
				cx="30"
				cy="88"
				rx="19"
				ry="6.4"
				fill="#fffaf0"
				stroke="#4a2c2a"
				stroke-width="2.3"
			/>
			<ellipse cx="30" cy="88.6" rx="15.6" ry="4.8" fill="#f3d7a2" />
			<circle cx="23" cy="88.2" r="1.7" fill="#e9b872" />
			<circle cx="28.5" cy="90.2" r="1.6" fill="#e9b872" />
			<circle cx="34.5" cy="88.6" r="1.7" fill="#e9b872" />
			<circle cx="39.5" cy="90" r="1.5" fill="#e9b872" />
			<circle cx="26" cy="86.8" r="1.9" fill="#6a5acd" />
			<circle cx="32" cy="90.6" r="1.9" fill="#ef6f6c" />
			<circle cx="37.5" cy="87.4" r="1.8" fill="#6a5acd" />
			<circle cx="25" cy="87.5" r="0.6" fill="#fff" opacity="0.8" />
			<circle cx="36.5" cy="88.1" r="0.6" fill="#fff" opacity="0.8" />
			<!-- spoon -->
			<path
				d="M43.5,86 L54.5,73.5"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="4.6"
				stroke-linecap="round"
			/>
			<path
				d="M43.5,86 L54.5,73.5"
				fill="none"
				stroke="#dcdce8"
				stroke-width="2.2"
				stroke-linecap="round"
			/>
			<ellipse
				cx="56"
				cy="71.5"
				rx="3.6"
				ry="4.8"
				fill="#e8e8f2"
				stroke="#4a2c2a"
				stroke-width="1.9"
				transform="rotate(40 56 71.5)"
			/>

			<!-- toast on a plate -->
			<ellipse cx="69" cy="96.5" rx="16" ry="4" fill="#4a2c2a" opacity="0.12" />
			<g transform="translate(74 87) rotate(13)">
				<path
					d="M-7.5,4 Q-8.5,-3.5 -4,-5.5 Q-1.5,-9 2,-6.5 Q6.5,-6.5 7.5,-2 L7.5,4.5 Q7.5,7.5 4.5,7.5 L-4.5,7.5 Q-7.5,7.5 -7.5,4.5 Z"
					fill="#e2a850"
					stroke="#4a2c2a"
					stroke-width="2.1"
					stroke-linejoin="round"
				/>
				<path
					d="M-5,3.6 Q-5.8,-2.2 -1.8,-3.6 Q0,-5.8 2,-4.2 Q4.8,-4.2 5,-1 L5,4 Q5,5.4 3.6,5.4 L-3.6,5.4 Q-5,5.4 -5,4 Z"
					fill="#f8dca6"
				/>
			</g>
			<g transform="translate(64 86.5) rotate(-9)">
				<path
					d="M-8,4 Q-9,-4 -4,-6.2 Q-1.2,-10 2.4,-7.2 Q7,-7.2 8,-2.2 L8,4.5 Q8,8 4.8,8 L-4.8,8 Q-8,8 -8,4.5 Z"
					fill="#e8b25e"
					stroke="#4a2c2a"
					stroke-width="2.2"
					stroke-linejoin="round"
				/>
				<path
					d="M-5.4,3.8 Q-6.2,-2.4 -2,-3.8 Q0,-6.4 2.2,-4.6 Q5.2,-4.6 5.4,-1 L5.4,4.2 Q5.4,5.8 3.8,5.8 L-3.8,5.8 Q-5.4,5.8 -5.4,4.2 Z"
					fill="#f9dfa8"
				/>
				<rect
					x="-2.8"
					y="-1.8"
					width="6"
					height="4.2"
					rx="1"
					fill="#ffe27a"
					stroke="#e0a82e"
					stroke-width="1.1"
					transform="rotate(-5)"
				/>
			</g>
			<ellipse
				cx="69"
				cy="97"
				rx="18"
				ry="5.4"
				fill="#ffffff"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<ellipse cx="69" cy="96.6" rx="12.5" ry="3.2" fill="#f0e8dc" />

			<!-- glass of orange juice -->
			<path
				d="M91.5,76 L108.5,76 L105.8,100.5 Q105.5,103.5 102.5,103.5 L97.5,103.5 Q94.5,103.5 94.2,100.5 Z"
				fill="#f2fbfe"
			/>
			<path
				d="M93.2,82 L106.8,82 L104.8,99.4 Q104.6,101.5 102.2,101.5 L97.8,101.5 Q95.4,101.5 95.2,99.4 Z"
				fill="#ffa63d"
			/>
			<path
				d="M91.5,76 L108.5,76 L105.8,100.5 Q105.5,103.5 102.5,103.5 L97.5,103.5 Q94.5,103.5 94.2,100.5 Z"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2.2"
				stroke-linejoin="round"
			/>
			<ellipse
				cx="100"
				cy="76"
				rx="8.5"
				ry="2.5"
				fill="#f2fbfe"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<path
				d="M97,85.5 L96.3,96.5"
				fill="none"
				stroke="#fff"
				stroke-width="1.8"
				stroke-linecap="round"
				opacity="0.85"
			/>
			<path
				d="M102,78 L108.5,61.5"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="4.6"
				stroke-linecap="round"
			/>
			<path
				d="M102,78 L108.5,61.5"
				fill="none"
				stroke="#ef7d6b"
				stroke-width="2.2"
				stroke-linecap="round"
			/>
			<circle cx="110.5" cy="78.2" r="4.8" fill="#ffb347" stroke="#4a2c2a" stroke-width="1.9" />
			<circle cx="110.5" cy="78.2" r="3.2" fill="#ffd27a" />
			<path
				d="M110.5,75.4 V81 M107.7,78.2 H113.3"
				fill="none"
				stroke="#e08a2e"
				stroke-width="1.1"
				stroke-linecap="round"
			/>
		{:else if scene === 'brush-am'}
			<!-- bathroom wall + tiles -->
			<rect x="1" y="1" width="118" height="118" fill="#d9f0f4" />
			<path
				d="M1,29 H119 M1,57 H119 M30,1 V86 M62,1 V86 M92,1 V86"
				fill="none"
				stroke="#c2e4ea"
				stroke-width="1.6"
			/>
			<rect x="1" y="104" width="118" height="15" fill="#c7dde5" />

			<!-- sunny window -->
			<rect
				x="73"
				y="8"
				width="37"
				height="33"
				rx="5"
				fill="#fff8ec"
				stroke="#4a2c2a"
				stroke-width="2.4"
			/>
			<rect x="77.5" y="12.5" width="28" height="24" rx="2.5" fill="#8fd3f4" />
			<circle cx="97.5" cy="20.5" r="5.4" fill="#ffd23f" stroke="#f2a52e" stroke-width="1.5" />
			<g fill="#fff">
				<ellipse cx="85" cy="31.5" rx="5.5" ry="2.4" />
				<ellipse cx="89" cy="30.3" rx="3.8" ry="2" />
			</g>
			<path
				d="M91.5,12.5 V36.5 M77.5,24.5 H105.5"
				fill="none"
				stroke="#fff8ec"
				stroke-width="2.6"
			/>
			<rect
				x="77.5"
				y="12.5"
				width="28"
				height="24"
				rx="2.5"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="1.8"
			/>
			<rect
				x="73"
				y="8"
				width="37"
				height="33"
				rx="5"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2.4"
			/>
			<path d="M78,41 L106,41 L86,104 L42,104 Z" fill="#fff6cf" opacity="0.45" />

			<!-- bath mat -->
			<ellipse cx="33" cy="108.5" rx="22" ry="4.6" fill="#ffd9c9" />

			<!-- towel on a rail -->
			<line
				x1="8"
				y1="22"
				x2="25"
				y2="22"
				stroke="#4a2c2a"
				stroke-width="3.2"
				stroke-linecap="round"
			/>
			<path
				d="M11,22 H22 V40 Q16.5,43.5 11,40 Z"
				fill="#f6c445"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<path d="M11,35 H22" stroke="#ef7d6b" stroke-width="2.4" />

			<!-- vanity cabinet -->
			<rect
				x="58"
				y="93"
				width="59"
				height="28"
				rx="3"
				fill="#e9f3f5"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<line x1="87.5" y1="93" x2="87.5" y2="119" stroke="#4a2c2a" stroke-width="1.9" />
			<circle cx="84" cy="102" r="1.9" fill="#f6c445" stroke="#4a2c2a" stroke-width="1.4" />
			<circle cx="91" cy="102" r="1.9" fill="#f6c445" stroke="#4a2c2a" stroke-width="1.4" />

			<!-- brushing child -->
			<ellipse cx="39" cy="104" rx="19" ry="2.8" fill="#4a2c2a" opacity="0.14" />
			<rect
				x="30.5"
				y="78.5"
				width="8.5"
				height="20"
				rx="4.2"
				fill="#4e6fa8"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="41"
				y="78.5"
				width="8.5"
				height="20"
				rx="4.2"
				fill="#4e6fa8"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="26.5"
				y="96.5"
				width="13.5"
				height="7"
				rx="3.5"
				fill="#fff3df"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="41"
				y="96.5"
				width="13.5"
				height="7"
				rx="3.5"
				fill="#fff3df"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="36.5"
				y="49"
				width="7"
				height="8"
				rx="2.5"
				fill="#eab68b"
				stroke="#4a2c2a"
				stroke-width="2"
			/>
			<rect x="28" y="54" width="24" height="25" rx="7" fill="#ef7d6b" />
			<path
				d="M33.5,54.8 L40,60 L46.5,54.8 Z"
				fill="#fff3df"
				stroke="#4a2c2a"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>
			<circle cx="40" cy="67.5" r="1.3" fill="#fff3df" stroke="#4a2c2a" stroke-width="0.9" />
			<circle cx="40" cy="73.5" r="1.3" fill="#fff3df" stroke="#4a2c2a" stroke-width="0.9" />
			<rect
				x="28"
				y="54"
				width="24"
				height="25"
				rx="7"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<!-- left arm on hip -->
			<path
				d="M30,59.5 L25.6,63.2"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.4"
				stroke-linecap="round"
			/>
			<path
				d="M30,59.5 L25.6,63.2"
				fill="none"
				stroke="#ef7d6b"
				stroke-width="4.2"
				stroke-linecap="round"
			/>
			<path
				d="M25.6,63.2 L20.5,68 L27.5,74.8"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.4"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
			<path
				d="M25.6,63.2 L20.5,68 L27.5,74.8"
				fill="none"
				stroke="#eab68b"
				stroke-width="3"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
			<circle cx="28.8" cy="75.8" r="3.2" fill="#eab68b" stroke="#4a2c2a" stroke-width="2.2" />
			<!-- head -->
			<circle cx="34.5" cy="21.5" r="4.7" fill="#4a2f26" stroke="#4a2c2a" stroke-width="2" />
			<circle cx="40" cy="40" r="11.5" fill="#eab68b" stroke="#4a2c2a" stroke-width="2.2" />
			<path
				d="M28,41 C27,27.5 33.5,23.5 40,23.5 C46.5,23.5 53,27.5 52,41 C50.4,35.4 47.6,33.2 44.6,33.8 C41.2,36.2 35.4,36.2 32,33.8 C29.8,35.4 28.8,38 28,41 Z"
				fill="#4a2f26"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<path
				d="M45.5,25 Q48,22 50.5,24 Q48.5,25.5 49,27 Z"
				fill="#4a2f26"
				stroke="#4a2c2a"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>
			<path
				d="M33,36.4 Q35.6,35 38.2,36.2 M41.8,36.2 Q44.4,35 47,36.4"
				fill="none"
				stroke="#4a2f26"
				stroke-width="1.5"
				stroke-linecap="round"
			/>
			<circle cx="36.2" cy="39.6" r="1.8" fill="#2a1c19" />
			<circle cx="36.8" cy="39" r="0.6" fill="#fff" />
			<circle cx="43.8" cy="39.6" r="1.8" fill="#2a1c19" />
			<circle cx="44.4" cy="39" r="0.6" fill="#fff" />
			<circle cx="32.8" cy="44" r="2.1" fill="#f29b8a" opacity="0.55" />
			<circle cx="47.2" cy="43.4" r="2" fill="#f29b8a" opacity="0.55" />
			<!-- open foamy smile -->
			<ellipse
				cx="42.2"
				cy="47.4"
				rx="4.1"
				ry="3.3"
				fill="#8c3b36"
				stroke="#4a2c2a"
				stroke-width="1.9"
			/>
			<rect
				x="38.6"
				y="44.5"
				width="7.2"
				height="2.2"
				rx="1.1"
				fill="#fff"
				stroke="#9fd4e6"
				stroke-width="0.8"
			/>
			<ellipse cx="42.2" cy="49.4" rx="2" ry="1" fill="#ef8a82" />
			<!-- right arm + toothbrush -->
			<path
				d="M51,60 L55.2,63.3"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.4"
				stroke-linecap="round"
			/>
			<path
				d="M51,60 L55.2,63.3"
				fill="none"
				stroke="#ef7d6b"
				stroke-width="4.2"
				stroke-linecap="round"
			/>
			<path
				d="M55.2,63.3 L60,70.5 L58.2,59.5"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.4"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
			<path
				d="M55.2,63.3 L60,70.5 L58.2,59.5"
				fill="none"
				stroke="#eab68b"
				stroke-width="3"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
			<g transform="translate(58.2 59) rotate(-122.7)">
				<rect
					x="-5"
					y="-1.7"
					width="16"
					height="3.4"
					rx="1.7"
					fill="#5aa9e6"
					stroke="#4a2c2a"
					stroke-width="1.7"
				/>
				<rect
					x="10.5"
					y="-3.4"
					width="8"
					height="6.8"
					rx="2.6"
					fill="#ffffff"
					stroke="#4a2c2a"
					stroke-width="1.7"
				/>
				<path
					d="M14.5,-1.8 V1.8 M17,-1.8 V1.8"
					fill="none"
					stroke="#7ec8e8"
					stroke-width="1.4"
					stroke-linecap="round"
				/>
			</g>
			<circle cx="58.2" cy="59.2" r="3.5" fill="#eab68b" stroke="#4a2c2a" stroke-width="2.2" />
			<!-- toothpaste foam -->
			<g fill="#fff" stroke="#9fd4e6" stroke-width="1.4">
				<circle cx="52.6" cy="48.2" r="3.4" />
				<circle cx="54.2" cy="52.2" r="2.2" />
				<circle cx="50.2" cy="44.4" r="2.8" />
				<circle cx="46.8" cy="42.6" r="2.8" />
				<circle cx="42.8" cy="43.2" r="2.2" />
				<circle cx="56.6" cy="42.4" r="1.5" />
				<circle cx="57.8" cy="37.6" r="1.1" />
				<circle cx="36.4" cy="41.8" r="1.2" />
			</g>
			<path
				d="M47.8,55.5 L48.6,57.2 L50.3,58 L48.6,58.8 L47.8,60.5 L47,58.8 L45.3,58 L47,57.2 Z"
				fill="#fff3a8"
				stroke="#e8b24a"
				stroke-width="1"
			/>

			<!-- counter, basin, faucet -->
			<rect
				x="50"
				y="84"
				width="68"
				height="9"
				rx="3.5"
				fill="#ffffff"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<ellipse
				cx="82"
				cy="86.5"
				rx="20"
				ry="4.6"
				fill="#cfeaf3"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<ellipse cx="82" cy="87" rx="13" ry="2.4" fill="#b6dced" />
			<circle cx="84" cy="86.8" r="1.6" fill="#7fa3b5" stroke="#4a2c2a" stroke-width="1" />
			<path
				d="M103,84 V71 Q103,65 97,65 H92.5"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="6.6"
				stroke-linecap="round"
			/>
			<path
				d="M103,84 V71 Q103,65 97,65 H92.5"
				fill="none"
				stroke="#cfdbe2"
				stroke-width="3.6"
				stroke-linecap="round"
			/>
			<path
				d="M92.5,65 V69.5"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="6.4"
				stroke-linecap="round"
			/>
			<path
				d="M92.5,65 V69.5"
				fill="none"
				stroke="#cfdbe2"
				stroke-width="3.4"
				stroke-linecap="round"
			/>
			<ellipse
				cx="103"
				cy="84.2"
				rx="4.6"
				ry="2.2"
				fill="#cfdbe2"
				stroke="#4a2c2a"
				stroke-width="1.9"
			/>
			<path
				d="M92.5,73.5 Q90.8,76.4 92.5,77.8 Q94.2,76.4 92.5,73.5 Z"
				fill="#7ec8e8"
				stroke="#4a9cc8"
				stroke-width="1.3"
			/>
		{:else if scene === 'sunset'}
			<rect x="1" y="1" width="118" height="118" fill="url(#me-sky-sunset)" />

			<!-- early stars -->
			<g class="me-twinkle" fill="#fff2d6">
				<circle cx="16" cy="14" r="1.3" />
				<circle cx="42" cy="10" r="1" />
				<circle cx="76" cy="16" r="1.2" />
				<circle cx="104" cy="12" r="1.1" />
				<circle cx="58" cy="24" r="0.9" />
				<circle cx="94" cy="34" r="0.8" />
			</g>

			<!-- warm cloud streaks -->
			<g fill="#ff9e8f" opacity="0.75">
				<rect x="8" y="50" width="26" height="4.6" rx="2.3" />
				<rect x="15" y="44.5" width="14" height="3.6" rx="1.8" opacity="0.8" />
				<rect x="86" y="56" width="24" height="4.4" rx="2.2" />
				<rect x="92" y="51" width="12" height="3.4" rx="1.7" opacity="0.8" />
			</g>

			<!-- birds -->
			<g
				fill="none"
				stroke="#2a2450"
				stroke-width="2.1"
				stroke-linecap="round"
				stroke-linejoin="round"
			>
				<path d="M16,32 Q20,27.5 24,32 Q28,27.5 32,32" />
				<path d="M82,26 Q85.5,22.5 89,26 Q92.5,22.5 96,26" />
				<path d="M64,40 Q66.8,37.4 69.6,40 Q72.4,37.4 75.2,40" />
			</g>

			<!-- low orange sun -->
			<circle cx="60" cy="84" r="32" fill="#ffb36b" opacity="0.32" />
			<circle cx="60" cy="84" r="23" fill="#ffc978" opacity="0.45" />
			<g stroke="#ffb066" stroke-width="3.2" stroke-linecap="round">
				<line x1="38.4" y1="76.1" x2="32.7" y2="74.1" />
				<line x1="46.8" y1="65.2" x2="43.4" y2="60.2" />
				<line x1="60" y1="61" x2="60" y2="55" />
				<line x1="73.2" y1="65.2" x2="76.6" y2="60.2" />
				<line x1="81.6" y1="76.1" x2="87.3" y2="74.1" />
			</g>
			<circle cx="60" cy="84" r="18" fill="#ff8a4a" stroke="#e8632f" stroke-width="2.6" />
			<path
				d="M48.5,78 Q54.5,70 63,69.5"
				fill="none"
				stroke="#ffc27a"
				stroke-width="3"
				stroke-linecap="round"
				opacity="0.9"
			/>

			<!-- sea -->
			<rect x="1" y="88" width="118" height="31" fill="#4a4884" />
			<rect x="1" y="88" width="118" height="2.6" fill="#ff9d6e" opacity="0.55" />
			<g fill="none" stroke="#7c79b8" stroke-width="2" stroke-linecap="round" opacity="0.8">
				<path d="M8,97 Q13,94.5 18,97 T28,97" />
				<path d="M92,99 Q97,96.5 102,99 T112,99" />
				<path d="M14,107 Q19,104.5 24,107 T34,107" />
				<path d="M84,108 Q89,105.5 94,108 T104,108" />
				<path d="M42,113 Q47,110.5 52,113 T62,113" />
			</g>
			<g stroke-linecap="round">
				<line x1="50" y1="93.5" x2="70" y2="93.5" stroke="#ffd08a" stroke-width="2.8" />
				<line x1="53" y1="98.5" x2="67" y2="98.5" stroke="#ffb36b" stroke-width="2.8" />
				<line x1="55.5" y1="103.5" x2="64.5" y2="103.5" stroke="#ffd08a" stroke-width="2.6" />
				<line x1="57.5" y1="108.5" x2="62.5" y2="108.5" stroke="#ffb36b" stroke-width="2.4" />
			</g>

			<!-- headlands -->
			<path
				d="M1,95 L1,80 Q8,68 22,72 Q36,76 44,90 L44,95 Z"
				fill="#3a3366"
				stroke="#241f45"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<path
				d="M119,95 L119,82 Q112,70 98,74 Q84,78 76,90 L76,95 Z"
				fill="#3a3366"
				stroke="#241f45"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<!-- tree silhouette -->
			<rect x="102.5" y="75" width="3" height="9" fill="#241f45" />
			<circle cx="104" cy="70" r="7" fill="#2c2752" stroke="#241f45" stroke-width="1.8" />
		{:else if scene === 'pajamas'}
			<!-- dusky room -->
			<rect x="1" y="1" width="118" height="118" fill="#6d5a9a" />
			<rect x="1" y="100" width="118" height="19" fill="#4a3f78" />
			<line x1="1" y1="100" x2="119" y2="100" stroke="#3a3162" stroke-width="2" />
			<g fill="#8574b4">
				<circle cx="12" cy="18" r="1.6" />
				<circle cx="21" cy="12" r="1.2" />
				<circle cx="62" cy="14" r="1.5" />
				<circle cx="64" cy="32" r="1.4" />
				<circle cx="12" cy="58" r="1.5" />
				<circle cx="60" cy="66" r="1.3" />
			</g>

			<!-- dusk window with moon and stars -->
			<line
				x1="63"
				y1="10"
				x2="117"
				y2="10"
				stroke="#2f2547"
				stroke-width="3.4"
				stroke-linecap="round"
			/>
			<circle cx="63" cy="10" r="2.6" fill="#ffd166" stroke="#2f2547" stroke-width="1.8" />
			<circle cx="117" cy="10" r="2.6" fill="#ffd166" stroke="#2f2547" stroke-width="1.8" />
			<rect
				x="70"
				y="13"
				width="40"
				height="46"
				rx="6"
				fill="#efe0cf"
				stroke="#2f2547"
				stroke-width="2.4"
			/>
			<rect x="75" y="18" width="30" height="36" rx="3" fill="url(#me-dusk-sky)" />
			<g class="me-twinkle" fill="#ffe08a">
				<path d="M82,21 L82.7,23 L84.7,23.7 L82.7,24.4 L82,26.4 L81.3,24.4 L79.3,23.7 L81.3,23 Z" />
				<circle cx="79" cy="31" r="1.1" />
				<circle cx="86" cy="32" r="0.8" />
				<circle cx="80" cy="43" r="1.2" />
				<circle cx="85" cy="48" r="0.9" />
				<circle cx="96" cy="42" r="1.2" />
				<circle cx="100" cy="47" r="0.9" />
				<circle cx="93" cy="48" r="0.7" />
			</g>
			<g transform="translate(97.5 27) scale(1.7)">
				<path d="M1.5,-2.8 A3,3 0 1 0 2.5,2.3 A3,3 0 0 1 1.5,-2.8 Z" fill="#ffe08a" />
			</g>
			<path d="M90,18 V54 M75,36 H105" fill="none" stroke="#efe0cf" stroke-width="2.6" />
			<rect
				x="75"
				y="18"
				width="30"
				height="36"
				rx="3"
				fill="none"
				stroke="#2f2547"
				stroke-width="1.8"
			/>
			<rect
				x="70"
				y="13"
				width="40"
				height="46"
				rx="6"
				fill="none"
				stroke="#2f2547"
				stroke-width="2.4"
			/>
			<rect
				x="67"
				y="58"
				width="46"
				height="4.6"
				rx="2.2"
				fill="#efe0cf"
				stroke="#2f2547"
				stroke-width="2.2"
			/>
			<!-- curtains -->
			<path
				d="M68,11 L76,11 Q73,30 74,44 Q70,48 66,45 Q64,28 68,11 Z"
				fill="#d98a9e"
				stroke="#2f2547"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<path
				d="M70.5,16 Q69,30 70.5,42"
				fill="none"
				stroke="#b76a80"
				stroke-width="1.5"
				stroke-linecap="round"
			/>
			<path
				d="M104,11 L112,11 Q116,28 114,45 Q110,48 106,44 Q107,30 104,11 Z"
				fill="#d98a9e"
				stroke="#2f2547"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<path
				d="M109.5,16 Q111,30 109.5,42"
				fill="none"
				stroke="#b76a80"
				stroke-width="1.5"
				stroke-linecap="round"
			/>

			<!-- rug + shadow -->
			<ellipse
				cx="37"
				cy="106.4"
				rx="27"
				ry="5.2"
				fill="#7c4f88"
				stroke="#3a3162"
				stroke-width="1.8"
			/>
			<ellipse cx="39" cy="106.4" rx="20" ry="3.2" fill="#2a2148" opacity="0.45" />

			<!-- slippers -->
			<ellipse
				cx="31"
				cy="102.8"
				rx="7.2"
				ry="4.3"
				fill="#ef8fa3"
				stroke="#2f2547"
				stroke-width="2.2"
			/>
			<ellipse
				cx="46.5"
				cy="102.8"
				rx="7.2"
				ry="4.3"
				fill="#ef8fa3"
				stroke="#2f2547"
				stroke-width="2.2"
			/>
			<circle cx="31" cy="101.2" r="2.2" fill="#fff3df" stroke="#2f2547" stroke-width="1.5" />
			<circle cx="46.5" cy="101.2" r="2.2" fill="#fff3df" stroke="#2f2547" stroke-width="1.5" />

			<!-- pajama pants -->
			<rect
				x="27"
				y="75"
				width="10.5"
				height="24.5"
				rx="4.8"
				fill="#5f93cc"
				stroke="#2f2547"
				stroke-width="2.4"
			/>
			<rect
				x="38.5"
				y="75"
				width="10.5"
				height="24.5"
				rx="4.8"
				fill="#5f93cc"
				stroke="#2f2547"
				stroke-width="2.4"
			/>
			<g fill="#ffe27a">
				<path
					d="M32.2,80.6 L33,82.7 L35.1,83.5 L33,84.3 L32.2,86.4 L31.4,84.3 L29.3,83.5 L31.4,82.7 Z"
				/>
				<g transform="translate(32.5 92.5) scale(0.8)">
					<path d="M1.5,-2.8 A3,3 0 1 0 2.5,2.3 A3,3 0 0 1 1.5,-2.8 Z" />
				</g>
				<g transform="translate(43.8 82.5) scale(0.85)">
					<path d="M1.5,-2.8 A3,3 0 1 0 2.5,2.3 A3,3 0 0 1 1.5,-2.8 Z" />
				</g>
				<path
					d="M43.8,89.3 L44.6,91.1 L46.4,91.9 L44.6,92.7 L43.8,94.5 L43,92.7 L41.2,91.9 L43,91.1 Z"
				/>
			</g>
			<rect
				x="26.5"
				y="95.8"
				width="11.5"
				height="4"
				rx="2"
				fill="#fff3df"
				stroke="#2f2547"
				stroke-width="2"
			/>
			<rect
				x="38"
				y="95.8"
				width="11.5"
				height="4"
				rx="2"
				fill="#fff3df"
				stroke="#2f2547"
				stroke-width="2"
			/>

			<!-- pajama sleeves -->
			<path
				d="M26,55.5 Q19,64 18.8,72.5"
				fill="none"
				stroke="#2f2547"
				stroke-width="8.6"
				stroke-linecap="round"
			/>
			<path
				d="M26,55.5 Q19.6,64 19.2,72"
				fill="none"
				stroke="#7fb6ea"
				stroke-width="5.2"
				stroke-linecap="round"
			/>
			<path
				d="M19.6,70.2 L19,72.6"
				fill="none"
				stroke="#2f2547"
				stroke-width="9"
				stroke-linecap="round"
			/>
			<path
				d="M19.6,70.2 L19,72.6"
				fill="none"
				stroke="#fff3df"
				stroke-width="5.4"
				stroke-linecap="round"
			/>
			<circle cx="18.6" cy="77.2" r="3.4" fill="#f9d7b8" stroke="#2f2547" stroke-width="2.2" />
			<path
				d="M50,55.5 Q57,64 57.2,72.5"
				fill="none"
				stroke="#2f2547"
				stroke-width="8.6"
				stroke-linecap="round"
			/>
			<path
				d="M50,55.5 Q56.4,64 56.8,72"
				fill="none"
				stroke="#7fb6ea"
				stroke-width="5.2"
				stroke-linecap="round"
			/>
			<path
				d="M56.4,70.2 L57,72.6"
				fill="none"
				stroke="#2f2547"
				stroke-width="9"
				stroke-linecap="round"
			/>
			<path
				d="M56.4,70.2 L57,72.6"
				fill="none"
				stroke="#fff3df"
				stroke-width="5.4"
				stroke-linecap="round"
			/>
			<circle cx="57.2" cy="77.2" r="3.4" fill="#f9d7b8" stroke="#2f2547" stroke-width="2.2" />

			<!-- pajama top -->
			<rect
				x="34.5"
				y="45"
				width="7"
				height="8"
				rx="2.5"
				fill="#f9d7b8"
				stroke="#2f2547"
				stroke-width="2.2"
			/>
			<rect x="26" y="49.5" width="24" height="28" rx="7" fill="#7fb6ea" />
			<g fill="#ffe27a">
				<g transform="translate(30.8 64) scale(0.85)">
					<path d="M1.5,-2.8 A3,3 0 1 0 2.5,2.3 A3,3 0 0 1 1.5,-2.8 Z" />
				</g>
				<path
					d="M45.2,60.6 L46.1,62.7 L48.1,63.5 L46.1,64.3 L45.2,66.4 L44.3,64.3 L42.3,63.5 L44.3,62.7 Z"
				/>
				<path
					d="M31.6,68.8 L32.4,70.7 L34.3,71.5 L32.4,72.3 L31.6,74.2 L30.8,72.3 L28.9,71.5 L30.8,70.7 Z"
				/>
				<g transform="translate(45 71) scale(0.85)">
					<path d="M1.5,-2.8 A3,3 0 1 0 2.5,2.3 A3,3 0 0 1 1.5,-2.8 Z" />
				</g>
			</g>
			<rect
				x="26"
				y="49.5"
				width="24"
				height="28"
				rx="7"
				fill="none"
				stroke="#2f2547"
				stroke-width="2.4"
			/>
			<path
				d="M31.5,50.5 L38,57.5 L34.5,50.5 Z"
				fill="#fff3df"
				stroke="#2f2547"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>
			<path
				d="M44.5,50.5 L38,57.5 L41.5,50.5 Z"
				fill="#fff3df"
				stroke="#2f2547"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>
			<circle cx="38" cy="62.5" r="1.3" fill="#fff3df" stroke="#2f2547" stroke-width="0.9" />
			<circle cx="38" cy="69.5" r="1.3" fill="#fff3df" stroke="#2f2547" stroke-width="0.9" />

			<!-- sleepy happy head -->
			<circle cx="27.8" cy="27.5" r="4.4" fill="#7b4a2e" stroke="#2f2547" stroke-width="2.2" />
			<circle cx="48.2" cy="27.5" r="4.4" fill="#7b4a2e" stroke="#2f2547" stroke-width="2.2" />
			<circle cx="38" cy="36" r="11.5" fill="#f9d7b8" stroke="#2f2547" stroke-width="2.4" />
			<path
				d="M26,37 C25,23.5 31.5,19.5 38,19.5 C44.5,19.5 51,23.5 50,37 C48.4,31.4 45.6,29.2 42.6,29.8 C39.2,32.2 33.4,32.2 30,29.8 C28.8,31.4 26.8,34 26,37 Z"
				fill="#7b4a2e"
				stroke="#2f2547"
				stroke-width="2.2"
				stroke-linejoin="round"
			/>
			<path
				d="M48,34.6 L48.6,36.4 L50.4,37 L48.6,37.6 L48,39.4 L47.4,37.6 L45.6,37 L47.4,36.4 Z"
				fill="#ffe27a"
				stroke="#2f2547"
				stroke-width="1.1"
				stroke-linejoin="round"
			/>
			<path
				d="M30.8,33.6 Q33.2,32.4 35.6,33.4 M40.4,33.4 Q42.8,32.4 45.2,33.6"
				fill="none"
				stroke="#5b3520"
				stroke-width="1.4"
				stroke-linecap="round"
			/>
			<path
				d="M31.2,37.4 Q33.6,34.6 36,37.4 M40,37.4 Q42.4,34.6 44.8,37.4"
				fill="none"
				stroke="#2f2547"
				stroke-width="2.1"
				stroke-linecap="round"
			/>
			<circle cx="29.5" cy="41.6" r="2.2" fill="#f29b8a" opacity="0.6" />
			<circle cx="46.5" cy="41.6" r="2.2" fill="#f29b8a" opacity="0.6" />
			<path
				d="M34.4,42.4 Q38,46.2 41.6,42.4"
				fill="none"
				stroke="#2f2547"
				stroke-width="2.1"
				stroke-linecap="round"
			/>
		{:else}
			<!-- dark cosy bedroom -->
			<rect x="1" y="1" width="118" height="118" fill="#2f3366" />
			<rect x="1" y="108" width="118" height="11" fill="#22244d" />
			<circle class="me-glow" cx="106" cy="68" r="27" fill="#ffd98a" opacity="0.12" />
			<circle class="me-glow" cx="106" cy="68" r="17" fill="#ffd98a" opacity="0.22" />
			<g fill="#4b5090">
				<path
					d="M58,12 L58.7,13.9 L60.6,14.6 L58.7,15.3 L58,17.2 L57.3,15.3 L55.4,14.6 L57.3,13.9 Z"
				/>
				<path
					d="M65,21 L65.6,22.5 L67.1,23.1 L65.6,23.7 L65,25.2 L64.4,23.7 L62.9,23.1 L64.4,22.5 Z"
				/>
				<path
					d="M60,31 L60.5,32.2 L61.7,32.7 L60.5,33.2 L60,34.4 L59.5,33.2 L58.3,32.7 L59.5,32.2 Z"
				/>
			</g>

			<!-- night window -->
			<rect
				x="9"
				y="9"
				width="36"
				height="38"
				rx="6"
				fill="#d9c7b8"
				stroke="#1f1c3d"
				stroke-width="2.4"
			/>
			<rect x="14" y="14" width="26" height="28" rx="3" fill="url(#me-night-sky)" />
			<g class="me-twinkle" fill="#ffe9a8">
				<circle cx="19.5" cy="20" r="1.2" />
				<circle cx="23.5" cy="32.5" r="1.1" />
				<circle cx="17.8" cy="36.5" r="0.9" />
				<circle cx="35.5" cy="36" r="1" />
				<circle cx="22.5" cy="16.5" r="0.8" />
			</g>
			<g transform="translate(34.5 22.2) scale(1.65)">
				<path d="M1.5,-2.8 A3,3 0 1 0 2.5,2.3 A3,3 0 0 1 1.5,-2.8 Z" fill="#ffe08a" />
			</g>
			<path d="M27,14 V42 M14,28 H40" fill="none" stroke="#d9c7b8" stroke-width="2.6" />
			<rect
				x="14"
				y="14"
				width="26"
				height="28"
				rx="3"
				fill="none"
				stroke="#1f1c3d"
				stroke-width="1.9"
			/>
			<rect
				x="7"
				y="47"
				width="38"
				height="4.6"
				rx="2.2"
				fill="#d9c7b8"
				stroke="#1f1c3d"
				stroke-width="2.2"
			/>

			<!-- bed shadow -->
			<ellipse cx="55" cy="110" rx="42" ry="3.5" fill="#14152f" opacity="0.55" />

			<!-- headboard, mattress, pillow -->
			<rect
				x="10"
				y="56"
				width="9"
				height="52"
				rx="4.5"
				fill="#b5794c"
				stroke="#1f1c3d"
				stroke-width="2.4"
			/>
			<rect
				x="18"
				y="82"
				width="74"
				height="13"
				rx="5"
				fill="#f2e8d8"
				stroke="#1f1c3d"
				stroke-width="2.2"
			/>
			<path
				d="M23,72 Q22,67.5 26.5,67.5 L45,67.5 Q49.5,67.5 49.5,72 L49.5,82 Q49.5,86.5 45,86.5 L26.5,86.5 Q22,86.5 22,82 Z"
				fill="#fff6ea"
				stroke="#1f1c3d"
				stroke-width="2.2"
			/>
			<path
				d="M28,73.5 Q35.5,76.5 43,73.5"
				fill="none"
				stroke="#d9c7b8"
				stroke-width="1.6"
				stroke-linecap="round"
			/>

			<!-- starry quilt -->
			<path
				d="M48,82 Q48,79 51,79 L92,79 L92,91 Q92,98.5 84,98.5 L55,98.5 Q48,98.5 48,91 Z"
				fill="#4a90a8"
				stroke="#1f1c3d"
				stroke-width="2.2"
				stroke-linejoin="round"
			/>
			<g fill="#ffe08a">
				<path d="M56,82.9 L57,85.3 L59.4,86.3 L57,87.3 L56,89.7 L55,87.3 L52.6,86.3 L55,85.3 Z" />
				<path
					d="M78,82.9 L78.9,85.2 L81.2,86.1 L78.9,87 L78,89.3 L77.1,87 L74.8,86.1 L77.1,85.2 Z"
				/>
				<g transform="translate(67 86.4) scale(0.9)">
					<path d="M1.5,-2.8 A3,3 0 1 0 2.5,2.3 A3,3 0 0 1 1.5,-2.8 Z" />
				</g>
				<circle cx="61.5" cy="93.5" r="1.3" />
				<circle cx="72.5" cy="93.5" r="1.3" />
				<circle cx="83.5" cy="93.2" r="1.3" />
			</g>
			<rect
				x="46.5"
				y="75"
				width="46.5"
				height="8"
				rx="4"
				fill="#fff3df"
				stroke="#1f1c3d"
				stroke-width="2.2"
			/>

			<!-- sleepy teddy -->
			<ellipse
				cx="33.5"
				cy="88.5"
				rx="3.8"
				ry="2.8"
				fill="#a8703f"
				stroke="#1f1c3d"
				stroke-width="2"
			/>
			<ellipse
				cx="42.5"
				cy="88.5"
				rx="3.8"
				ry="2.8"
				fill="#a8703f"
				stroke="#1f1c3d"
				stroke-width="2"
			/>
			<path
				d="M31,76.5 L27.8,80.5"
				fill="none"
				stroke="#1f1c3d"
				stroke-width="6"
				stroke-linecap="round"
			/>
			<path
				d="M31,76.5 L27.8,80.5"
				fill="none"
				stroke="#c48a55"
				stroke-width="3.2"
				stroke-linecap="round"
			/>
			<path
				d="M45,76.5 L49.2,81.5"
				fill="none"
				stroke="#1f1c3d"
				stroke-width="6"
				stroke-linecap="round"
			/>
			<path
				d="M45,76.5 L49.2,81.5"
				fill="none"
				stroke="#c48a55"
				stroke-width="3.2"
				stroke-linecap="round"
			/>
			<ellipse
				cx="38"
				cy="79.5"
				rx="8.8"
				ry="8.6"
				fill="#c48a55"
				stroke="#1f1c3d"
				stroke-width="2.2"
			/>
			<ellipse cx="38" cy="81" rx="4.8" ry="5" fill="#e8c9a0" />
			<circle cx="31.5" cy="58.5" r="3.5" fill="#c48a55" stroke="#1f1c3d" stroke-width="2.1" />
			<circle cx="44.5" cy="58.5" r="3.5" fill="#c48a55" stroke="#1f1c3d" stroke-width="2.1" />
			<circle cx="31.5" cy="58.5" r="1.6" fill="#e8c9a0" />
			<circle cx="44.5" cy="58.5" r="1.6" fill="#e8c9a0" />
			<circle cx="38" cy="64.5" r="8.6" fill="#c48a55" stroke="#1f1c3d" stroke-width="2.2" />
			<ellipse cx="38" cy="67.5" rx="3.9" ry="3" fill="#f0d6b0" />
			<ellipse cx="38" cy="66" rx="1.6" ry="1.1" fill="#1f1c3d" />
			<path
				d="M37,68.8 Q38,70 39,68.8"
				fill="none"
				stroke="#1f1c3d"
				stroke-width="1.3"
				stroke-linecap="round"
			/>
			<path
				d="M33.4,62.8 Q35,64.2 36.6,62.8 M39.4,62.8 Q41,64.2 42.6,62.8"
				fill="none"
				stroke="#1f1c3d"
				stroke-width="1.6"
				stroke-linecap="round"
			/>
			<circle cx="32.6" cy="66.8" r="1.4" fill="#e88f7a" opacity="0.6" />
			<circle cx="43.4" cy="66.8" r="1.4" fill="#e88f7a" opacity="0.6" />
			<!-- nightcap -->
			<path
				d="M38,56.5 Q41,48.5 47.5,51 Q44.5,53.5 45,57.5 Z"
				fill="#7fb6ea"
				stroke="#1f1c3d"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<circle cx="48.3" cy="50.6" r="2.1" fill="#fff3df" stroke="#1f1c3d" stroke-width="1.6" />

			<!-- bed frame + legs -->
			<rect
				x="17"
				y="94"
				width="77"
				height="9"
				rx="3.5"
				fill="#9a623e"
				stroke="#1f1c3d"
				stroke-width="2.4"
			/>
			<rect
				x="91"
				y="76"
				width="7"
				height="32"
				rx="3.2"
				fill="#b5794c"
				stroke="#1f1c3d"
				stroke-width="2.4"
			/>
			<rect
				x="20"
				y="103"
				width="5.5"
				height="8"
				rx="2"
				fill="#7a4c32"
				stroke="#1f1c3d"
				stroke-width="2.2"
			/>
			<rect
				x="87"
				y="103"
				width="5.5"
				height="8"
				rx="2"
				fill="#7a4c32"
				stroke="#1f1c3d"
				stroke-width="2.2"
			/>

			<!-- nightstand with lamp -->
			<ellipse cx="105" cy="107" rx="14" ry="2.6" fill="#14152f" opacity="0.5" />
			<rect
				x="93"
				y="84"
				width="23"
				height="5.5"
				rx="2.5"
				fill="#a9754e"
				stroke="#1f1c3d"
				stroke-width="2.2"
			/>
			<rect
				x="96"
				y="89"
				width="17"
				height="18"
				rx="2"
				fill="#8a5a3b"
				stroke="#1f1c3d"
				stroke-width="2.2"
			/>
			<rect
				x="98.5"
				y="92"
				width="12"
				height="6"
				rx="1.5"
				fill="#9c6a46"
				stroke="#1f1c3d"
				stroke-width="1.5"
			/>
			<circle cx="104.5" cy="95" r="1.5" fill="#ffd166" stroke="#1f1c3d" stroke-width="1.1" />
			<ellipse
				cx="104.5"
				cy="82.6"
				rx="6.4"
				ry="2.4"
				fill="#e8b84a"
				stroke="#1f1c3d"
				stroke-width="2"
			/>
			<rect
				x="103.3"
				y="72"
				width="2.6"
				height="11"
				rx="1"
				fill="#e8b84a"
				stroke="#1f1c3d"
				stroke-width="1.8"
			/>
			<path
				d="M98.5,73.5 L101.8,61.5 Q102.2,59.8 104,59.8 L105.4,59.8 Q107.2,59.8 107.6,61.5 L111,73.5 Z"
				fill="#ffd98a"
				stroke="#1f1c3d"
				stroke-width="2.2"
				stroke-linejoin="round"
			/>
			<path
				d="M102.2,70 L104.2,63.5"
				fill="none"
				stroke="#fff3c9"
				stroke-width="1.8"
				stroke-linecap="round"
				opacity="0.8"
			/>
		{/if}
	</g>
</svg>

<style>
	.morning-evening-art {
		width: 11rem;
		height: 11rem;
		display: block;
		margin: 0.35rem auto;
	}
	.me-steam {
		animation: me-steam 2.6s ease-in-out infinite;
	}
	.me-glow {
		transform-box: fill-box;
		transform-origin: center;
		animation: me-glow 2.6s ease-in-out infinite;
	}
	.me-twinkle {
		animation: me-twinkle 2.8s ease-in-out infinite;
	}
	@keyframes me-steam {
		0%,
		100% {
			opacity: 0.55;
			transform: translateY(0);
		}
		50% {
			opacity: 1;
			transform: translateY(-3px);
		}
	}
	@keyframes me-glow {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.06);
		}
	}
	@keyframes me-twinkle {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.55;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.me-steam,
		.me-glow,
		.me-twinkle {
			animation: none;
		}
	}
</style>
