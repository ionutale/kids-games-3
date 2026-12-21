<script lang="ts">
	let { scene }: { scene: string } = $props();
</script>

<svg class="batch-scene-art front-behind-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
	{#if scene === 'ball-front' || scene === 'ball-behind'}
		<rect width="120" height="120" rx="18" fill="#a9ddf5" />
		<circle cx="21" cy="19" r="9" fill="#ffe08a" />
		<g fill="#fff" opacity="0.9">
			<ellipse cx="84" cy="20" rx="13" ry="7" />
			<ellipse cx="94" cy="17" rx="9" ry="6" />
			<ellipse cx="76" cy="23" rx="8" ry="5" />
		</g>
		<path d="M0,82 H120 V102 Q120,120 102,120 H18 Q0,120 0,102 Z" fill="#8ecf76" />
		<path
			d="M12,104 l2,-6 l2,6 M16,104 l2,-5 l1,5"
			fill="none"
			stroke="#5fae63"
			stroke-width="2.2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<circle cx="106" cy="106" r="2.4" fill="#fff" />
		<circle cx="106" cy="106" r="1.1" fill="#ffd166" />
		<path
			d="M108,104 l1,-6 l2,6 M112,105 l2,-5 l1,5"
			fill="none"
			stroke="#5fae63"
			stroke-width="2.2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>

		<ellipse cx="60" cy="102" rx="33" ry="5" fill="#6fb35c" opacity="0.7" />

		{#if scene === 'ball-front'}
			<!-- box behind the ball -->
			<rect
				x="36"
				y="62"
				width="48"
				height="38"
				rx="4"
				fill="#d99a52"
				stroke="#40362c"
				stroke-width="2.5"
			/>
			<path d="M36,72 H84" fill="none" stroke="#b97c3e" stroke-width="2.2" opacity="0.85" />
			<rect
				x="31"
				y="54"
				width="58"
				height="11"
				rx="4"
				fill="#e8b570"
				stroke="#40362c"
				stroke-width="2.5"
			/>
			<polygon
				points="76,70 77.6,73.8 81.7,74.2 78.6,76.8 79.5,80.9 76,78.7 72.5,80.9 73.4,76.8 70.3,74.2 74.4,73.8"
				fill="#fff3d9"
				stroke="#c98e4a"
				stroke-width="1.4"
				stroke-linejoin="round"
			/>

			<!-- ball in front of the box, bigger and closer -->
			<ellipse cx="54" cy="108.5" rx="20" ry="4.5" fill="#5fa653" opacity="0.75" />
			<g class="fb-bob">
				<circle cx="54" cy="86" r="21" fill="#fffdf6" />
				<path d="M54,86 L39.15,71.15 A21,21 0 0 1 68.85,71.15 Z" fill="#e85d4c" />
				<path d="M54,86 L68.85,71.15 A21,21 0 0 1 68.85,100.85 Z" fill="#f5b83d" />
				<path d="M54,86 L68.85,100.85 A21,21 0 0 1 39.15,100.85 Z" fill="#3fa7bd" />
				<path d="M54,86 L39.15,100.85 A21,21 0 0 1 39.15,71.15 Z" fill="#8b7bd0" />
				<circle cx="54" cy="86" r="5.8" fill="#fffdf6" stroke="#40362c" stroke-width="2.2" />
				<circle cx="54" cy="86" r="21" fill="none" stroke="#40362c" stroke-width="2.5" />
				<path
					d="M39,77 Q42,69 50,66"
					fill="none"
					stroke="#fff"
					stroke-width="3"
					stroke-linecap="round"
					opacity="0.75"
				/>
			</g>
		{:else}
			<!-- ball partly hidden behind the box, smaller and further back -->
			<g class="fb-peek">
				<circle cx="68" cy="54" r="17" fill="#fffdf6" />
				<path d="M68,54 L55.98,41.98 A17,17 0 0 1 80.02,41.98 Z" fill="#e85d4c" />
				<path d="M68,54 L80.02,41.98 A17,17 0 0 1 80.02,66.02 Z" fill="#f5b83d" />
				<path d="M68,54 L80.02,66.02 A17,17 0 0 1 55.98,66.02 Z" fill="#3fa7bd" />
				<path d="M68,54 L55.98,66.02 A17,17 0 0 1 55.98,41.98 Z" fill="#8b7bd0" />
				<circle cx="68" cy="54" r="4.7" fill="#fffdf6" stroke="#40362c" stroke-width="2" />
				<circle cx="68" cy="54" r="17" fill="none" stroke="#40362c" stroke-width="2.5" />
				<path
					d="M56,45 Q58,40 64,39"
					fill="none"
					stroke="#fff"
					stroke-width="2.4"
					stroke-linecap="round"
					opacity="0.75"
				/>
			</g>

			<!-- box in front of the ball -->
			<rect
				x="36"
				y="62"
				width="48"
				height="38"
				rx="4"
				fill="#d99a52"
				stroke="#40362c"
				stroke-width="2.5"
			/>
			<path d="M36,72 H84" fill="none" stroke="#b97c3e" stroke-width="2.2" opacity="0.85" />
			<rect
				x="31"
				y="54"
				width="58"
				height="11"
				rx="4"
				fill="#e8b570"
				stroke="#40362c"
				stroke-width="2.5"
			/>
			<polygon
				points="76,70 77.6,73.8 81.7,74.2 78.6,76.8 79.5,80.9 76,78.7 72.5,80.9 73.4,76.8 70.3,74.2 74.4,73.8"
				fill="#fff3d9"
				stroke="#c98e4a"
				stroke-width="1.4"
				stroke-linejoin="round"
			/>
		{/if}
	{:else if scene === 'cat-front' || scene === 'cat-behind'}
		<rect width="120" height="120" rx="18" fill="#b6e3f6" />
		<g fill="#fff" opacity="0.92">
			<ellipse cx="16" cy="16" rx="11" ry="6" />
			<ellipse cx="25" cy="14" rx="8" ry="5" />
			<ellipse cx="9" cy="19" rx="7" ry="4.5" />
		</g>
		<path d="M0,86 H120 V102 Q120,120 102,120 H18 Q0,120 0,102 Z" fill="#8ecf76" />
		<path
			d="M8,106 l2,-6 l2,6 M12,106 l2,-5 l1,5"
			fill="none"
			stroke="#5fae63"
			stroke-width="2.2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<circle cx="108" cy="104" r="2.4" fill="#fff" />
		<circle cx="108" cy="104" r="1.1" fill="#ffd166" />
		<path
			d="M110,102 l1,-6 l2,6 M113,103 l2,-5 l1,5"
			fill="none"
			stroke="#5fae63"
			stroke-width="2.2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>

		<ellipse cx="60" cy="104.5" rx="27" ry="5" fill="#6fb35c" opacity="0.65" />

		{#if scene === 'cat-front'}
			<!-- tree behind the cat -->
			<path
				d="M48,101 Q53,88 53,68 L52,48 H70 L69,68 Q69,88 74,101 Q61,105 48,101 Z"
				fill="#ad7650"
				stroke="#40362c"
				stroke-width="2.5"
				stroke-linejoin="round"
			/>
			<path
				d="M59,64 Q57,78 60,94"
				fill="none"
				stroke="#8a5a3c"
				stroke-width="2.2"
				stroke-linecap="round"
				opacity="0.8"
			/>
			<g stroke="#3f3327" stroke-width="2.5" stroke-linejoin="round">
				<circle cx="39" cy="44" r="17" fill="#58a862" />
				<circle cx="81" cy="44" r="17" fill="#58a862" />
				<circle cx="60" cy="33" r="26" fill="#5fb26a" />
				<circle cx="60" cy="25" r="15" fill="#6fc077" />
			</g>
			<path
				d="M48,22 Q53,27 58,22 M70,32 Q75,37 80,32 M31,43 Q35,47 40,43"
				fill="none"
				stroke="#3f8a4d"
				stroke-width="2"
				stroke-linecap="round"
				opacity="0.7"
			/>

			<!-- cat sitting in front of the tree, bigger and closer -->
			<ellipse cx="58" cy="109" rx="25" ry="5" fill="#5fa653" opacity="0.75" />
			<g class="fb-bob">
				<path
					d="M76,101 Q92,104 94,92 Q95,84 89,83"
					fill="none"
					stroke="#40362c"
					stroke-width="9"
					stroke-linecap="round"
				/>
				<path
					d="M76,101 Q92,104 94,92 Q95,84 89,83"
					fill="none"
					stroke="#f0954a"
					stroke-width="4.8"
					stroke-linecap="round"
				/>
				<path
					d="M41,103 Q37,92 43,82 Q48,74 58,74 Q68,74 73,82 Q79,92 75,103 Q68,108 58,108 Q48,108 41,103 Z"
					fill="#f2a65a"
					stroke="#40362c"
					stroke-width="2.5"
					stroke-linejoin="round"
				/>
				<path
					d="M45,61 L43,45 L57,55 Z"
					fill="#f2a65a"
					stroke="#40362c"
					stroke-width="2.5"
					stroke-linejoin="round"
				/>
				<path
					d="M71,61 L73,45 L59,55 Z"
					fill="#f2a65a"
					stroke="#40362c"
					stroke-width="2.5"
					stroke-linejoin="round"
				/>
				<path d="M47.3,58.5 L46,51 L53.5,56 Z" fill="#f7b6b6" />
				<path d="M68.7,58.5 L70,51 L62.5,56 Z" fill="#f7b6b6" />
				<circle cx="58" cy="72" r="16" fill="#f2a65a" stroke="#40362c" stroke-width="2.5" />
				<ellipse cx="58" cy="78" rx="8.8" ry="6" fill="#fbe3c4" />
				<circle cx="51.5" cy="71" r="3.4" fill="#40362c" />
				<circle cx="64.5" cy="71" r="3.4" fill="#40362c" />
				<circle cx="52.6" cy="69.8" r="1.1" fill="#fff" />
				<circle cx="65.6" cy="69.8" r="1.1" fill="#fff" />
				<polygon
					points="55.4,75.4 60.6,75.4 58,78.4"
					fill="#e57878"
					stroke="#40362c"
					stroke-width="1.5"
					stroke-linejoin="round"
				/>
				<path
					d="M58,78.4 Q54,82.7 50.5,79.8 M58,78.4 Q62,82.7 65.5,79.8"
					fill="none"
					stroke="#40362c"
					stroke-width="2.2"
					stroke-linecap="round"
				/>
				<circle cx="45.5" cy="78" r="3" fill="#f7a8a8" opacity="0.75" />
				<circle cx="70.5" cy="78" r="3" fill="#f7a8a8" opacity="0.75" />
				<path
					d="M46,76 L36,74.5 M46,79.5 L36.5,81.5 M70,76 L80,74.5 M70,79.5 L79.5,81.5"
					fill="none"
					stroke="#40362c"
					stroke-width="2"
					stroke-linecap="round"
				/>
				<ellipse
					cx="50"
					cy="102.5"
					rx="6"
					ry="4.4"
					fill="#f7c98a"
					stroke="#40362c"
					stroke-width="2.2"
				/>
				<ellipse
					cx="66"
					cy="102.5"
					rx="6"
					ry="4.4"
					fill="#f7c98a"
					stroke="#40362c"
					stroke-width="2.2"
				/>
				<path
					d="M48,101 V104 M51,101 V104 M64,101 V104 M67,101 V104"
					fill="none"
					stroke="#40362c"
					stroke-width="1.5"
					stroke-linecap="round"
				/>
			</g>
		{:else}
			<!-- cat peeking from behind the tree, mostly hidden -->
			<g transform="translate(0 2)">
				<g class="fb-peek">
					<path
						d="M51,99 Q37,102 35,91 Q34,84 40,83"
						fill="none"
						stroke="#40362c"
						stroke-width="8"
						stroke-linecap="round"
					/>
					<path
						d="M51,99 Q37,102 35,91 Q34,84 40,83"
						fill="none"
						stroke="#f0954a"
						stroke-width="4.2"
						stroke-linecap="round"
					/>
					<path
						d="M50,98 Q47,89 52,81 Q56,75 65,75 Q74,75 79,81 Q84,89 81,98 Q74,102 65,102 Q57,102 50,98 Z"
						fill="#f2a65a"
						stroke="#40362c"
						stroke-width="2.5"
						stroke-linejoin="round"
					/>
					<path
						d="M64,69 L60,55 L73,63 Z"
						fill="#f2a65a"
						stroke="#40362c"
						stroke-width="2.5"
						stroke-linejoin="round"
					/>
					<path
						d="M84,69 L88,55 L75,63 Z"
						fill="#f2a65a"
						stroke="#40362c"
						stroke-width="2.5"
						stroke-linejoin="round"
					/>
					<path d="M66,67 L63.5,60 L70,64 Z" fill="#f7b6b6" />
					<path d="M82,67 L84.5,60 L78,64 Z" fill="#f7b6b6" />
					<circle cx="74" cy="76" r="13" fill="#f2a65a" stroke="#40362c" stroke-width="2.5" />
					<ellipse cx="74" cy="81" rx="7.5" ry="5" fill="#fbe3c4" />
					<circle cx="68.5" cy="75" r="3" fill="#40362c" />
					<circle cx="79.5" cy="75" r="3" fill="#40362c" />
					<circle cx="69.5" cy="74" r="1" fill="#fff" />
					<circle cx="80.6" cy="74" r="1" fill="#fff" />
					<polygon
						points="72,78.8 76,78.8 74,81.6"
						fill="#e57878"
						stroke="#40362c"
						stroke-width="1.4"
						stroke-linejoin="round"
					/>
					<path
						d="M74,81.6 Q70.5,85.3 67.5,82.8 M74,81.6 Q77.5,85.3 80.5,82.8"
						fill="none"
						stroke="#40362c"
						stroke-width="2"
						stroke-linecap="round"
					/>
					<circle cx="62.5" cy="81.5" r="2.6" fill="#f7a8a8" opacity="0.75" />
					<circle cx="85.5" cy="81.5" r="2.6" fill="#f7a8a8" opacity="0.75" />
					<path
						d="M82,79.5 L90,78 M82,83 L89.5,85 M66,79.5 L58,78 M66,83 L58.5,85"
						fill="none"
						stroke="#40362c"
						stroke-width="1.8"
						stroke-linecap="round"
					/>
					<ellipse
						cx="81"
						cy="99.5"
						rx="5"
						ry="3.8"
						fill="#f7c98a"
						stroke="#40362c"
						stroke-width="2.2"
					/>
					<path
						d="M81,98 V101"
						fill="none"
						stroke="#40362c"
						stroke-width="1.4"
						stroke-linecap="round"
					/>
				</g>
			</g>

			<!-- tree in front of the cat -->
			<path
				d="M48,101 Q53,88 53,68 L52,48 H70 L69,68 Q69,88 74,101 Q61,105 48,101 Z"
				fill="#ad7650"
				stroke="#40362c"
				stroke-width="2.5"
				stroke-linejoin="round"
			/>
			<path
				d="M59,64 Q57,78 60,94"
				fill="none"
				stroke="#8a5a3c"
				stroke-width="2.2"
				stroke-linecap="round"
				opacity="0.8"
			/>
			<g stroke="#3f3327" stroke-width="2.5" stroke-linejoin="round">
				<circle cx="39" cy="44" r="17" fill="#58a862" />
				<circle cx="81" cy="44" r="17" fill="#58a862" />
				<circle cx="60" cy="33" r="26" fill="#5fb26a" />
				<circle cx="60" cy="25" r="15" fill="#6fc077" />
			</g>
			<path
				d="M48,22 Q53,27 58,22 M70,32 Q75,37 80,32 M31,43 Q35,47 40,43"
				fill="none"
				stroke="#3f8a4d"
				stroke-width="2"
				stroke-linecap="round"
				opacity="0.7"
			/>
		{/if}
	{:else if scene === 'bike-front' || scene === 'bike-behind'}
		<rect width="120" height="120" rx="18" fill="#a9ddf5" />
		<g fill="#fff" opacity="0.9">
			<ellipse cx="98" cy="16" rx="12" ry="6" />
			<ellipse cx="88" cy="19" rx="8" ry="4.5" />
			<ellipse cx="107" cy="20" rx="7" ry="4.5" />
		</g>
		<path d="M0,88 H120 V102 Q120,120 102,120 H18 Q0,120 0,102 Z" fill="#8ecf76" />
		<path
			d="M4,110 l2,-6 l2,6 M8,110 l2,-5 l1,5"
			fill="none"
			stroke="#5fae63"
			stroke-width="2.2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<path
			d="M107,98 l1.5,-6 l1.5,6 M111,98 l1.5,-5 l1.5,5"
			fill="none"
			stroke="#5fae63"
			stroke-width="2.2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<rect x="14" y="102" width="88" height="16" rx="8" fill="#dcd5c8" />

		<ellipse cx="46" cy="103" rx="36" ry="4.5" fill="#6fb35c" opacity="0.55" />

		{#if scene === 'bike-behind'}
			<!-- bicycle mostly hidden behind the garage, smaller and further back -->
			<ellipse cx="89" cy="100" rx="9" ry="2.4" fill="#b7ab98" opacity="0.8" />
			<g class="fb-peek">
				<g fill="none">
					<path
						d="M57,82 V96 M50,89 H64 M52,84 L62,94 M62,84 L52,94"
						stroke="#cfc6b8"
						stroke-width="1.6"
						stroke-linecap="round"
					/>
					<circle cx="57" cy="89" r="10" stroke="#40362c" stroke-width="4.2" />
					<circle cx="57" cy="89" r="6.8" stroke="#e8e2d6" stroke-width="1.5" />
					<path
						d="M86,82 V96 M79,89 H93 M81,84 L91,94 M91,84 L81,94"
						stroke="#cfc6b8"
						stroke-width="1.6"
						stroke-linecap="round"
					/>
					<circle cx="86" cy="89" r="10" stroke="#40362c" stroke-width="4.2" />
					<circle cx="86" cy="89" r="6.8" stroke="#e8e2d6" stroke-width="1.5" />
				</g>
				<circle cx="57" cy="89" r="2.2" fill="#e5484d" stroke="#40362c" stroke-width="1.5" />
				<circle cx="86" cy="89" r="2.2" fill="#e5484d" stroke="#40362c" stroke-width="1.5" />
				<g fill="none" stroke-linecap="round" stroke-linejoin="round">
					<path
						d="M57,89 L72,89 L68,74.5 L84.5,74 M72,89 L85.5,79"
						stroke="#40362c"
						stroke-width="5.8"
					/>
					<path
						d="M57,89 L72,89 L68,74.5 L84.5,74 M72,89 L85.5,79"
						stroke="#e5604f"
						stroke-width="2.8"
					/>
					<path d="M85.5,76.5 L86,89" stroke="#40362c" stroke-width="5.8" />
					<path d="M85.5,76.5 L86,89" stroke="#e5604f" stroke-width="2.8" />
					<path d="M68,74.5 L66.5,71" stroke="#40362c" stroke-width="4.6" />
					<path d="M68,74.5 L66.5,71" stroke="#9a8a78" stroke-width="2" />
					<path d="M84.5,74 L83,68.5 Q86,65.2 91,67.5" stroke="#40362c" stroke-width="4.8" />
					<path d="M84.5,74 L83,68.5 Q86,65.2 91,67.5" stroke="#6b5a4c" stroke-width="2" />
				</g>
				<path
					d="M59.5,71.5 Q65,68.5 73.5,71.5 Q68,74.2 59.5,71.5 Z"
					fill="#4a3a30"
					stroke="#40362c"
					stroke-width="1.8"
					stroke-linejoin="round"
				/>
				<circle cx="72" cy="89" r="2.6" fill="#f5c84c" stroke="#40362c" stroke-width="1.6" />
				<circle cx="91" cy="67.5" r="2.5" fill="#e5484d" stroke="#40362c" stroke-width="1.5" />
			</g>
		{/if}

		<!-- garage -->
		<rect x="64" y="19" width="9" height="16" fill="#b95a4a" stroke="#40362c" stroke-width="2.5" />
		<rect
			x="14"
			y="44"
			width="64"
			height="58"
			rx="2"
			fill="#f2d7a6"
			stroke="#40362c"
			stroke-width="2.5"
		/>
		<rect
			x="24"
			y="56"
			width="44"
			height="46"
			rx="3"
			fill="#edf2f5"
			stroke="#40362c"
			stroke-width="2.5"
		/>
		<path d="M24,67.5 H68 M24,79 H68 M24,90.5 H68" fill="none" stroke="#9fb3c2" stroke-width="2" />
		<rect x="59" y="83.5" width="4.5" height="7" rx="2.2" fill="#7a8c9c" />
		<polygon
			points="6,46 46,20 86,46"
			fill="#d96c5a"
			stroke="#40362c"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<circle cx="46" cy="35" r="4.5" fill="#bfe3f5" stroke="#40362c" stroke-width="2" />

		{#if scene === 'bike-front'}
			<!-- bicycle in front of the garage, bigger and closer -->
			<ellipse cx="60" cy="109" rx="31" ry="4" fill="#b7ab98" opacity="0.8" />
			<g class="fb-bob">
				<g fill="none">
					<path
						d="M42,86.5 V102.5 M34,94.5 H50 M36.3,88.8 L47.7,100.2 M47.7,88.8 L36.3,100.2"
						stroke="#cfc6b8"
						stroke-width="1.8"
						stroke-linecap="round"
					/>
					<circle cx="42" cy="94.5" r="11" stroke="#40362c" stroke-width="4.4" />
					<circle cx="42" cy="94.5" r="7.6" stroke="#e8e2d6" stroke-width="1.6" />
					<path
						d="M78,86.5 V102.5 M70,94.5 H86 M72.3,88.8 L83.7,100.2 M83.7,88.8 L72.3,100.2"
						stroke="#cfc6b8"
						stroke-width="1.8"
						stroke-linecap="round"
					/>
					<circle cx="78" cy="94.5" r="11" stroke="#40362c" stroke-width="4.4" />
					<circle cx="78" cy="94.5" r="7.6" stroke="#e8e2d6" stroke-width="1.6" />
				</g>
				<circle cx="42" cy="94.5" r="2.4" fill="#e5484d" stroke="#40362c" stroke-width="1.5" />
				<circle cx="78" cy="94.5" r="2.4" fill="#e5484d" stroke="#40362c" stroke-width="1.5" />
				<g fill="none" stroke-linecap="round" stroke-linejoin="round">
					<path
						d="M42,94.5 L57,94.5 L53,78 L71.5,77.5 M57,94.5 L72,82"
						stroke="#40362c"
						stroke-width="6.4"
					/>
					<path
						d="M42,94.5 L57,94.5 L53,78 L71.5,77.5 M57,94.5 L72,82"
						stroke="#e5604f"
						stroke-width="3.2"
					/>
					<path d="M72.5,80 L78,94.5" stroke="#40362c" stroke-width="6.4" />
					<path d="M72.5,80 L78,94.5" stroke="#e5604f" stroke-width="3.2" />
					<path d="M53,78 L51.5,74" stroke="#40362c" stroke-width="5" />
					<path d="M53,78 L51.5,74" stroke="#9a8a78" stroke-width="2.2" />
					<path d="M71.5,77.5 L70,71.5 Q73,68 79,70.5" stroke="#40362c" stroke-width="5.2" />
					<path d="M71.5,77.5 L70,71.5 Q73,68 79,70.5" stroke="#6b5a4c" stroke-width="2.2" />
				</g>
				<path
					d="M43.5,75.5 Q50,72 59.5,75.5 Q53,78.5 43.5,75.5 Z"
					fill="#4a3a30"
					stroke="#40362c"
					stroke-width="2"
					stroke-linejoin="round"
				/>
				<circle cx="57" cy="94.5" r="3" fill="#f5c84c" stroke="#40362c" stroke-width="1.8" />
				<circle cx="79" cy="70.5" r="2.8" fill="#e5484d" stroke="#40362c" stroke-width="1.6" />
			</g>
		{/if}
	{/if}
</svg>

<style>
	.front-behind-art .fb-bob {
		animation: fb-bob 2.4s ease-in-out infinite;
	}
	.front-behind-art .fb-peek {
		animation: fb-peek 2.6s ease-in-out infinite;
	}
	@keyframes fb-bob {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-1.6px);
		}
	}
	@keyframes fb-peek {
		0%,
		100% {
			transform: translateX(0);
		}
		50% {
			transform: translateX(1.6px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.front-behind-art * {
			animation: none !important;
		}
	}
</style>
