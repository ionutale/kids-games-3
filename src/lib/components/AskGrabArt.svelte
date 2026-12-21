<script lang="ts">
	let { scene }: { scene: string } = $props();
</script>

<svg class="batch-scene-art ask-grab-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
	<defs>
		<clipPath id="ag-frame">
			<rect x="1" y="1" width="118" height="118" rx="18" />
		</clipPath>
	</defs>
	<g clip-path="url(#ag-frame)">
		{#if scene === 'raise-hand'}
			<!-- circle-time wall + floor -->
			<rect x="1" y="1" width="118" height="118" fill="#fdeacb" />
			<rect x="1" y="94" width="118" height="25" fill="#eac28f" />
			<line x1="1" y1="94" x2="119" y2="94" stroke="#d6a875" stroke-width="2" />

			<!-- bunting -->
			<path
				d="M5,10 Q24,18 43,11"
				fill="none"
				stroke="#b98a5e"
				stroke-width="2"
				stroke-linecap="round"
			/>
			<path
				d="M8,12 L19,14.5 L13,23 Z"
				fill="#ef7d6b"
				stroke="#4a2c2a"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>
			<path
				d="M20,14.5 L31,15.5 L25.5,24.5 Z"
				fill="#f6c445"
				stroke="#4a2c2a"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>
			<path
				d="M32,15.5 L42,13 L37.5,22.5 Z"
				fill="#5aa9e6"
				stroke="#4a2c2a"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>

			<!-- potted plant -->
			<ellipse cx="101" cy="104" rx="11" ry="2.6" fill="#4a2c2a" opacity="0.12" />
			<path
				d="M100.5,79 Q99.5,66 93,62 Q99.5,60.5 102,75 Z"
				fill="#6fbf73"
				stroke="#4a2c2a"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>
			<path
				d="M102,79 Q103.5,65 110,62 Q104,60 101,75 Z"
				fill="#5da85f"
				stroke="#4a2c2a"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>
			<path
				d="M101,79 Q101,64 102.5,56 Q107,63 103.5,79 Z"
				fill="#7fd18a"
				stroke="#4a2c2a"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>
			<path
				d="M93,87 H111 L108.5,102.5 Q108.2,104.5 106,104.5 H98 Q95.8,104.5 95.5,102.5 Z"
				fill="#e07a5f"
				stroke="#4a2c2a"
				stroke-width="2.2"
				stroke-linejoin="round"
			/>
			<rect
				x="91.5"
				y="83.5"
				width="21"
				height="5"
				rx="2.5"
				fill="#ef8f74"
				stroke="#4a2c2a"
				stroke-width="2"
			/>

			<!-- rug -->
			<ellipse cx="55" cy="104" rx="38" ry="8" fill="#8fd0c4" stroke="#4a2c2a" stroke-width="2" />
			<ellipse cx="55" cy="104" rx="28" ry="5" fill="none" stroke="#c7ece4" stroke-width="2" />

			<!-- child -->
			<ellipse cx="55" cy="101" rx="20" ry="3.2" fill="#4a2c2a" opacity="0.14" />
			<rect
				x="45"
				y="74"
				width="8.5"
				height="24"
				rx="4.2"
				fill="#4e6fa8"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="55.5"
				y="74"
				width="8.5"
				height="24"
				rx="4.2"
				fill="#4e6fa8"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="41.5"
				y="95"
				width="13"
				height="7"
				rx="3.5"
				fill="#e8705f"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="55"
				y="95"
				width="13"
				height="7"
				rx="3.5"
				fill="#e8705f"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>

			<!-- relaxed arm -->
			<path
				d="M44,59 L37.5,71"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.6"
				stroke-linecap="round"
			/>
			<path
				d="M44,59 L37.5,71"
				fill="none"
				stroke="#f6c445"
				stroke-width="4.2"
				stroke-linecap="round"
			/>
			<path
				d="M37.5,71 L36,78"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.6"
				stroke-linecap="round"
			/>
			<path
				d="M37.5,71 L36,78"
				fill="none"
				stroke="#f9d7b8"
				stroke-width="3"
				stroke-linecap="round"
			/>
			<circle cx="35.8" cy="80" r="3.4" fill="#f9d7b8" stroke="#4a2c2a" stroke-width="2.2" />

			<!-- neck + torso -->
			<rect
				x="51.5"
				y="49"
				width="7"
				height="8"
				rx="2.5"
				fill="#f9d7b8"
				stroke="#4a2c2a"
				stroke-width="2"
			/>
			<rect x="43" y="54" width="24" height="25" rx="7" fill="#f6c445" />
			<path d="M43.5,63 H66.5 M43.5,69.5 H66.5" stroke="#4fa9a3" stroke-width="3.2" />
			<rect
				x="43"
				y="54"
				width="24"
				height="25"
				rx="7"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<path
				d="M50,55 Q55,60.5 60,55"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linecap="round"
			/>

			<!-- raised arm -->
			<path
				d="M64.5,60 L70,46"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.8"
				stroke-linecap="round"
			/>
			<path
				d="M64.5,60 L70,46"
				fill="none"
				stroke="#f6c445"
				stroke-width="4.4"
				stroke-linecap="round"
			/>
			<path
				d="M70,46 L72.6,28.5"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.8"
				stroke-linecap="round"
			/>
			<path
				d="M70,46 L72.6,28.5"
				fill="none"
				stroke="#f9d7b8"
				stroke-width="3"
				stroke-linecap="round"
			/>
			<g class="ag-wave">
				<circle cx="73" cy="24.5" r="5.4" fill="#f9d7b8" stroke="#4a2c2a" stroke-width="2.2" />
				<path
					d="M70,21.5 L68.4,15.6 M72.4,20.6 L72,13.6 M75,20.8 L76,14.4 M77.4,22.4 L80.4,17.4 M68.6,26.4 L63.8,23.4"
					fill="none"
					stroke="#4a2c2a"
					stroke-width="4.6"
					stroke-linecap="round"
				/>
				<path
					d="M70,21.5 L68.4,15.6 M72.4,20.6 L72,13.6 M75,20.8 L76,14.4 M77.4,22.4 L80.4,17.4 M68.6,26.4 L63.8,23.4"
					fill="none"
					stroke="#f9d7b8"
					stroke-width="2.2"
					stroke-linecap="round"
				/>
			</g>
			<path
				d="M84,18 Q86.5,15.5 88,12.5 M85.5,25.5 H90"
				fill="none"
				stroke="#f29a4a"
				stroke-width="2.2"
				stroke-linecap="round"
			/>

			<!-- head -->
			<circle cx="55" cy="40" r="11.5" fill="#f9d7b8" stroke="#4a2c2a" stroke-width="2.2" />
			<path
				d="M43,41 C42,27.5 48.5,23.5 55,23.5 C61.5,23.5 68,27.5 67,41 C65.4,35.4 62.6,33.2 59.6,33.8 C56.2,36.2 50.4,36.2 47,33.8 C44.8,35.4 43.8,38 43,41 Z"
				fill="#7b4a2e"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<path
				d="M51.5,24.5 Q52,19.5 57,20.5 Q55.5,22.5 56.5,24 Z"
				fill="#7b4a2e"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<circle cx="51.2" cy="41.4" r="1.8" fill="#3e2a26" />
			<circle cx="51.8" cy="40.8" r="0.6" fill="#fff" />
			<circle cx="58.8" cy="41.4" r="1.8" fill="#3e2a26" />
			<circle cx="59.4" cy="40.8" r="0.6" fill="#fff" />
			<path
				d="M47.8,38.2 Q50.2,36.9 52.6,38.2 M57.4,38.2 Q59.8,36.9 62.2,38.2"
				fill="none"
				stroke="#7b4a2e"
				stroke-width="1.4"
				stroke-linecap="round"
			/>
			<circle cx="47.5" cy="45" r="2" fill="#f29b8a" opacity="0.6" />
			<circle cx="62.5" cy="45" r="2" fill="#f29b8a" opacity="0.6" />
			<path
				d="M55,42.6 Q56.2,43.9 57.4,42.6"
				fill="none"
				stroke="#d99a78"
				stroke-width="1.5"
				stroke-linecap="round"
			/>
			<path
				d="M51.5,45.8 Q55,49.6 58.5,45.8"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linecap="round"
			/>
		{:else if scene === 'please-cup'}
			<!-- warm wall + floor -->
			<rect x="1" y="1" width="118" height="118" fill="#ffe4c8" />
			<rect x="1" y="95" width="118" height="24" fill="#ecc69c" />
			<line x1="1" y1="95" x2="119" y2="95" stroke="#d8ae80" stroke-width="2" />

			<!-- wallpaper hearts -->
			<g fill="#ffd3ac">
				<path
					d="M17,22 C12,18.5 12,14.5 15,14 C16.5,13.7 17,14.8 17,15.5 C17,14.8 17.5,13.7 19,14 C22,14.5 22,18.5 17,22 Z"
				/>
				<path
					d="M22,44 C17,40.5 17,36.5 20,36 C21.5,35.7 22,36.8 22,37.5 C22,36.8 22.5,35.7 24,36 C27,36.5 27,40.5 22,44 Z"
				/>
				<path
					d="M104,62 C99,58.5 99,54.5 102,54 C103.5,53.7 104,54.8 104,55.5 C104,54.8 104.5,53.7 106,54 C109,54.5 109,58.5 104,62 Z"
				/>
			</g>

			<!-- rug -->
			<ellipse
				cx="44"
				cy="104.5"
				rx="35"
				ry="7.5"
				fill="#f9dcc0"
				stroke="#4a2c2a"
				stroke-width="2"
			/>
			<ellipse cx="44" cy="104.5" rx="25" ry="4.5" fill="none" stroke="#ffeede" stroke-width="2" />

			<!-- child -->
			<ellipse cx="44" cy="101" rx="19" ry="3.2" fill="#4a2c2a" opacity="0.13" />
			<rect
				x="34.5"
				y="74"
				width="8.5"
				height="24"
				rx="4.2"
				fill="#5a7fb8"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="45"
				y="74"
				width="8.5"
				height="24"
				rx="4.2"
				fill="#5a7fb8"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="31"
				y="95"
				width="13"
				height="7"
				rx="3.5"
				fill="#ef7d6b"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="44.5"
				y="95"
				width="13"
				height="7"
				rx="3.5"
				fill="#ef7d6b"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="40.5"
				y="49"
				width="7"
				height="8"
				rx="2.5"
				fill="#eab68b"
				stroke="#4a2c2a"
				stroke-width="2"
			/>
			<rect x="32" y="54" width="24" height="25" rx="7" fill="#4fa9a3" />
			<path
				d="M39,54.8 L44,60.2 L49,54.8 Z"
				fill="#fff3df"
				stroke="#4a2c2a"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>
			<rect
				x="32"
				y="54"
				width="24"
				height="25"
				rx="7"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>

			<!-- arms holding cup -->
			<path
				d="M33.5,59 L35,68.5"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.8"
				stroke-linecap="round"
			/>
			<path
				d="M33.5,59 L35,68.5"
				fill="none"
				stroke="#4fa9a3"
				stroke-width="4.4"
				stroke-linecap="round"
			/>
			<path
				d="M35,68.5 L51,70.5"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.8"
				stroke-linecap="round"
			/>
			<path
				d="M35,68.5 L51,70.5"
				fill="none"
				stroke="#eab68b"
				stroke-width="3"
				stroke-linecap="round"
			/>
			<path
				d="M54.5,59 L63.5,64.5"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.8"
				stroke-linecap="round"
			/>
			<path
				d="M54.5,59 L63.5,64.5"
				fill="none"
				stroke="#4fa9a3"
				stroke-width="4.4"
				stroke-linecap="round"
			/>
			<path
				d="M63.5,64.5 L69.5,69.5"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.8"
				stroke-linecap="round"
			/>
			<path
				d="M63.5,64.5 L69.5,69.5"
				fill="none"
				stroke="#eab68b"
				stroke-width="3"
				stroke-linecap="round"
			/>

			<!-- glass of juice -->
			<path
				d="M53,59 L69,59 L67,79.5 Q66.8,82.5 63.8,82.5 L58.2,82.5 Q55.2,82.5 55,79.5 Z"
				fill="#f4fbfe"
			/>
			<path
				d="M54.6,63 L67.4,63 L66,79 Q65.8,80.8 63.6,80.8 L58.4,80.8 Q56.2,80.8 56,79 Z"
				fill="#ffa94d"
			/>
			<ellipse cx="61" cy="59" rx="8" ry="2.4" fill="#fbfeff" stroke="#4a2c2a" stroke-width="2.2" />
			<path
				d="M53,59 L69,59 L67,79.5 Q66.8,82.5 63.8,82.5 L58.2,82.5 Q55.2,82.5 55,79.5 Z"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2.2"
				stroke-linejoin="round"
			/>
			<path
				d="M57,64.5 L56.2,76.5"
				fill="none"
				stroke="#fff"
				stroke-width="1.8"
				stroke-linecap="round"
				opacity="0.85"
			/>
			<circle cx="53.6" cy="58.2" r="4.4" fill="#ffb347" stroke="#4a2c2a" stroke-width="1.8" />
			<circle cx="53.6" cy="58.2" r="2.9" fill="#ffd27a" />
			<path
				d="M53.6,55.6 V60.8 M51,58.2 H56.2"
				fill="none"
				stroke="#e08a2e"
				stroke-width="1.1"
				stroke-linecap="round"
			/>
			<path
				d="M62,60 L68,50 L72.5,51"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="4.4"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
			<path
				d="M62,60 L68,50 L72.5,51"
				fill="none"
				stroke="#ef7d6b"
				stroke-width="2.2"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>

			<!-- hands on cup -->
			<circle cx="52" cy="70.8" r="3.6" fill="#eab68b" stroke="#4a2c2a" stroke-width="2.2" />
			<circle cx="70.2" cy="70.2" r="3.6" fill="#eab68b" stroke="#4a2c2a" stroke-width="2.2" />

			<!-- head -->
			<circle cx="36" cy="26.8" r="5.2" fill="#3e2a26" stroke="#4a2c2a" stroke-width="2" />
			<circle cx="52" cy="26.8" r="5.2" fill="#3e2a26" stroke="#4a2c2a" stroke-width="2" />
			<circle cx="44" cy="40" r="11.5" fill="#eab68b" stroke="#4a2c2a" stroke-width="2.2" />
			<path
				d="M32,41 C31,27.5 37,23.5 44,23.5 C51,23.5 57,27.5 56,41 C54.4,35.4 51.6,33.4 48.6,34 C45,36.2 39,36 36,34 C34.4,35.6 33,38 32,41 Z"
				fill="#3e2a26"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<circle cx="40.2" cy="41.4" r="1.8" fill="#2a1c19" />
			<circle cx="40.8" cy="40.8" r="0.6" fill="#fff" />
			<circle cx="48" cy="41.4" r="1.8" fill="#2a1c19" />
			<circle cx="48.6" cy="40.8" r="0.6" fill="#fff" />
			<path
				d="M36.8,38.2 Q39.2,36.9 41.6,38.2 M46.4,38.2 Q48.8,36.9 51.2,38.2"
				fill="none"
				stroke="#3e2a26"
				stroke-width="1.4"
				stroke-linecap="round"
			/>
			<circle cx="36.5" cy="45" r="2.1" fill="#e9725f" opacity="0.5" />
			<circle cx="51.7" cy="45" r="2.1" fill="#e9725f" opacity="0.5" />
			<path
				d="M44,42.8 Q45.2,44 46.4,42.8"
				fill="none"
				stroke="#c98a5c"
				stroke-width="1.5"
				stroke-linecap="round"
			/>
			<path
				d="M40.5,45.8 Q44.5,49.6 48,45.6"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linecap="round"
			/>

			<!-- speech bubble with heart -->
			<rect
				x="69"
				y="13"
				width="44"
				height="31"
				rx="15"
				fill="#fffaf0"
				stroke="#4a2c2a"
				stroke-width="2.4"
			/>
			<path d="M76.8,43.2 L71,53 L90.5,43.2 Z" fill="#fffaf0" />
			<path
				d="M77,44.3 L71,53 L90.3,44.3"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2.4"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
			<path
				class="ag-heart"
				d="M91,35.5 C83.5,30 83.8,23.6 87.8,22.8 C89.8,22.4 91,23.8 91,25 C91,23.8 92.2,22.4 94.2,22.8 C98.2,23.6 98.5,30 91,35.5 Z"
				fill="#ef6f6c"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<circle cx="87.6" cy="26" r="1" fill="#fff" opacity="0.75" />
			<path
				d="M78,28 C75,25.8 75,23.4 76.8,23 C77.8,22.8 78,23.6 78,24 C78,23.6 78.2,22.8 79.2,23 C81,23.4 81,25.8 78,28 Z"
				fill="#ffb3ad"
			/>
		{:else if scene === 'wait-turn'}
			<!-- soft wall + floor -->
			<rect x="1" y="1" width="118" height="118" fill="#dcf0e4" />
			<rect x="1" y="93" width="118" height="26" fill="#e8c496" />
			<line x1="1" y1="93" x2="119" y2="93" stroke="#d2a878" stroke-width="2" />

			<!-- bunting -->
			<path
				d="M6,11 Q60,23 114,11"
				fill="none"
				stroke="#b98a5e"
				stroke-width="2"
				stroke-linecap="round"
			/>
			<path
				d="M12.5,12.3 L27.6,14.8 L19.5,24.5 Z"
				fill="#ef7d6b"
				stroke="#4a2c2a"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>
			<path
				d="M27.6,14.8 L43,16.5 L34.8,26 Z"
				fill="#f6c445"
				stroke="#4a2c2a"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>
			<path
				d="M43,16.5 L58,17 L50,27.2 Z"
				fill="#5aa9e6"
				stroke="#4a2c2a"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>
			<path
				d="M58,17 L73,16.7 L66,27 Z"
				fill="#6fbf73"
				stroke="#4a2c2a"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>
			<path
				d="M73,16.7 L88,15.5 L81,25.8 Z"
				fill="#9b7ed9"
				stroke="#4a2c2a"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>
			<path
				d="M88,15.5 L103,13.2 L96,23.6 Z"
				fill="#f29a4a"
				stroke="#4a2c2a"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>

			<!-- shadows -->
			<ellipse cx="22" cy="102" rx="13" ry="2.6" fill="#4a2c2a" opacity="0.13" />
			<ellipse cx="50" cy="102" rx="13" ry="2.6" fill="#4a2c2a" opacity="0.13" />
			<ellipse cx="78" cy="102" rx="13" ry="2.6" fill="#4a2c2a" opacity="0.13" />

			<!-- stacking-ring table -->
			<ellipse cx="104" cy="102.5" rx="13" ry="2.6" fill="#4a2c2a" opacity="0.13" />
			<rect
				x="96"
				y="84"
				width="3.6"
				height="17"
				rx="1.6"
				fill="#b98352"
				stroke="#4a2c2a"
				stroke-width="1.8"
			/>
			<rect
				x="109.5"
				y="84"
				width="3.6"
				height="17"
				rx="1.6"
				fill="#b98352"
				stroke="#4a2c2a"
				stroke-width="1.8"
			/>
			<rect
				x="92"
				y="79"
				width="24"
				height="5.5"
				rx="2.6"
				fill="#e0b07a"
				stroke="#4a2c2a"
				stroke-width="2"
			/>
			<rect
				x="103.3"
				y="56"
				width="2.4"
				height="23"
				rx="1.2"
				fill="#d9a15f"
				stroke="#4a2c2a"
				stroke-width="1.5"
			/>
			<ellipse
				cx="104.5"
				cy="76.2"
				rx="8.6"
				ry="2.9"
				fill="#5aa9e6"
				stroke="#4a2c2a"
				stroke-width="1.8"
			/>
			<ellipse
				cx="104.5"
				cy="71.4"
				rx="6.8"
				ry="2.6"
				fill="#ef7d6b"
				stroke="#4a2c2a"
				stroke-width="1.8"
			/>
			<ellipse
				cx="104.5"
				cy="66.8"
				rx="5.2"
				ry="2.3"
				fill="#f6c445"
				stroke="#4a2c2a"
				stroke-width="1.8"
			/>
			<ellipse
				cx="104.5"
				cy="62.8"
				rx="3.8"
				ry="2"
				fill="#6fbf73"
				stroke="#4a2c2a"
				stroke-width="1.8"
			/>
			<circle cx="104.5" cy="58.4" r="2.9" fill="#ef7d6b" stroke="#4a2c2a" stroke-width="1.8" />

			<!-- kid A (back, pigtails) -->
			<circle cx="11.8" cy="60" r="3.4" fill="#b5562f" stroke="#4a2c2a" stroke-width="1.9" />
			<circle cx="32.2" cy="60" r="3.4" fill="#b5562f" stroke="#4a2c2a" stroke-width="1.9" />
			<rect
				x="15.8"
				y="83"
				width="5.6"
				height="14.5"
				rx="2.6"
				fill="#6a8fc7"
				stroke="#4a2c2a"
				stroke-width="1.9"
			/>
			<rect
				x="22.6"
				y="83"
				width="5.6"
				height="14.5"
				rx="2.6"
				fill="#6a8fc7"
				stroke="#4a2c2a"
				stroke-width="1.9"
			/>
			<rect
				x="13.8"
				y="95.5"
				width="8.4"
				height="6"
				rx="3"
				fill="#ef7d6b"
				stroke="#4a2c2a"
				stroke-width="1.9"
			/>
			<rect
				x="21.8"
				y="95.5"
				width="8.4"
				height="6"
				rx="3"
				fill="#ef7d6b"
				stroke="#4a2c2a"
				stroke-width="1.9"
			/>
			<rect x="13" y="64" width="18" height="21" rx="6" fill="#f6c445" />
			<path
				d="M18.5,64.8 L22,68.5 L25.5,64.8 Z"
				fill="#fff3df"
				stroke="#4a2c2a"
				stroke-width="1.6"
				stroke-linejoin="round"
			/>
			<rect
				x="13"
				y="64"
				width="18"
				height="21"
				rx="6"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2"
			/>
			<path
				d="M14,70 Q11.6,76.5 18,81.4"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.6"
				stroke-linecap="round"
			/>
			<path
				d="M14,70 Q11.6,76.5 18,81.4"
				fill="none"
				stroke="#f9d7b8"
				stroke-width="3.2"
				stroke-linecap="round"
			/>
			<path
				d="M14,68.5 L13.6,72.6"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.2"
				stroke-linecap="round"
			/>
			<path
				d="M14,68.5 L13.6,72.6"
				fill="none"
				stroke="#f6c445"
				stroke-width="4.2"
				stroke-linecap="round"
			/>
			<path
				d="M30,70 Q32.4,76.5 26,81.4"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.6"
				stroke-linecap="round"
			/>
			<path
				d="M30,70 Q32.4,76.5 26,81.4"
				fill="none"
				stroke="#f9d7b8"
				stroke-width="3.2"
				stroke-linecap="round"
			/>
			<path
				d="M30,68.5 L30.4,72.6"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.2"
				stroke-linecap="round"
			/>
			<path
				d="M30,68.5 L30.4,72.6"
				fill="none"
				stroke="#f6c445"
				stroke-width="4.2"
				stroke-linecap="round"
			/>
			<circle cx="20.2" cy="81.8" r="2.8" fill="#f9d7b8" stroke="#4a2c2a" stroke-width="1.9" />
			<circle cx="23.8" cy="81.8" r="2.8" fill="#f9d7b8" stroke="#4a2c2a" stroke-width="1.9" />
			<circle cx="22" cy="56" r="9.5" fill="#f9d7b8" stroke="#4a2c2a" stroke-width="2.1" />
			<path
				d="M12.8,57 C12,47.5 16.5,44.8 22,44.8 C27.5,44.8 32,47.5 31.2,57 C29.8,52.6 27.5,51.2 25,51.8 C22.2,53.6 18,53.4 15.8,51.8 C14.5,53.2 13.5,55 12.8,57 Z"
				fill="#b5562f"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<circle cx="19.2" cy="57.2" r="1.5" fill="#2a1c19" />
			<circle cx="19.6" cy="56.8" r="0.5" fill="#fff" />
			<circle cx="24.8" cy="57.2" r="1.5" fill="#2a1c19" />
			<circle cx="25.2" cy="56.8" r="0.5" fill="#fff" />
			<circle cx="16" cy="60.2" r="1.7" fill="#f29b8a" opacity="0.6" />
			<circle cx="28" cy="60.2" r="1.7" fill="#f29b8a" opacity="0.6" />
			<path
				d="M19.4,60.8 Q22,63.4 24.6,60.8"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="1.8"
				stroke-linecap="round"
			/>

			<!-- kid B (middle, hands behind back) -->
			<rect
				x="43.8"
				y="83"
				width="5.6"
				height="14.5"
				rx="2.6"
				fill="#8a5a3b"
				stroke="#4a2c2a"
				stroke-width="1.9"
			/>
			<rect
				x="50.6"
				y="83"
				width="5.6"
				height="14.5"
				rx="2.6"
				fill="#8a5a3b"
				stroke="#4a2c2a"
				stroke-width="1.9"
			/>
			<rect
				x="41.8"
				y="95.5"
				width="8.4"
				height="6"
				rx="3"
				fill="#fff3df"
				stroke="#4a2c2a"
				stroke-width="1.9"
			/>
			<rect
				x="49.8"
				y="95.5"
				width="8.4"
				height="6"
				rx="3"
				fill="#fff3df"
				stroke="#4a2c2a"
				stroke-width="1.9"
			/>
			<path
				d="M42,68.5 Q38.4,76 41.4,82.4"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.6"
				stroke-linecap="round"
			/>
			<path
				d="M42,68.5 Q38.4,76 41.4,82.4"
				fill="none"
				stroke="#c98a5c"
				stroke-width="3.2"
				stroke-linecap="round"
			/>
			<path
				d="M42,68 L41.2,72.4"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.2"
				stroke-linecap="round"
			/>
			<path
				d="M42,68 L41.2,72.4"
				fill="none"
				stroke="#4fa9a3"
				stroke-width="4.2"
				stroke-linecap="round"
			/>
			<path
				d="M58,68.5 Q61.6,76 58.6,82.4"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.6"
				stroke-linecap="round"
			/>
			<path
				d="M58,68.5 Q61.6,76 58.6,82.4"
				fill="none"
				stroke="#c98a5c"
				stroke-width="3.2"
				stroke-linecap="round"
			/>
			<path
				d="M58,68 L58.8,72.4"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.2"
				stroke-linecap="round"
			/>
			<path
				d="M58,68 L58.8,72.4"
				fill="none"
				stroke="#4fa9a3"
				stroke-width="4.2"
				stroke-linecap="round"
			/>
			<rect x="41" y="64" width="18" height="21" rx="6" fill="#4fa9a3" />
			<path
				d="M46.5,64.8 L50,68.5 L53.5,64.8 Z"
				fill="#fff3df"
				stroke="#4a2c2a"
				stroke-width="1.6"
				stroke-linejoin="round"
			/>
			<rect
				x="41"
				y="64"
				width="18"
				height="21"
				rx="6"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2"
			/>
			<circle cx="44.5" cy="49.2" r="3.4" fill="#2f2320" stroke="#4a2c2a" stroke-width="1.9" />
			<circle cx="50" cy="47.2" r="3.7" fill="#2f2320" stroke="#4a2c2a" stroke-width="1.9" />
			<circle cx="55.5" cy="49.2" r="3.4" fill="#2f2320" stroke="#4a2c2a" stroke-width="1.9" />
			<circle cx="50" cy="56" r="9.5" fill="#c98a5c" stroke="#4a2c2a" stroke-width="2.1" />
			<path
				d="M40.8,57 C40,47.5 44.5,44.8 50,44.8 C55.5,44.8 60,47.5 59.2,57 C57.8,52.8 55.5,51.4 53,52 C50.2,53.8 46,53.6 43.8,52 C42.5,53.4 41.5,55 40.8,57 Z"
				fill="#2f2320"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<circle cx="47.6" cy="57.2" r="1.5" fill="#1f1614" />
			<circle cx="48" cy="56.8" r="0.5" fill="#fff" />
			<circle cx="53.2" cy="57.2" r="1.5" fill="#1f1614" />
			<circle cx="53.6" cy="56.8" r="0.5" fill="#fff" />
			<path
				d="M44.2,54.2 Q46.6,53 49,54.2 M51.2,54.2 Q53.6,53 56,54.2"
				fill="none"
				stroke="#2f2320"
				stroke-width="1.3"
				stroke-linecap="round"
			/>
			<circle cx="44.2" cy="60.2" r="1.7" fill="#b5562f" opacity="0.45" />
			<circle cx="56.2" cy="60.2" r="1.7" fill="#b5562f" opacity="0.45" />
			<path
				d="M47.8,60.8 Q50.4,63.4 53,60.8"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="1.8"
				stroke-linecap="round"
			/>

			<!-- kid C (front, holding teddy) -->
			<rect
				x="71.8"
				y="83"
				width="5.6"
				height="14.5"
				rx="2.6"
				fill="#4e6fa8"
				stroke="#4a2c2a"
				stroke-width="1.9"
			/>
			<rect
				x="78.6"
				y="83"
				width="5.6"
				height="14.5"
				rx="2.6"
				fill="#4e6fa8"
				stroke="#4a2c2a"
				stroke-width="1.9"
			/>
			<rect
				x="69.8"
				y="95.5"
				width="8.4"
				height="6"
				rx="3"
				fill="#f6c445"
				stroke="#4a2c2a"
				stroke-width="1.9"
			/>
			<rect
				x="77.8"
				y="95.5"
				width="8.4"
				height="6"
				rx="3"
				fill="#f6c445"
				stroke="#4a2c2a"
				stroke-width="1.9"
			/>
			<rect x="69" y="64" width="18" height="21" rx="6" fill="#ef7d6b" />
			<path d="M69.4,70 H86.6 M69.4,75.5 H86.6" stroke="#ffe3c4" stroke-width="2.6" />
			<path
				d="M74.5,64.8 L78,68.5 L81.5,64.8 Z"
				fill="#fff3df"
				stroke="#4a2c2a"
				stroke-width="1.6"
				stroke-linejoin="round"
			/>
			<rect
				x="69"
				y="64"
				width="18"
				height="21"
				rx="6"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2"
			/>
			<path
				d="M69.6,70.5 Q67,77.5 73,80.8"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.6"
				stroke-linecap="round"
			/>
			<path
				d="M69.6,70.5 Q67,77.5 73,80.8"
				fill="none"
				stroke="#eab68b"
				stroke-width="3.2"
				stroke-linecap="round"
			/>
			<path
				d="M69.6,68.5 L68.4,73.4"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.2"
				stroke-linecap="round"
			/>
			<path
				d="M69.6,68.5 L68.4,73.4"
				fill="none"
				stroke="#ef7d6b"
				stroke-width="4.2"
				stroke-linecap="round"
			/>
			<path
				d="M86.4,70.5 Q89,77.5 83,80.8"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.6"
				stroke-linecap="round"
			/>
			<path
				d="M86.4,70.5 Q89,77.5 83,80.8"
				fill="none"
				stroke="#eab68b"
				stroke-width="3.2"
				stroke-linecap="round"
			/>
			<path
				d="M86.4,68.5 L87.6,73.4"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.2"
				stroke-linecap="round"
			/>
			<path
				d="M86.4,68.5 L87.6,73.4"
				fill="none"
				stroke="#ef7d6b"
				stroke-width="4.2"
				stroke-linecap="round"
			/>
			<!-- teddy -->
			<ellipse
				cx="78"
				cy="84.4"
				rx="5.2"
				ry="4.8"
				fill="#c48a55"
				stroke="#4a2c2a"
				stroke-width="1.9"
			/>
			<ellipse cx="78" cy="85.2" rx="2.6" ry="2.6" fill="#e8c9a0" />
			<ellipse
				cx="74.2"
				cy="88.2"
				rx="2.4"
				ry="1.8"
				fill="#a8703f"
				stroke="#4a2c2a"
				stroke-width="1.6"
			/>
			<ellipse
				cx="81.8"
				cy="88.2"
				rx="2.4"
				ry="1.8"
				fill="#a8703f"
				stroke="#4a2c2a"
				stroke-width="1.6"
			/>
			<circle cx="74.4" cy="72.4" r="2.2" fill="#c48a55" stroke="#4a2c2a" stroke-width="1.8" />
			<circle cx="81.6" cy="72.4" r="2.2" fill="#c48a55" stroke="#4a2c2a" stroke-width="1.8" />
			<circle cx="74.4" cy="72.4" r="1" fill="#e8c9a0" />
			<circle cx="81.6" cy="72.4" r="1" fill="#e8c9a0" />
			<circle cx="78" cy="75.6" r="4.7" fill="#c48a55" stroke="#4a2c2a" stroke-width="1.9" />
			<ellipse cx="78" cy="77.2" rx="2.1" ry="1.6" fill="#f0d6b0" />
			<circle cx="78" cy="76.4" r="0.8" fill="#4a2c2a" />
			<circle cx="76.4" cy="74.8" r="0.8" fill="#4a2c2a" />
			<circle cx="79.6" cy="74.8" r="0.8" fill="#4a2c2a" />
			<circle cx="73.8" cy="80.8" r="2.8" fill="#eab68b" stroke="#4a2c2a" stroke-width="1.9" />
			<circle cx="82.2" cy="80.8" r="2.8" fill="#eab68b" stroke="#4a2c2a" stroke-width="1.9" />
			<!-- head -->
			<circle cx="78" cy="56" r="9.5" fill="#eab68b" stroke="#4a2c2a" stroke-width="2.1" />
			<path
				d="M68.8,57 C68,47.5 72.5,44.8 78,44.8 C83.5,44.8 88,47.5 87.2,57 C85.8,52.8 83.5,51.4 81,52 C78.2,53.8 74,53.6 71.8,52 C70.5,53.4 69.5,55 68.8,57 Z"
				fill="#a86b3c"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<path
				d="M76,45.8 Q77.5,41.5 81.5,43.5 Q80,45.4 80.5,46.6 Z"
				fill="#a86b3c"
				stroke="#4a2c2a"
				stroke-width="1.9"
				stroke-linejoin="round"
			/>
			<circle cx="75.2" cy="57.4" r="1.5" fill="#2a1c19" />
			<circle cx="75.6" cy="57" r="0.5" fill="#fff" />
			<circle cx="80.8" cy="57.4" r="1.5" fill="#2a1c19" />
			<circle cx="81.2" cy="57" r="0.5" fill="#fff" />
			<circle cx="72" cy="60.4" r="1.7" fill="#f29b8a" opacity="0.6" />
			<circle cx="84" cy="60.4" r="1.7" fill="#f29b8a" opacity="0.6" />
			<path
				d="M75,60.8 Q78,64.8 81,60.8 Z"
				fill="#8c3b36"
				stroke="#4a2c2a"
				stroke-width="1.7"
				stroke-linejoin="round"
			/>
		{:else if scene === 'snatch'}
			<!-- cool wall + floor -->
			<rect x="1" y="1" width="118" height="118" fill="#e7e9fb" />
			<rect x="1" y="94" width="118" height="25" fill="#d9b58c" />
			<line x1="1" y1="94" x2="119" y2="94" stroke="#c09a70" stroke-width="2" />

			<!-- shadows -->
			<ellipse cx="30" cy="102" rx="18" ry="3" fill="#4a2c2a" opacity="0.13" />
			<ellipse cx="90" cy="102" rx="18" ry="3" fill="#4a2c2a" opacity="0.13" />
			<ellipse cx="60" cy="91" rx="10" ry="2.2" fill="#4a2c2a" opacity="0.12" />

			<!-- left child (toy owner) -->
			<rect
				x="21"
				y="74"
				width="8.5"
				height="24"
				rx="4.2"
				fill="#4e6fa8"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="30.5"
				y="74"
				width="8.5"
				height="24"
				rx="4.2"
				fill="#4e6fa8"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="17"
				y="95"
				width="13"
				height="7"
				rx="3.5"
				fill="#ef7d6b"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="30.5"
				y="95"
				width="13"
				height="7"
				rx="3.5"
				fill="#ef7d6b"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="26.5"
				y="49"
				width="7"
				height="8"
				rx="2.5"
				fill="#f9d7b8"
				stroke="#4a2c2a"
				stroke-width="2"
			/>
			<rect x="18" y="54" width="24" height="25" rx="7" fill="#6fbf73" />
			<path
				d="M24,54.8 L30,60 L36,54.8 Z"
				fill="#fff3df"
				stroke="#4a2c2a"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>
			<rect
				x="18"
				y="54"
				width="24"
				height="25"
				rx="7"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>

			<!-- left child's reaching arms -->
			<path
				d="M40.5,58 L44,59.8"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.4"
				stroke-linecap="round"
			/>
			<path
				d="M40.5,58 L44,59.8"
				fill="none"
				stroke="#6fbf73"
				stroke-width="4.2"
				stroke-linecap="round"
			/>
			<path
				d="M44,59.8 L49.6,64.4"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.4"
				stroke-linecap="round"
			/>
			<path
				d="M44,59.8 L49.6,64.4"
				fill="none"
				stroke="#f9d7b8"
				stroke-width="3"
				stroke-linecap="round"
			/>
			<path
				d="M40.5,64.5 L44,66.2"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.4"
				stroke-linecap="round"
			/>
			<path
				d="M40.5,64.5 L44,66.2"
				fill="none"
				stroke="#6fbf73"
				stroke-width="4.2"
				stroke-linecap="round"
			/>
			<path
				d="M44,66.2 L49.6,71.4"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.4"
				stroke-linecap="round"
			/>
			<path
				d="M44,66.2 L49.6,71.4"
				fill="none"
				stroke="#f9d7b8"
				stroke-width="3"
				stroke-linecap="round"
			/>

			<!-- left child head (blonde bob, sad/surprised) -->
			<circle cx="30" cy="40" r="11.5" fill="#f9d7b8" stroke="#4a2c2a" stroke-width="2.2" />
			<path
				d="M18.5,40 Q17,47 21.5,49.5 Q21.5,44 22.5,40 Z"
				fill="#e8b84a"
				stroke="#4a2c2a"
				stroke-width="1.9"
				stroke-linejoin="round"
			/>
			<path
				d="M41.5,40 Q43,47 38.5,49.5 Q38.5,44 37.5,40 Z"
				fill="#e8b84a"
				stroke="#4a2c2a"
				stroke-width="1.9"
				stroke-linejoin="round"
			/>
			<path
				d="M18,41 C17,27.5 23.5,23.5 30,23.5 C36.5,23.5 43,27.5 42,41 C40.4,35.4 37.6,33.2 34.6,33.8 C31.2,36.2 25.4,36.2 22,33.8 C19.8,35.4 18.8,38 18,41 Z"
				fill="#e8b84a"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<path
				d="M22.8,36.2 Q25.4,34.4 28,34.6 M37.2,36.2 Q34.6,34.4 32,34.6"
				fill="none"
				stroke="#6b4a16"
				stroke-width="1.6"
				stroke-linecap="round"
			/>
			<circle cx="26" cy="41" r="2.2" fill="#2a1c19" />
			<circle cx="26.7" cy="40.3" r="0.7" fill="#fff" />
			<circle cx="34" cy="41" r="2.2" fill="#2a1c19" />
			<circle cx="34.7" cy="40.3" r="0.7" fill="#fff" />
			<circle cx="22.8" cy="45.2" r="1.9" fill="#f29b8a" opacity="0.6" />
			<circle cx="37.2" cy="45.2" r="1.9" fill="#f29b8a" opacity="0.6" />
			<path
				d="M25.8,48.4 Q30,43.6 34.2,48.4 Q30,51.6 25.8,48.4 Z"
				fill="#8c3b36"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<path
				d="M20.2,44 Q17.8,47.8 20.2,49.4 Q22.6,47.8 20.2,44 Z"
				fill="#7ec8e8"
				stroke="#4a9cc8"
				stroke-width="1.4"
			/>

			<!-- teddy being pulled -->
			<path
				d="M53,68.5 L47.5,67.5"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.6"
				stroke-linecap="round"
			/>
			<path
				d="M53,68.5 L47.5,67.5"
				fill="none"
				stroke="#c48a55"
				stroke-width="3.2"
				stroke-linecap="round"
			/>
			<path
				d="M67,68.5 L71.5,67.5"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.6"
				stroke-linecap="round"
			/>
			<path
				d="M67,68.5 L71.5,67.5"
				fill="none"
				stroke="#c48a55"
				stroke-width="3.2"
				stroke-linecap="round"
			/>
			<circle cx="53.4" cy="53.8" r="3.3" fill="#c48a55" stroke="#4a2c2a" stroke-width="2.2" />
			<circle cx="66.6" cy="53.8" r="3.3" fill="#c48a55" stroke="#4a2c2a" stroke-width="2.2" />
			<circle cx="53.6" cy="54" r="1.6" fill="#f0d6b0" />
			<circle cx="66.4" cy="54" r="1.6" fill="#f0d6b0" />
			<ellipse
				cx="55.2"
				cy="85.2"
				rx="3.8"
				ry="2.8"
				fill="#c48a55"
				stroke="#4a2c2a"
				stroke-width="2"
			/>
			<ellipse
				cx="64.8"
				cy="85.2"
				rx="3.8"
				ry="2.8"
				fill="#c48a55"
				stroke="#4a2c2a"
				stroke-width="2"
			/>
			<ellipse cx="55.2" cy="85.4" rx="1.8" ry="1.2" fill="#f0d6b0" />
			<ellipse cx="64.8" cy="85.4" rx="1.8" ry="1.2" fill="#f0d6b0" />
			<ellipse
				cx="60"
				cy="76"
				rx="8.8"
				ry="9.2"
				fill="#c48a55"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<ellipse cx="60" cy="77.2" rx="4.8" ry="5.4" fill="#e8c9a0" />
			<circle cx="60" cy="60" r="8.6" fill="#c48a55" stroke="#4a2c2a" stroke-width="2.2" />
			<ellipse cx="60" cy="62.8" rx="3.8" ry="2.9" fill="#f0d6b0" />
			<ellipse cx="60" cy="61.2" rx="1.6" ry="1" fill="#3e2a26" />
			<path
				d="M58.2,64.8 Q60,63.6 61.8,64.8"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="1.4"
				stroke-linecap="round"
			/>
			<circle cx="56.4" cy="58.4" r="1.5" fill="#3e2a26" />
			<circle cx="56.8" cy="58" r="0.45" fill="#fff" />
			<circle cx="63.6" cy="58.4" r="1.5" fill="#3e2a26" />
			<circle cx="64" cy="58" r="0.45" fill="#fff" />
			<path
				d="M54.6,55.8 Q56.2,54.8 57.8,55.6 M65.4,55.8 Q63.8,54.8 62.2,55.6"
				fill="none"
				stroke="#8a5a3b"
				stroke-width="1.2"
				stroke-linecap="round"
			/>
			<path
				d="M60,68.6 L55.6,66.4 L55.6,70.8 Z M60,68.6 L64.4,66.4 L64.4,70.8 Z"
				fill="#ef6f6c"
				stroke="#4a2c2a"
				stroke-width="1.5"
				stroke-linejoin="round"
			/>
			<circle cx="60" cy="68.6" r="1.5" fill="#ef6f6c" stroke="#4a2c2a" stroke-width="1.3" />

			<!-- left child hands gripping teddy's arm -->
			<circle cx="49.8" cy="65.6" r="3.2" fill="#f9d7b8" stroke="#4a2c2a" stroke-width="2.2" />
			<circle cx="50" cy="71.6" r="3.2" fill="#f9d7b8" stroke="#4a2c2a" stroke-width="2.2" />

			<!-- tug burst marks -->
			<path
				d="M55,49.5 L52.2,45.8 M60,47.8 V43.2 M65,49.5 L67.8,45.8 M51.5,58 L48.2,55.8 M68.5,58 L71.8,55.8"
				fill="none"
				stroke="#f29a4a"
				stroke-width="2.4"
				stroke-linecap="round"
			/>

			<!-- right child (grabber) -->
			<rect
				x="81"
				y="74"
				width="8.5"
				height="24"
				rx="4.2"
				fill="#5a4a6a"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="91"
				y="74"
				width="8.5"
				height="24"
				rx="4.2"
				fill="#5a4a6a"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="77"
				y="95"
				width="13"
				height="7"
				rx="3.5"
				fill="#f6c445"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="90.5"
				y="95"
				width="13"
				height="7"
				rx="3.5"
				fill="#f6c445"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="86.5"
				y="49"
				width="7"
				height="8"
				rx="2.5"
				fill="#eab68b"
				stroke="#4a2c2a"
				stroke-width="2"
			/>
			<rect x="78" y="54" width="24" height="25" rx="7" fill="#ef7d6b" />
			<rect
				x="91"
				y="64.5"
				width="7"
				height="6"
				rx="1.5"
				fill="#ffd166"
				stroke="#4a2c2a"
				stroke-width="1.6"
			/>
			<path
				d="M85.5,55 Q90,60.5 94.5,55"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linecap="round"
			/>
			<rect
				x="78"
				y="54"
				width="24"
				height="25"
				rx="7"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<path
				d="M79.5,58 L76,59.6"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.4"
				stroke-linecap="round"
			/>
			<path
				d="M79.5,58 L76,59.6"
				fill="none"
				stroke="#ef7d6b"
				stroke-width="4.2"
				stroke-linecap="round"
			/>
			<path
				d="M76,59.6 L69,64.8"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.4"
				stroke-linecap="round"
			/>
			<path
				d="M76,59.6 L69,64.8"
				fill="none"
				stroke="#eab68b"
				stroke-width="3"
				stroke-linecap="round"
			/>
			<path
				d="M79.5,64.5 L76,66.2"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.4"
				stroke-linecap="round"
			/>
			<path
				d="M79.5,64.5 L76,66.2"
				fill="none"
				stroke="#ef7d6b"
				stroke-width="4.2"
				stroke-linecap="round"
			/>
			<path
				d="M76,66.2 L69,71.2"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.4"
				stroke-linecap="round"
			/>
			<path
				d="M76,66.2 L69,71.2"
				fill="none"
				stroke="#eab68b"
				stroke-width="3"
				stroke-linecap="round"
			/>
			<circle cx="67.4" cy="65" r="3.2" fill="#eab68b" stroke="#4a2c2a" stroke-width="2.2" />
			<circle cx="67.6" cy="71.8" r="3.2" fill="#eab68b" stroke="#4a2c2a" stroke-width="2.2" />
			<circle cx="89" cy="40" r="11.5" fill="#eab68b" stroke="#4a2c2a" stroke-width="2.2" />
			<path
				d="M77,41 C76,27.5 82.5,23.5 89,23.5 C95.5,23.5 102,27.5 101,41 C99.4,35.4 96.6,33.2 93.6,33.8 C90.2,36.2 84.4,36.2 81,33.8 C78.8,35.4 77.8,38 77,41 Z"
				fill="#2f2320"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<path
				d="M84,25 L86,19.5 L89,24 Z M89,24 L93,20 L95,25.5 Z"
				fill="#2f2320"
				stroke="#4a2c2a"
				stroke-width="1.9"
				stroke-linejoin="round"
			/>
			<path
				d="M81.5,35.8 Q84,36.2 86.6,37.8 M96.5,35.8 Q94,36.2 91.4,37.8"
				fill="none"
				stroke="#2f2320"
				stroke-width="2"
				stroke-linecap="round"
			/>
			<circle cx="84.4" cy="41.4" r="1.8" fill="#2a1c19" />
			<circle cx="85" cy="40.8" r="0.6" fill="#fff" />
			<circle cx="92.8" cy="41.4" r="1.8" fill="#2a1c19" />
			<circle cx="93.4" cy="40.8" r="0.6" fill="#fff" />
			<circle cx="81" cy="45" r="2" fill="#f29b8a" opacity="0.5" />
			<circle cx="97" cy="45" r="2" fill="#f29b8a" opacity="0.5" />
			<path
				d="M85.4,47.4 Q89,44.4 92.6,47.4"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linecap="round"
			/>
			<path
				d="M106,62 H112 M107,68 H112 M105.5,74 H111"
				fill="none"
				stroke="#f29a4a"
				stroke-width="2.2"
				stroke-linecap="round"
			/>
		{:else if scene === 'push-in'}
			<!-- pale wall + floor -->
			<rect x="1" y="1" width="118" height="118" fill="#dcecfb" />
			<rect x="1" y="94" width="118" height="25" fill="#e8c496" />
			<line x1="1" y1="94" x2="119" y2="94" stroke="#d2a878" stroke-width="2" />

			<!-- queue post + rope -->
			<ellipse cx="8" cy="102" rx="6.5" ry="2.2" fill="#4a2c2a" opacity="0.13" />
			<rect
				x="6.4"
				y="66"
				width="3.2"
				height="35"
				rx="1.6"
				fill="#e0b07a"
				stroke="#4a2c2a"
				stroke-width="1.9"
			/>
			<ellipse
				cx="8"
				cy="101.2"
				rx="6.5"
				ry="2.4"
				fill="#b98352"
				stroke="#4a2c2a"
				stroke-width="1.9"
			/>
			<circle cx="8" cy="65" r="3.4" fill="#f6c445" stroke="#4a2c2a" stroke-width="1.9" />
			<path
				d="M9.5,68 Q18,78 26,73"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="4.2"
				stroke-linecap="round"
			/>
			<path
				d="M9.5,68 Q18,78 26,73"
				fill="none"
				stroke="#ef7d6b"
				stroke-width="2.2"
				stroke-linecap="round"
			/>

			<!-- surprised child in line -->
			<ellipse cx="34" cy="102" rx="18" ry="3" fill="#4a2c2a" opacity="0.13" />
			<rect
				x="25"
				y="74"
				width="8.5"
				height="24"
				rx="4.2"
				fill="#5a4a6a"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="35"
				y="74"
				width="8.5"
				height="24"
				rx="4.2"
				fill="#5a4a6a"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="21"
				y="95"
				width="13"
				height="7"
				rx="3.5"
				fill="#fff3df"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="34.5"
				y="95"
				width="13"
				height="7"
				rx="3.5"
				fill="#fff3df"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="30.5"
				y="49"
				width="7"
				height="8"
				rx="2.5"
				fill="#eab68b"
				stroke="#4a2c2a"
				stroke-width="2"
			/>
			<rect x="22" y="54" width="24" height="25" rx="7" fill="#6fbf73" />
			<path
				d="M28,54.8 L34,60 L40,54.8 Z"
				fill="#fff3df"
				stroke="#4a2c2a"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>
			<rect
				x="22"
				y="54"
				width="24"
				height="25"
				rx="7"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<!-- startled arms -->
			<path
				d="M23.5,59 L19.5,62.4"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.4"
				stroke-linecap="round"
			/>
			<path
				d="M23.5,59 L19.5,62.4"
				fill="none"
				stroke="#6fbf73"
				stroke-width="4.2"
				stroke-linecap="round"
			/>
			<path
				d="M19.5,62.4 L15.8,57.6"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.4"
				stroke-linecap="round"
			/>
			<path
				d="M19.5,62.4 L15.8,57.6"
				fill="none"
				stroke="#eab68b"
				stroke-width="3"
				stroke-linecap="round"
			/>
			<circle cx="15.4" cy="55.6" r="3.3" fill="#eab68b" stroke="#4a2c2a" stroke-width="2.2" />
			<path
				d="M44.5,59 L48.5,62.4"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.4"
				stroke-linecap="round"
			/>
			<path
				d="M44.5,59 L48.5,62.4"
				fill="none"
				stroke="#6fbf73"
				stroke-width="4.2"
				stroke-linecap="round"
			/>
			<path
				d="M48.5,62.4 L51.2,57.8"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.4"
				stroke-linecap="round"
			/>
			<path
				d="M48.5,62.4 L51.2,57.8"
				fill="none"
				stroke="#eab68b"
				stroke-width="3"
				stroke-linecap="round"
			/>
			<circle cx="51.8" cy="55.6" r="3.3" fill="#eab68b" stroke="#4a2c2a" stroke-width="2.2" />
			<!-- head with ponytail -->
			<path
				d="M23.5,33 Q14.5,31 13.5,40 Q15.5,47 23,45 Z"
				fill="#b5562f"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<circle cx="34" cy="40" r="11.5" fill="#eab68b" stroke="#4a2c2a" stroke-width="2.2" />
			<path
				d="M22,41 C21,27.5 27.5,23.5 34,23.5 C40.5,23.5 47,27.5 46,41 C44.4,35.4 41.6,33.2 38.6,33.8 C35.2,36.2 29.4,36.2 26,33.8 C23.8,35.4 22.8,38 22,41 Z"
				fill="#b5562f"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<circle cx="23.8" cy="35.2" r="1.6" fill="#f6c445" stroke="#4a2c2a" stroke-width="1.1" />
			<path
				d="M26.6,35.2 Q29,33.4 31.6,34.6 M41.4,35.2 Q39,33.4 36.4,34.6"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="1.6"
				stroke-linecap="round"
			/>
			<circle cx="29.8" cy="41" r="2.2" fill="#2a1c19" />
			<circle cx="30.5" cy="40.3" r="0.7" fill="#fff" />
			<circle cx="38.2" cy="41" r="2.2" fill="#2a1c19" />
			<circle cx="38.9" cy="40.3" r="0.7" fill="#fff" />
			<circle cx="26.2" cy="45.2" r="1.9" fill="#f29b8a" opacity="0.55" />
			<circle cx="41.8" cy="45.2" r="1.9" fill="#f29b8a" opacity="0.55" />
			<ellipse
				cx="34"
				cy="47.6"
				rx="2.7"
				ry="3.3"
				fill="#8c3b36"
				stroke="#4a2c2a"
				stroke-width="1.9"
			/>
			<path
				d="M47,30 L50,27 M48,34.5 L52,33.5"
				fill="none"
				stroke="#f29a4a"
				stroke-width="2.2"
				stroke-linecap="round"
			/>

			<!-- cutting-in child (lunging) -->
			<path
				d="M73,78 L63,95"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="9.6"
				stroke-linecap="round"
			/>
			<path
				d="M73,78 L63,95"
				fill="none"
				stroke="#4e6fa8"
				stroke-width="6.2"
				stroke-linecap="round"
			/>
			<rect
				x="53.5"
				y="93"
				width="13"
				height="7"
				rx="3.5"
				fill="#f6c445"
				stroke="#4a2c2a"
				stroke-width="2.2"
				transform="rotate(-18 60 96.5)"
			/>
			<path
				d="M77,78 L86.5,95.5"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="9.6"
				stroke-linecap="round"
			/>
			<path
				d="M77,78 L86.5,95.5"
				fill="none"
				stroke="#4e6fa8"
				stroke-width="6.2"
				stroke-linecap="round"
			/>
			<rect
				x="82.5"
				y="95.5"
				width="13.5"
				height="7"
				rx="3.5"
				fill="#f6c445"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<g transform="rotate(7 76 80)">
				<!-- back arm -->
				<path
					d="M68,60.5 Q62.5,65 61,71"
					fill="none"
					stroke="#4a2c2a"
					stroke-width="5.6"
					stroke-linecap="round"
				/>
				<path
					d="M68,60.5 Q62.5,65 61,71"
					fill="none"
					stroke="#f9d7b8"
					stroke-width="3.2"
					stroke-linecap="round"
				/>
				<path
					d="M68,60.5 L64.6,63.6"
					fill="none"
					stroke="#4a2c2a"
					stroke-width="7.4"
					stroke-linecap="round"
				/>
				<path
					d="M68,60.5 L64.6,63.6"
					fill="none"
					stroke="#ef7d6b"
					stroke-width="4.2"
					stroke-linecap="round"
				/>
				<circle cx="60.6" cy="72.4" r="3.1" fill="#f9d7b8" stroke="#4a2c2a" stroke-width="2.2" />
				<!-- torso -->
				<rect x="66" y="54" width="23" height="25" rx="7" fill="#ef7d6b" />
				<path d="M66.5,63.5 H88.5 M66.5,69 H88.5" stroke="#ffd166" stroke-width="3" />
				<path
					d="M72.5,54.8 L77.5,60 L82.5,54.8 Z"
					fill="#fff3df"
					stroke="#4a2c2a"
					stroke-width="1.8"
					stroke-linejoin="round"
				/>
				<rect
					x="66"
					y="54"
					width="23"
					height="25"
					rx="7"
					fill="none"
					stroke="#4a2c2a"
					stroke-width="2.2"
				/>
				<!-- neck -->
				<rect
					x="73.5"
					y="49"
					width="7"
					height="8"
					rx="2.5"
					fill="#f9d7b8"
					stroke="#4a2c2a"
					stroke-width="2"
				/>
				<!-- head -->
				<circle cx="77" cy="40" r="11.5" fill="#f9d7b8" stroke="#4a2c2a" stroke-width="2.3" />
				<path
					d="M65,41 C64,27.5 70.5,23.5 77,23.5 C83.5,23.5 90,27.5 89,41 C87.4,35.4 84.6,33.2 81.6,33.8 C78.2,36.2 72.4,36.2 69,33.8 C66.8,35.4 65.8,38 65,41 Z"
					fill="#2f2320"
					stroke="#4a2c2a"
					stroke-width="2"
					stroke-linejoin="round"
				/>
				<path
					d="M72,25 L73.5,19.5 L77,23.5 Z M77,23.5 L81,19 L83.5,24.8 Z"
					fill="#2f2320"
					stroke="#4a2c2a"
					stroke-width="1.9"
					stroke-linejoin="round"
				/>
				<path
					d="M68.8,36.4 Q71.4,35 74,36.6 M80.2,36.2 Q77.6,35 75,36.6"
					fill="none"
					stroke="#2f2320"
					stroke-width="1.7"
					stroke-linecap="round"
				/>
				<circle cx="74.2" cy="41.2" r="1.8" fill="#2a1c19" />
				<circle cx="74.8" cy="40.6" r="0.6" fill="#fff" />
				<circle cx="81" cy="41.2" r="1.8" fill="#2a1c19" />
				<circle cx="81.6" cy="40.6" r="0.6" fill="#fff" />
				<circle cx="70" cy="45" r="2" fill="#f29b8a" opacity="0.55" />
				<circle cx="84" cy="45" r="2" fill="#f29b8a" opacity="0.55" />
				<path
					d="M72.6,46 Q77.2,50.8 81.8,45.4"
					fill="none"
					stroke="#4a2c2a"
					stroke-width="2.1"
					stroke-linecap="round"
				/>
				<!-- reaching arm -->
				<path
					d="M86,59.5 Q88.5,60 91.4,62.4"
					fill="none"
					stroke="#4a2c2a"
					stroke-width="5.8"
					stroke-linecap="round"
				/>
				<path
					d="M86,59.5 Q88.5,60 91.4,62.4"
					fill="none"
					stroke="#f9d7b8"
					stroke-width="3.3"
					stroke-linecap="round"
				/>
				<path
					d="M86,59.5 L90,60.2"
					fill="none"
					stroke="#4a2c2a"
					stroke-width="7.6"
					stroke-linecap="round"
				/>
				<path
					d="M86,59.5 L90,60.2"
					fill="none"
					stroke="#ef7d6b"
					stroke-width="4.4"
					stroke-linecap="round"
				/>
				<circle cx="92.8" cy="63.2" r="3.6" fill="#f9d7b8" stroke="#4a2c2a" stroke-width="2.2" />
				<path
					d="M95,61.2 L97.6,59.8 M95.8,63.4 H99 M95,65.4 L97.6,66.8"
					fill="none"
					stroke="#4a2c2a"
					stroke-width="4.2"
					stroke-linecap="round"
				/>
				<path
					d="M95,61.2 L97.6,59.8 M95.8,63.4 H99 M95,65.4 L97.6,66.8"
					fill="none"
					stroke="#f9d7b8"
					stroke-width="2"
					stroke-linecap="round"
				/>
			</g>

			<!-- speed lines -->
			<path
				d="M58,44 H65 M56,48.5 H62.5 M60,53 H64.5"
				fill="none"
				stroke="#f29a4a"
				stroke-width="2.3"
				stroke-linecap="round"
			/>

			<!-- little puffs by the stride -->
			<circle cx="69.5" cy="103.5" r="3" fill="#fff8ec" stroke="#4a2c2a" stroke-width="1.7" />
			<circle cx="74" cy="105" r="2.2" fill="#fff8ec" stroke="#4a2c2a" stroke-width="1.7" />

			<!-- table with toy car -->
			<ellipse cx="104" cy="102.5" rx="11" ry="2.4" fill="#4a2c2a" opacity="0.13" />
			<rect
				x="95.5"
				y="84"
				width="3.4"
				height="16"
				rx="1.5"
				fill="#b98352"
				stroke="#4a2c2a"
				stroke-width="1.8"
			/>
			<rect
				x="109.5"
				y="84"
				width="3.4"
				height="16"
				rx="1.5"
				fill="#b98352"
				stroke="#4a2c2a"
				stroke-width="1.8"
			/>
			<rect
				x="92"
				y="79"
				width="24"
				height="5.5"
				rx="2.6"
				fill="#e0b07a"
				stroke="#4a2c2a"
				stroke-width="2"
			/>
			<ellipse cx="104.2" cy="78.6" rx="7.5" ry="1.3" fill="#4a2c2a" opacity="0.15" />
			<path
				d="M103.4,70.6 L105.2,65.9 Q105.6,65 106.6,65 L109.4,65 Q110.4,65 111,65.9 L112.8,70.6 Z"
				fill="#ffd166"
				stroke="#4a2c2a"
				stroke-width="1.9"
				stroke-linejoin="round"
			/>
			<rect x="106.2" y="66.6" width="3.2" height="2.6" rx="0.8" fill="#bfe3f7" />
			<rect
				x="99"
				y="70.4"
				width="16.4"
				height="6.6"
				rx="3.2"
				fill="#ef5a52"
				stroke="#4a2c2a"
				stroke-width="1.9"
			/>
			<circle cx="103" cy="77" r="2.5" fill="#3e2a26" stroke="#4a2c2a" stroke-width="1.5" />
			<circle cx="103" cy="77" r="0.9" fill="#f6c445" />
			<circle cx="111.2" cy="77" r="2.5" fill="#3e2a26" stroke="#4a2c2a" stroke-width="1.5" />
			<circle cx="111.2" cy="77" r="0.9" fill="#f6c445" />
		{:else}
			<!-- warm kitchen wall + floor -->
			<rect x="1" y="1" width="118" height="118" fill="#fdf0d8" />
			<rect x="70" y="42" width="48" height="38" fill="#fbe6c8" />
			<path
				d="M70,54 H118 M70,66 H118 M86,42 V80 M102,42 V80"
				fill="none"
				stroke="#f3d6b0"
				stroke-width="1.6"
			/>
			<rect x="1" y="96" width="118" height="23" fill="#e8c496" />
			<line x1="1" y1="96" x2="119" y2="96" stroke="#d2a878" stroke-width="2" />

			<!-- counter -->
			<ellipse cx="95" cy="105.5" rx="25" ry="3" fill="#4a2c2a" opacity="0.14" />
			<rect
				x="76"
				y="85"
				width="39"
				height="20"
				rx="2.5"
				fill="#c9905a"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="80"
				y="88.5"
				width="31"
				height="13"
				rx="2"
				fill="#dba66d"
				stroke="#4a2c2a"
				stroke-width="1.7"
			/>
			<circle cx="106.5" cy="95" r="1.8" fill="#f6c445" stroke="#4a2c2a" stroke-width="1.2" />
			<rect
				x="72"
				y="79"
				width="45"
				height="6.5"
				rx="2.8"
				fill="#e0b07a"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>

			<!-- open cookie jar -->
			<ellipse cx="98" cy="79.5" rx="10" ry="1.6" fill="#4a2c2a" opacity="0.16" />
			<rect x="87" y="53" width="22" height="26" rx="5" fill="#e3f3f9" />
			<circle cx="94" cy="70.5" r="4.2" fill="#d9a066" />
			<circle cx="92.7" cy="69.2" r="0.9" fill="#7a4a2b" />
			<circle cx="95.5" cy="71.8" r="0.8" fill="#7a4a2b" />
			<circle cx="103.5" cy="70.8" r="4.2" fill="#d9a066" />
			<circle cx="102.2" cy="69.5" r="0.9" fill="#7a4a2b" />
			<circle cx="105.1" cy="72" r="0.8" fill="#7a4a2b" />
			<circle cx="98.8" cy="63.4" r="4.2" fill="#d9a066" />
			<circle cx="97.3" cy="62.1" r="0.9" fill="#7a4a2b" />
			<circle cx="100.4" cy="64.5" r="0.8" fill="#7a4a2b" />
			<path
				d="M90.2,59 V64 M106.2,61 V65"
				fill="none"
				stroke="#fff"
				stroke-width="2"
				stroke-linecap="round"
				opacity="0.9"
			/>
			<rect
				x="87"
				y="53"
				width="22"
				height="26"
				rx="5"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<ellipse
				cx="98"
				cy="54"
				rx="11"
				ry="3.4"
				fill="#eef8fb"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>

			<!-- sneaking child -->
			<ellipse cx="42" cy="105" rx="19" ry="3" fill="#4a2c2a" opacity="0.13" />
			<rect
				x="32.5"
				y="78"
				width="8.5"
				height="21"
				rx="4.2"
				fill="#4e6fa8"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="42.5"
				y="78"
				width="8.5"
				height="21"
				rx="4.2"
				fill="#4e6fa8"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="28.5"
				y="96.5"
				width="13"
				height="7"
				rx="3.5"
				fill="#f6c445"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<rect
				x="42.5"
				y="95.5"
				width="13.5"
				height="7"
				rx="3.5"
				fill="#f6c445"
				stroke="#4a2c2a"
				stroke-width="2.2"
				transform="rotate(-12 49.2 99)"
			/>
			<!-- left arm behind back -->
			<path
				d="M31,63 Q25.5,68 25.5,73.5"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.6"
				stroke-linecap="round"
			/>
			<path
				d="M31,63 Q25.5,68 25.5,73.5"
				fill="none"
				stroke="#f9d7b8"
				stroke-width="3.2"
				stroke-linecap="round"
			/>
			<path
				d="M31,63 L28.2,66.6"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.4"
				stroke-linecap="round"
			/>
			<path
				d="M31,63 L28.2,66.6"
				fill="none"
				stroke="#5aa9e6"
				stroke-width="4.2"
				stroke-linecap="round"
			/>
			<circle cx="25.5" cy="75.2" r="3.1" fill="#f9d7b8" stroke="#4a2c2a" stroke-width="2.2" />
			<!-- torso -->
			<rect
				x="37.5"
				y="53"
				width="7"
				height="8"
				rx="2.5"
				fill="#f9d7b8"
				stroke="#4a2c2a"
				stroke-width="2"
			/>
			<rect x="29" y="58" width="24" height="24" rx="7" fill="#5aa9e6" />
			<path
				d="M35.5,58.8 L41,64 L46.5,58.8 Z"
				fill="#fff3df"
				stroke="#4a2c2a"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>
			<circle cx="41" cy="66.5" r="1.4" fill="#fff3df" stroke="#4a2c2a" stroke-width="1" />
			<circle cx="41" cy="73" r="1.4" fill="#fff3df" stroke="#4a2c2a" stroke-width="1" />
			<rect
				x="29"
				y="58"
				width="24"
				height="24"
				rx="7"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="2.2"
			/>
			<!-- reaching arm -->
			<path
				d="M52,62.5 L57.4,61.4"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="7.4"
				stroke-linecap="round"
			/>
			<path
				d="M52,62.5 L57.4,61.4"
				fill="none"
				stroke="#5aa9e6"
				stroke-width="4.4"
				stroke-linecap="round"
			/>
			<path
				d="M57.4,61.4 L83.6,56.4"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="5.6"
				stroke-linecap="round"
			/>
			<path
				d="M57.4,61.4 L83.6,56.4"
				fill="none"
				stroke="#f9d7b8"
				stroke-width="3.2"
				stroke-linecap="round"
			/>
			<!-- head -->
			<circle cx="41" cy="44" r="11.5" fill="#f9d7b8" stroke="#4a2c2a" stroke-width="2.2" />
			<path
				d="M29,45 C28,31.5 34.5,27.5 41,27.5 C47.5,27.5 54,31.5 53,45 C51.4,39.4 48.6,37.2 45.6,37.8 C42.2,40.2 36.4,40.2 33,37.8 C31.8,39.4 29.8,42 29,45 Z"
				fill="#6b4226"
				stroke="#4a2c2a"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<path
				d="M38,28 Q39.5,23.5 43.5,25.5 Q42,27.4 42.5,28.6 Z"
				fill="#6b4226"
				stroke="#4a2c2a"
				stroke-width="1.9"
				stroke-linejoin="round"
			/>
			<ellipse
				cx="36.4"
				cy="44.2"
				rx="2.8"
				ry="2.4"
				fill="#fff"
				stroke="#4a2c2a"
				stroke-width="1.5"
			/>
			<ellipse
				cx="44.4"
				cy="44.2"
				rx="2.8"
				ry="2.4"
				fill="#fff"
				stroke="#4a2c2a"
				stroke-width="1.5"
			/>
			<circle cx="35.4" cy="44.2" r="1.4" fill="#2a1c19" />
			<circle cx="35" cy="43.7" r="0.45" fill="#fff" />
			<circle cx="43.4" cy="44.2" r="1.4" fill="#2a1c19" />
			<circle cx="43" cy="43.7" r="0.45" fill="#fff" />
			<path
				d="M32.8,40.4 Q35.4,38.6 38.2,40 M42.6,40 Q45.4,38.6 47.8,40.4"
				fill="none"
				stroke="#6b4226"
				stroke-width="1.6"
				stroke-linecap="round"
			/>
			<circle cx="32.6" cy="48.2" r="2" fill="#f29b8a" opacity="0.55" />
			<circle cx="49" cy="48.2" r="2" fill="#f29b8a" opacity="0.55" />
			<path
				d="M37.2,50.4 Q39.2,49 41,50.4 Q42.8,51.6 44.8,50.2"
				fill="none"
				stroke="#4a2c2a"
				stroke-width="1.9"
				stroke-linecap="round"
			/>
			<path
				d="M52.2,36.6 Q50,40 52.2,41.6 Q54.4,40 52.2,36.6 Z"
				fill="#7ec8e8"
				stroke="#4a9cc8"
				stroke-width="1.4"
			/>
			<!-- swiped cookie + gripping hand -->
			<circle cx="88.8" cy="51.8" r="4.7" fill="#d9a066" stroke="#4a2c2a" stroke-width="2" />
			<circle cx="87.2" cy="50.4" r="1" fill="#7a4a2b" />
			<circle cx="90.4" cy="52.8" r="0.9" fill="#7a4a2b" />
			<circle cx="90" cy="50" r="0.8" fill="#7a4a2b" />
			<circle cx="85.4" cy="55.2" r="3.5" fill="#f9d7b8" stroke="#4a2c2a" stroke-width="2.2" />
			<path
				d="M82.6,46.2 Q85.6,43.6 89.4,44.2"
				fill="none"
				stroke="#f29a4a"
				stroke-width="2"
				stroke-linecap="round"
			/>
		{/if}
	</g>
</svg>

<style>
	.ask-grab-art {
		width: 11rem;
		height: 11rem;
		display: block;
		margin: 0.35rem auto;
	}
	.ag-wave {
		transform-box: fill-box;
		transform-origin: 50% 100%;
		animation: ag-wave 1.6s ease-in-out infinite;
	}
	.ag-heart {
		transform-box: fill-box;
		transform-origin: center;
		animation: ag-heart 1.4s ease-in-out infinite;
	}
	@keyframes ag-wave {
		0%,
		100% {
			transform: rotate(0deg);
		}
		50% {
			transform: rotate(-6deg);
		}
	}
	@keyframes ag-heart {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(1.12);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ag-wave,
		.ag-heart {
			animation: none;
		}
	}
</style>
