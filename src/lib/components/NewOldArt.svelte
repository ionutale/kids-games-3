<script lang="ts">
	let { scene }: { scene: string } = $props();
</script>

<svg class="batch-scene-art new-old-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
	{#if scene === 'shiny-shoe'}
		<rect width="120" height="120" rx="18" fill="#e3f0f6" />
		<ellipse cx="60" cy="95" rx="40" ry="6" fill="#bcd4e1" opacity="0.75" />
		<path
			d="M23,84 C19,74 20,62 27,56 C30,52 36,51 41,54 C44,56 46,59 48,60 C48,56 51,51 56,51 C58,51 59,53 59,56 C68,58 82,63 94,71 C99,74 102,78 101,83 C93,86 76,86 57,86 C42,86 30,86 23,84 Z"
			fill="#ef5f4c"
			stroke="#4a2c2a"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M83,66 C92,69 98,74 101.5,82 L101,85 C94,86.2 86,86.4 79.5,86.4 C79,79 80.5,72 83,66 Z"
			fill="#fbfaf4"
			stroke="#4a2c2a"
			stroke-width="2.6"
			stroke-linejoin="round"
		/>
		<path
			d="M32,82 C42,75 52,71 63,69 L66,75 C55,77 46,81 38,86 Z"
			fill="#fbfaf4"
			stroke="#4a2c2a"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<path
			d="M60,61 L65,67 M67,63 L72,69 M74,66 L79,71"
			stroke="#4a2c2a"
			stroke-width="5.5"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M60,61 L65,67 M67,63 L72,69 M74,66 L79,71"
			stroke="#fbfaf4"
			stroke-width="3"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M30,59 C33,55 39,56 43,60 C41,64 33,64 30,59 Z"
			fill="#3a2f3d"
			stroke="#4a2c2a"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<path
			d="M28,57 C31,53 36,52 41,55"
			stroke="#ffb09f"
			stroke-width="2.4"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M22,72 C21,66 23,60 27,57 L31,61 C28,64 26,68 25,74 Z"
			fill="#fbfaf4"
			stroke="#4a2c2a"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<path
			d="M29,70 C31,63 37,58 44,57"
			stroke="#ffffff"
			stroke-width="3"
			stroke-linecap="round"
			fill="none"
			opacity="0.5"
		/>
		<path
			d="M18,82 Q19,92 30,92 H92 Q104,92 104,82 Q104,79 100,80 Q82,85 60,85 Q38,85 22,80 Q18,79 18,82 Z"
			fill="#fcfbf5"
			stroke="#4a2c2a"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M27,87 Q60,90.5 97,86.5"
			stroke="#c8d2d9"
			stroke-width="1.8"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M34,90.5 V88.5 M44,91 V89 M54,91.2 V89.2 M64,91.2 V89.2 M74,91 V89 M84,90.5 V88.5 M92,89.5 V87.8"
			stroke="#c8d2d9"
			stroke-width="1.8"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M91,38 L93.2,45.8 L101,48 L93.2,50.2 L91,58 L88.8,50.2 L81,48 L88.8,45.8 Z"
			fill="#ffd257"
			stroke="#e0a82a"
			stroke-width="1.4"
			stroke-linejoin="round"
		/>
		<path
			d="M27,33 L28.6,38.4 L34,40 L28.6,41.6 L27,47 L25.4,41.6 L20,40 L25.4,38.4 Z"
			fill="#ffd257"
			stroke="#e0a82a"
			stroke-width="1.2"
			stroke-linejoin="round"
		/>
		<path
			d="M104,59 L105.1,62.9 L109,64 L105.1,65.1 L104,69 L102.9,65.1 L99,64 L102.9,62.9 Z"
			fill="#ffd257"
			stroke="#e0a82a"
			stroke-width="1.2"
			stroke-linejoin="round"
		/>
		<circle cx="78" cy="42" r="1.8" fill="#ffffff" />
		<circle cx="42" cy="44" r="1.6" fill="#ffd257" />
	{:else if scene === 'worn-shoe'}
		<rect width="120" height="120" rx="18" fill="#e4ddd0" />
		<circle cx="18" cy="30" r="2.2" fill="#d2c7b5" />
		<circle cx="24" cy="24" r="1.4" fill="#d2c7b5" />
		<circle cx="10" cy="52" r="1.8" fill="#d2c7b5" />
		<circle cx="100" cy="24" r="2" fill="#d2c7b5" />
		<circle cx="106" cy="32" r="1.3" fill="#d2c7b5" />
		<circle cx="96" cy="42" r="1.5" fill="#d2c7b5" />
		<circle cx="14" cy="84" r="1.6" fill="#d2c7b5" />
		<circle cx="108" cy="86" r="1.8" fill="#d2c7b5" />
		<ellipse cx="58" cy="101" rx="39" ry="6.5" fill="#c9beac" opacity="0.8" />
		<path
			d="M22,84 C18,74 20,62 26,56 C27,48 31,41 39,41 C46,41 50,46 51,54 C58,56 66,58 75,61 C87,64 97,69 102,76 C104,79 102,82 99,83 C92,85 82,86 70,86 C56,87 38,87 22,84 Z"
			fill="#9b7b5b"
			stroke="#3c2a22"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M31,49 C34,44 42,43 46,47 C48,50 48,53 46,56 C41,54 35,54 31,57 Z"
			fill="#463428"
			stroke="#3c2a22"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<path
			d="M34,41 L33,38 M37,40.5 L37.5,37.5 M40,41 L41.5,38.5"
			stroke="#3c2a22"
			stroke-width="1.6"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M58,61.5 L65,67.5 M65,64 L72,70.5"
			stroke="#d9ccb6"
			stroke-width="2.2"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M72,66.5 C75,70 76,73 74,77"
			stroke="#d9ccb6"
			stroke-width="2.2"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M74,77 L72,79 M74,77 L76,78.4"
			stroke="#d9ccb6"
			stroke-width="1.5"
			stroke-linecap="round"
			fill="none"
		/>
		<circle cx="58" cy="61.5" r="2.2" fill="#3c2a22" stroke="#c9a878" stroke-width="1.2" />
		<circle cx="65" cy="64" r="2.2" fill="#3c2a22" stroke="#c9a878" stroke-width="1.2" />
		<circle cx="72" cy="66.5" r="2.2" fill="#3c2a22" stroke="#c9a878" stroke-width="1.2" />
		<g transform="rotate(-6 40 70)">
			<rect
				x="33"
				y="64"
				width="14"
				height="13"
				rx="2.5"
				fill="#c9a878"
				stroke="#3c2a22"
				stroke-width="2.2"
			/>
			<rect
				x="35"
				y="66"
				width="10"
				height="9"
				rx="1.5"
				fill="none"
				stroke="#6a4f38"
				stroke-width="1.4"
				stroke-dasharray="2 2"
			/>
		</g>
		<path
			d="M81,73 C83,70 88,70.5 89.5,73.5 C89.5,76.5 86,78 83,77.2 C80.5,76.5 80,74.5 81,73 Z"
			fill="#463428"
			stroke="#3c2a22"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<path
			d="M79.5,73 L77.6,72 M80,76 L78,77"
			stroke="#3c2a22"
			stroke-width="1.3"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M27,72 L34,69 M28,78 L37,74 M43,83 L50,81 M70,79 L76,76.5"
			stroke="#d2b994"
			stroke-width="1.8"
			stroke-linecap="round"
			fill="none"
			opacity="0.85"
		/>
		<path
			d="M55,79 L58,82 L57,85 M62,82 L66,80.5"
			stroke="#5c4533"
			stroke-width="1.6"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M72,86 C81,86 91,84.8 99,82 C98.5,85.5 95,88 89,88 C83,88 76,87.4 72,86 Z"
			fill="#46301f"
			stroke="#3c2a22"
			stroke-width="1.8"
			stroke-linejoin="round"
		/>
		<path
			d="M21,86 H38 V95.5 H26 Q21,95.5 21,91 Z"
			fill="#5a4839"
			stroke="#3c2a22"
			stroke-width="2.4"
			stroke-linejoin="round"
		/>
		<path
			d="M20,84 C30,87.5 50,88 70,86 L70,92.5 C52,94.5 30,94 20,89 Z"
			fill="#6a5645"
			stroke="#3c2a22"
			stroke-width="2.8"
			stroke-linejoin="round"
		/>
		<path
			d="M43,88.5 L45,92.5"
			stroke="#3c2a22"
			stroke-width="1.8"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M70,86 C82,87 92,92 99,100 C101,103 99,106 96,105 L89,102 C82,98 76,96 70,94 Z"
			fill="#6a5645"
			stroke="#3c2a22"
			stroke-width="2.8"
			stroke-linejoin="round"
		/>
		<path
			d="M74,90 C83,92 91,96 96,101"
			stroke="#8a7159"
			stroke-width="1.8"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M83,98.8 L85.4,100.4 M89,101.4 L91.4,102.8 M94.5,103.6 L96.2,104.4"
			stroke="#3c2a22"
			stroke-width="1.8"
			stroke-linecap="round"
			fill="none"
			opacity="0.75"
		/>
		<circle cx="104" cy="54" r="1.8" fill="#d2c7b5" />
		<circle cx="30" cy="36" r="1.6" fill="#d2c7b5" />
	{:else if scene === 'gift'}
		<rect width="120" height="120" rx="18" fill="#fde9d6" />
		<circle cx="60" cy="64" r="46" fill="#fff4e6" opacity="0.8" />
		<ellipse cx="60" cy="100" rx="36" ry="5.5" fill="#e3c3a6" opacity="0.85" />
		<rect
			x="26"
			y="56"
			width="68"
			height="42"
			rx="4.5"
			fill="#ef6358"
			stroke="#4a2c2a"
			stroke-width="3"
		/>
		<path d="M29,86 Q60,90 91,86 V92 Q91,95 88,95 H32 Q29,95 29,92 Z" fill="#d84942" />
		<rect x="30" y="62" width="5" height="18" rx="2.5" fill="#ff9a8f" opacity="0.85" />
		<rect
			x="20"
			y="45"
			width="80"
			height="17"
			rx="4.5"
			fill="#f4746a"
			stroke="#4a2c2a"
			stroke-width="3"
		/>
		<path d="M27,50 H93" stroke="#ffa79d" stroke-width="2.4" stroke-linecap="round" />
		<rect x="26" y="67" width="68" height="11" fill="#ffd257" stroke="#4a2c2a" stroke-width="2.5" />
		<path d="M28,70.5 H52 M68,70.5 H92" stroke="#ffe89a" stroke-width="2" stroke-linecap="round" />
		<path
			d="M28,75.5 H52 M68,75.5 H92"
			stroke="#e6b23c"
			stroke-width="1.8"
			stroke-linecap="round"
			opacity="0.8"
		/>
		<rect
			x="53.5"
			y="45"
			width="13"
			height="53"
			fill="#ffd257"
			stroke="#4a2c2a"
			stroke-width="2.6"
		/>
		<path d="M56.5,48 V95" stroke="#ffe89a" stroke-width="2" stroke-linecap="round" />
		<path d="M64,48 V95" stroke="#e6b23c" stroke-width="1.6" stroke-linecap="round" opacity="0.7" />
		<path
			d="M58.5,42 C53,44 47,46 41,48 L44,53.5 C50,52 56,48 60.5,45 Z"
			fill="#ffd257"
			stroke="#4a2c2a"
			stroke-width="2.4"
			stroke-linejoin="round"
		/>
		<path
			d="M61.5,42 C67,44 73,46 79,48 L76,53.5 C70,52 64,48 59.5,45 Z"
			fill="#ffd257"
			stroke="#4a2c2a"
			stroke-width="2.4"
			stroke-linejoin="round"
		/>
		<path
			d="M59,40 C52,27 37,24 34,33 C31,42 47,46 59,41 Z"
			fill="#ffd257"
			stroke="#4a2c2a"
			stroke-width="2.8"
			stroke-linejoin="round"
		/>
		<path
			d="M61,40 C68,27 83,24 86,33 C89,42 73,46 61,41 Z"
			fill="#ffd257"
			stroke="#4a2c2a"
			stroke-width="2.8"
			stroke-linejoin="round"
		/>
		<path
			d="M55,38 C50,33 43,31 39,34 M65,38 C70,33 77,31 81,34"
			stroke="#e0a82a"
			stroke-width="2"
			stroke-linecap="round"
			fill="none"
		/>
		<ellipse cx="60" cy="41" rx="6.2" ry="5.6" fill="#ffe07a" stroke="#4a2c2a" stroke-width="2.6" />
		<path
			d="M97,17 L99,24 L106,26 L99,28 L97,35 L95,28 L88,26 L95,24 Z"
			fill="#ffd257"
			stroke="#e0a82a"
			stroke-width="1.4"
			stroke-linejoin="round"
		/>
		<path
			d="M17,27 L18.6,32.4 L24,34 L18.6,35.6 L17,41 L15.4,35.6 L10,34 L15.4,32.4 Z"
			fill="#ffd257"
			stroke="#e0a82a"
			stroke-width="1.3"
			stroke-linejoin="round"
		/>
		<path
			d="M103,77 L104.2,80.8 L108,82 L104.2,83.2 L103,87 L101.8,83.2 L98,82 L101.8,80.8 Z"
			fill="#ffd257"
			stroke="#e0a82a"
			stroke-width="1.2"
			stroke-linejoin="round"
		/>
		<circle cx="14" cy="20" r="2.6" fill="#5ab8c9" />
		<circle cx="26" cy="16" r="1.8" fill="#ffd257" />
		<circle cx="108" cy="46" r="2.2" fill="#5ab8c9" />
		<circle cx="12" cy="74" r="2.2" fill="#ffd257" />
		<circle cx="100" cy="98" r="2.4" fill="#5ab8c9" />
		<circle cx="16" cy="96" r="2" fill="#f08a7e" />
		<circle cx="34" cy="30" r="1.8" fill="#5ab8c9" />
		<circle cx="84" cy="16" r="1.8" fill="#ffd257" />
	{:else if scene === 'fresh-book'}
		<rect width="120" height="120" rx="18" fill="#e6f2ee" />
		<circle cx="60" cy="62" r="46" fill="#f2faf7" opacity="0.75" />
		<ellipse cx="62" cy="103" rx="38" ry="5.5" fill="#bdd6cf" opacity="0.85" />
		<rect
			x="32"
			y="26"
			width="60"
			height="76"
			rx="3.5"
			fill="#fffdf7"
			stroke="#4a2c2a"
			stroke-width="3"
		/>
		<path
			d="M86.5,31 V95 M89.5,34 V92 M38,99.4 H86"
			stroke="#d9d0c1"
			stroke-width="1.6"
			stroke-linecap="round"
			fill="none"
		/>
		<rect
			x="25"
			y="19"
			width="58"
			height="78"
			rx="5"
			fill="#3fa796"
			stroke="#4a2c2a"
			stroke-width="3"
		/>
		<path d="M44,21 L51,21 L43,38 L37.5,38 Z" fill="#ffffff" opacity="0.2" />
		<path
			d="M30,19 H37 V97 H30 Q25,97 25,92 V24 Q25,19 30,19 Z"
			fill="#2f8779"
			stroke="#4a2c2a"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M29.5,27 V89"
			stroke="#57b3a3"
			stroke-width="2"
			stroke-linecap="round"
			opacity="0.85"
		/>
		<rect
			x="43"
			y="28"
			width="34"
			height="60"
			rx="5"
			fill="none"
			stroke="#8fdccd"
			stroke-width="2.2"
		/>
		<polygon
			points="60,33 63.29,41.47 72.36,41.98 65.33,47.73 67.64,56.52 60,51.6 52.36,56.52 54.67,47.73 47.64,41.98 56.71,41.47"
			fill="#ffd257"
			stroke="#4a2c2a"
			stroke-width="2.4"
			stroke-linejoin="round"
		/>
		<path
			d="M55.5,38.5 Q57.2,36.4 59.8,35.8"
			stroke="#fff6cf"
			stroke-width="2"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M51,66 L52.1,68.9 L55,70 L52.1,71.1 L51,74 L49.9,71.1 L47,70 L49.9,68.9 Z"
			fill="#ffd257"
		/>
		<path
			d="M68,68.5 L68.9,71.1 L71.5,72 L68.9,72.9 L68,75.5 L67.1,72.9 L64.5,72 L67.1,71.1 Z"
			fill="#f2faf7"
		/>
		<circle cx="59.5" cy="72" r="1.7" fill="#8fdccd" />
		<path
			d="M97,18 L99,25 L106,27 L99,29 L97,36 L95,29 L88,27 L95,25 Z"
			fill="#ffd257"
			stroke="#e0a82a"
			stroke-width="1.4"
			stroke-linejoin="round"
		/>
		<path
			d="M19,25 L20.5,30.5 L26,32 L20.5,33.5 L19,39 L17.5,33.5 L12,32 L17.5,30.5 Z"
			fill="#ffd257"
			stroke="#e0a82a"
			stroke-width="1.3"
			stroke-linejoin="round"
		/>
		<path
			d="M101,67.5 L102.1,70.9 L105.5,72 L102.1,73.1 L101,76.5 L99.9,73.1 L96.5,72 L99.9,70.9 Z"
			fill="#ffd257"
			stroke="#e0a82a"
			stroke-width="1.2"
			stroke-linejoin="round"
		/>
		<circle cx="100" cy="52" r="2.2" fill="#ffffff" />
		<circle cx="14" cy="78" r="2" fill="#ffffff" />
	{:else if scene === 'torn-book'}
		<rect width="120" height="120" rx="18" fill="#e4ddd0" />
		<circle cx="17" cy="32" r="2.2" fill="#d0c5b3" />
		<circle cx="24" cy="22" r="1.4" fill="#d0c5b3" />
		<circle cx="103" cy="26" r="2" fill="#d0c5b3" />
		<circle cx="108" cy="36" r="1.3" fill="#d0c5b3" />
		<circle cx="12" cy="62" r="1.8" fill="#d0c5b3" />
		<circle cx="104" cy="94" r="1.8" fill="#d0c5b3" />
		<circle cx="16" cy="92" r="1.5" fill="#d0c5b3" />
		<ellipse cx="60" cy="103" rx="40" ry="6" fill="#c9bfae" opacity="0.8" />
		<path
			d="M34,26 H86 L92,34 L87,43 L95,51 L89,60 L96,69 L90,78 L95,86 L89,94 L91,102 L34,104 Z"
			fill="#efe6d3"
			stroke="#4a3a32"
			stroke-width="2.6"
			stroke-linejoin="round"
		/>
		<path
			d="M89.5,38 L89,92 M92.5,43 L92,87 M48,99.5 H83"
			stroke="#c9bca5"
			stroke-width="1.5"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M26,22 Q30,18 36,19 L66,19 L77,26 L71,33 L84,36 L86,44 V86 Q86,96 76,96 H44 L36,102 L29,94 Q24,92 24,86 V30 Q24,24 26,22 Z"
			fill="#6f8099"
			stroke="#4a3a32"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M29,20.5 L34.5,20.5 V95.7 L29,94 Q24.5,92 24.5,86 V31 Q24.5,23 29,20.5 Z"
			fill="#5a6a82"
			stroke="#4a3a32"
			stroke-width="2.4"
			stroke-linejoin="round"
		/>
		<path
			d="M27,36 H33 M27,52 H33 M27,68 H33 M27,84 H33"
			stroke="#46566c"
			stroke-width="2.4"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M27,21 L26,18.5 M30.5,20.5 L31,18"
			stroke="#4a3a32"
			stroke-width="1.6"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M54,35.5 L56.17,41.01 L62.08,41.37 L57.52,45.14 L59,50.88 L54,47.7 L49,50.88 L50.48,45.14 L45.92,41.37 L51.83,41.01 Z"
			fill="#d9c48a"
			stroke="#4a3a32"
			stroke-width="2"
			stroke-linejoin="round"
		/>
		<path
			d="M73,33 L67,41 L71,47 L63,55 L66,62"
			stroke="#3d3340"
			stroke-width="2.4"
			stroke-linejoin="round"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M58,67 L66,63 L73,66 L80,62 L86,64"
			stroke="#3d3340"
			stroke-width="2.4"
			stroke-linejoin="round"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M62,61.5 L78,62.5 L77.4,70.5 L61.4,69.5 Z"
			fill="#e6cf9c"
			stroke="#b99b63"
			stroke-width="1.8"
			stroke-linejoin="round"
		/>
		<path
			d="M66,62 V69.7 M70,62.2 V70 M74,62.4 V70.2"
			stroke="#c9ae78"
			stroke-width="1.2"
			stroke-linecap="round"
		/>
		<path
			d="M22.5,55 L38.5,54 L39.5,63.5 L23.5,64.5 Z"
			fill="#e6cf9c"
			stroke="#b99b63"
			stroke-width="1.8"
			stroke-linejoin="round"
		/>
		<path d="M28,55 V64 M33,54.6 V64" stroke="#c9ae78" stroke-width="1.2" stroke-linecap="round" />
		<path
			d="M44,78 L50,81 M48,76 L50,82"
			stroke="#93a4bc"
			stroke-width="1.6"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M42,92 L48,90 M52,93.5 L57,92 M68,92 L74,90.5"
			stroke="#96a7bf"
			stroke-width="1.8"
			stroke-linecap="round"
			fill="none"
			opacity="0.9"
		/>
		<path
			d="M86,77 Q86,87 79,95 L76.5,90.5 Q81,88 82.5,80 Z"
			fill="#c9b08a"
			stroke="#4a3a32"
			stroke-width="2"
			stroke-linejoin="round"
		/>
		<path
			d="M86,67 C92,61 98,63 101,71 C97,71 93,73 89,78 C88,74 87,70 86,67 Z"
			fill="#f5eedf"
			stroke="#4a3a32"
			stroke-width="2.3"
			stroke-linejoin="round"
		/>
		<path
			d="M90,72 C93,69 96,68 99,69"
			stroke="#cfc2ab"
			stroke-width="1.4"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M38,101 L46,98 L44,105 L36,104 Z"
			fill="#f5eedf"
			stroke="#4a3a32"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
	{:else}
		<rect width="120" height="120" rx="18" fill="#e4ddd0" />
		<circle cx="18" cy="30" r="2.2" fill="#d0c5b3" />
		<circle cx="25" cy="22" r="1.4" fill="#d0c5b3" />
		<circle cx="101" cy="28" r="2" fill="#d0c5b3" />
		<circle cx="107" cy="38" r="1.3" fill="#d0c5b3" />
		<circle cx="14" cy="66" r="1.7" fill="#d0c5b3" />
		<circle cx="105" cy="72" r="1.8" fill="#d0c5b3" />
		<circle cx="16" cy="96" r="1.4" fill="#d0c5b3" />
		<ellipse cx="60" cy="104" rx="34" ry="6" fill="#c9bfae" opacity="0.8" />
		<circle cx="40" cy="24" r="10" fill="#b79d7e" stroke="#4a3529" stroke-width="3" />
		<circle cx="80" cy="24" r="10" fill="#b79d7e" stroke="#4a3529" stroke-width="3" />
		<circle cx="40" cy="24.5" r="5" fill="#cdb899" />
		<circle cx="80" cy="24.5" r="5" fill="#cdb899" />
		<ellipse cx="60" cy="82" rx="23" ry="22" fill="#b79d7e" stroke="#4a3529" stroke-width="3" />
		<ellipse cx="57" cy="85" rx="12.5" ry="12.5" fill="#cdb899" />
		<rect
			x="62.5"
			y="76"
			width="15"
			height="13"
			rx="2.5"
			fill="#a9b7a0"
			stroke="#4a3529"
			stroke-width="2.2"
		/>
		<rect
			x="64.8"
			y="78.3"
			width="10.4"
			height="8.4"
			rx="1.5"
			fill="none"
			stroke="#4a3529"
			stroke-width="1.4"
			stroke-dasharray="2 2"
		/>
		<ellipse
			cx="33"
			cy="76"
			rx="8.5"
			ry="13.5"
			fill="#b79d7e"
			stroke="#4a3529"
			stroke-width="3"
			transform="rotate(22 33 76)"
		/>
		<ellipse
			cx="87"
			cy="76"
			rx="8.5"
			ry="13.5"
			fill="#b79d7e"
			stroke="#4a3529"
			stroke-width="3"
			transform="rotate(-22 87 76)"
		/>
		<path
			d="M28,70 L37,76 M31,68.5 L29.5,73 M34.5,70.5 L33,75"
			stroke="#4a3529"
			stroke-width="1.7"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M28,86 C24,89 26,92 23,94 C21,95.5 22,97 24,97.5"
			stroke="#4a3529"
			stroke-width="1.6"
			stroke-linecap="round"
			fill="none"
		/>
		<ellipse cx="41" cy="99" rx="13" ry="8.5" fill="#b79d7e" stroke="#4a3529" stroke-width="3" />
		<ellipse cx="79" cy="99" rx="13" ry="8.5" fill="#b79d7e" stroke="#4a3529" stroke-width="3" />
		<ellipse cx="41" cy="100.5" rx="5.5" ry="4.2" fill="#cdb899" />
		<ellipse cx="79" cy="100.5" rx="5.5" ry="4.2" fill="#cdb899" />
		<circle cx="36.5" cy="94.5" r="1.5" fill="#cdb899" />
		<circle cx="41" cy="93" r="1.5" fill="#cdb899" />
		<circle cx="45.5" cy="94.5" r="1.5" fill="#cdb899" />
		<circle cx="74.5" cy="94.5" r="1.5" fill="#cdb899" />
		<circle cx="79" cy="93" r="1.5" fill="#cdb899" />
		<circle cx="83.5" cy="94.5" r="1.5" fill="#cdb899" />
		<ellipse cx="60" cy="43" rx="24" ry="22" fill="#b79d7e" stroke="#4a3529" stroke-width="3" />
		<ellipse
			cx="49"
			cy="34"
			rx="7"
			ry="4.5"
			fill="#c9b294"
			opacity="0.7"
			transform="rotate(-20 49 34)"
		/>
		<ellipse
			cx="73"
			cy="52"
			rx="5.5"
			ry="3.8"
			fill="#c9b294"
			opacity="0.65"
			transform="rotate(25 73 52)"
		/>
		<path
			d="M48,27.5 Q58,23.5 68,26"
			stroke="#4a3529"
			stroke-width="1.8"
			stroke-linecap="round"
			fill="none"
		/>
		<path
			d="M52,25.4 L50.6,29.2 M57,24 L57,28 M62,24.2 L63,28"
			stroke="#4a3529"
			stroke-width="1.5"
			stroke-linecap="round"
			fill="none"
		/>
		<ellipse
			cx="60"
			cy="53"
			rx="12.5"
			ry="9.5"
			fill="#d6c2a3"
			stroke="#4a3529"
			stroke-width="2.2"
		/>
		<path
			d="M60,46.2 C63,46.2 65,48 64,50 C63.2,51.4 61.5,52 60,52.6 C58.5,52 56.8,51.4 56,50 C55,48 57,46.2 60,46.2 Z"
			fill="#4a3529"
		/>
		<path
			d="M60,52.4 V55 M60,55 Q56.5,58.5 53,56 M60,55 Q63.5,58.5 67,56"
			stroke="#4a3529"
			stroke-width="2"
			stroke-linecap="round"
			fill="none"
		/>
		<circle cx="50" cy="40" r="4.6" fill="#4a4458" stroke="#2c2533" stroke-width="1.8" />
		<circle cx="48.7" cy="38.7" r="0.9" fill="#e8dfd0" />
		<circle cx="51.3" cy="38.7" r="0.9" fill="#e8dfd0" />
		<circle cx="48.7" cy="41.3" r="0.9" fill="#e8dfd0" />
		<circle cx="51.3" cy="41.3" r="0.9" fill="#e8dfd0" />
		<path
			d="M65.5,36.5 L72.5,43.5 M72.5,36.5 L65.5,43.5"
			stroke="#4a3529"
			stroke-width="2.6"
			stroke-linecap="round"
			fill="none"
		/>
	{/if}
</svg>

<style>
	.new-old-art {
		width: 11rem;
		height: 11rem;
		display: block;
		margin: 0.35rem auto;
	}
</style>
