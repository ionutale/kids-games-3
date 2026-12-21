<script lang="ts">
	let { scene }: { scene: string } = $props();
</script>

<svg class="batch-scene-art hard-soft-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
	{#if scene === 'rock'}
		<rect width="120" height="120" rx="18" fill="#e3edf3" />
		<ellipse cx="60" cy="102" rx="42" ry="7" fill="#c3d2dc" />
		<path
			d="M84,95 Q88,85 97,86 Q105,89 103,96 Q96,100 84,95 Z"
			fill="#a9b3bf"
			stroke="#4f5866"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<path
			d="M18,88 L20,68 L34,46 L56,30 L80,34 L100,54 L104,80 L92,96 L52,100 L28,98 Z"
			fill="#8792a2"
		/>
		<path d="M34,46 L56,30 L80,34 L100,54 L72,56 L42,56 Z" fill="#b9c3d0" />
		<path d="M20,68 L34,46 L42,56 L32,96 L18,88 Z" fill="#9ba6b5" />
		<path d="M72,56 L100,54 L104,80 L92,96 L72,96 Z" fill="#74808f" />
		<path d="M46,44 L58,35 L64,37 L51,47 Z" fill="#eef4fa" opacity="0.9" />
		<path d="M67,37 L80,39 L88,46 L74,42 Z" fill="#ffffff" opacity="0.55" />
		<path d="M26,70 L34,52 L37,55 L30,72 Z" fill="#e3eaf1" opacity="0.45" />
		<path
			d="M58,66 L65,74 L60,81 L67,90"
			fill="none"
			stroke="#4a5564"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<path
			d="M42,74 L47,80"
			fill="none"
			stroke="#4a5564"
			stroke-width="1.8"
			stroke-linecap="round"
		/>
		<path
			d="M18,88 L20,68 L34,46 L56,30 L80,34 L100,54 L104,80 L92,96 L52,100 L28,98 Z"
			fill="none"
			stroke="#414a58"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M95,16 L97.6,24.4 L106,27 L97.6,29.6 L95,38 L92.4,29.6 L84,27 L92.4,24.4 Z"
			fill="#ffffff"
			stroke="#b9cbd8"
			stroke-width="1.2"
			stroke-linejoin="round"
		/>
		<path
			d="M22,28 L23.6,33 L28.6,34.6 L23.6,36.2 L22,41.2 L20.4,36.2 L15.4,34.6 L20.4,33 Z"
			fill="#ffffff"
			stroke="#b9cbd8"
			stroke-width="1.1"
			stroke-linejoin="round"
		/>
	{:else if scene === 'block'}
		<rect width="120" height="120" rx="18" fill="#f5ead6" />
		<ellipse cx="62" cy="98" rx="40" ry="8" fill="#e0cfae" />
		<path
			d="M60,28 L96,40 L60,52 L24,40 Z"
			fill="#f7d08a"
			stroke="#8a5a26"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M60,32 L86,40 L60,48 L34,40 Z"
			fill="none"
			stroke="#dfa858"
			stroke-width="1.8"
			stroke-linejoin="round"
		/>
		<path d="M36,38 L52,33 L58,35 L44,40 Z" fill="#ffe9bc" opacity="0.75" />
		<path
			d="M24,40 L60,52 L60,92 L24,80 Z"
			fill="#e3a75a"
			stroke="#8a5a26"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M30,48 Q42,53 54,55 M30,56 Q40,60 53,62 M29,70 Q40,74 52,76 M45,82 Q50,83 54,85"
			fill="none"
			stroke="#b97c36"
			stroke-width="1.6"
			stroke-linecap="round"
			opacity="0.75"
		/>
		<path
			d="M42,55 L51,66 L42,77 L33,66 Z"
			fill="#f7d08a"
			stroke="#8a5a26"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<path d="M42,59 L47,66 L42,73 L37,66 Z" fill="#ffe9bc" opacity="0.7" />
		<path
			d="M60,52 L96,40 L96,80 L60,92 Z"
			fill="#cf8b3e"
			stroke="#8a5a26"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M66,62 Q78,60 90,52 M66,72 Q80,69 90,61 M66,83 Q78,81 89,72"
			fill="none"
			stroke="#a5682a"
			stroke-width="1.6"
			stroke-linecap="round"
			opacity="0.75"
		/>
		<path
			d="M27,43 L57,53"
			fill="none"
			stroke="#fff0cc"
			stroke-width="2"
			stroke-linecap="round"
			opacity="0.7"
		/>
		<path
			d="M64,54 L92,44"
			fill="none"
			stroke="#f5d9a6"
			stroke-width="2"
			stroke-linecap="round"
			opacity="0.55"
		/>
		<path
			d="M96,14 L98,20 L104,22 L98,24 L96,30 L94,24 L88,22 L94,20 Z"
			fill="#ffffff"
			stroke="#d9c29a"
			stroke-width="1.2"
			stroke-linejoin="round"
		/>
	{:else if scene === 'key'}
		<rect width="120" height="120" rx="18" fill="#eef0ea" />
		<ellipse cx="62" cy="98" rx="36" ry="7" fill="#d3d6c9" />
		<g transform="rotate(-32 60 60)">
			<path
				d="M78,64 V76 H86 V64 Z M89,64 V73 H96 V64 Z"
				fill="#efc84f"
				stroke="#7a561a"
				stroke-width="2.6"
				stroke-linejoin="round"
			/>
			<circle cx="32" cy="60" r="16" fill="#efc84f" stroke="#7a561a" stroke-width="3" />
			<circle cx="32" cy="60" r="6.5" fill="#eef0ea" stroke="#7a561a" stroke-width="2.5" />
			<path
				d="M21,52 A14,14 0 0 1 40,47"
				fill="none"
				stroke="#fff3c0"
				stroke-width="2.6"
				stroke-linecap="round"
			/>
			<rect
				x="46"
				y="53"
				width="8"
				height="14"
				rx="2.5"
				fill="#e0b23e"
				stroke="#7a561a"
				stroke-width="2.5"
			/>
			<path
				d="M53,56.5 H95 Q101,56.5 101,61.5 Q101,66.5 95,66.5 H53 Z"
				fill="#efc84f"
				stroke="#7a561a"
				stroke-width="3"
				stroke-linejoin="round"
			/>
			<path d="M56,59.6 H93" fill="none" stroke="#fff3c0" stroke-width="2" stroke-linecap="round" />
			<circle cx="47.5" cy="59.5" r="1.6" fill="#fff3c0" />
		</g>
		<path
			d="M94,16 L96.8,25.2 L106,28 L96.8,30.8 L94,40 L91.2,30.8 L82,28 L91.2,25.2 Z"
			fill="#ffffff"
			stroke="#c9b98a"
			stroke-width="1.3"
			stroke-linejoin="round"
		/>
		<path
			d="M20,26 L22,32.4 L28.4,34.4 L22,36.4 L20,42.8 L18,36.4 L11.6,34.4 L18,32.4 Z"
			fill="#ffffff"
			stroke="#c9b98a"
			stroke-width="1.2"
			stroke-linejoin="round"
		/>
	{:else if scene === 'pillow'}
		<rect width="120" height="120" rx="18" fill="#faeee9" />
		<ellipse cx="60" cy="102" rx="42" ry="8" fill="#ecd2cb" />
		<g class="soft-bob">
			<path
				d="M24,33 Q60,22 96,33 Q107,62 96,91 Q60,102 24,91 Q13,62 24,33 Z"
				fill="#f2a7b7"
				stroke="#a45a6e"
				stroke-width="3"
				stroke-linejoin="round"
			/>
			<path
				d="M31,41 Q60,32 89,41 Q97,62 89,83 Q60,93 31,83 Q23,62 31,41 Z"
				fill="#f7bdca"
				stroke="#c97a8e"
				stroke-width="1.6"
				stroke-dasharray="4 4"
			/>
			<circle cx="40" cy="52" r="2.4" fill="#ffe0e7" />
			<circle cx="80" cy="52" r="2.4" fill="#ffe0e7" />
			<circle cx="45" cy="76" r="2.4" fill="#ffe0e7" />
			<circle cx="75" cy="76" r="2.4" fill="#ffe0e7" />
			<circle cx="60" cy="38" r="2.4" fill="#ffe0e7" />
			<circle cx="60" cy="86" r="2.4" fill="#ffe0e7" />
			<path
				d="M60,62 Q46,52 32,42 M60,62 Q74,52 88,42 M60,62 Q46,74 32,84 M60,62 Q74,74 88,84"
				fill="none"
				stroke="#d48094"
				stroke-width="2.2"
				stroke-linecap="round"
			/>
			<path
				d="M50,62 Q54,67 60,68 M70,62 Q66,67 60,68"
				fill="none"
				stroke="#d48094"
				stroke-width="2"
				stroke-linecap="round"
			/>
			<circle cx="60" cy="62" r="6.2" fill="#e27d95" stroke="#a45a6e" stroke-width="2.4" />
			<circle cx="60" cy="62" r="1.8" fill="#ffd6df" />
			<ellipse
				cx="42"
				cy="43"
				rx="10"
				ry="5"
				fill="#ffffff"
				opacity="0.38"
				transform="rotate(-18 42 43)"
			/>
			<path
				d="M70,95 Q80,93 88,87"
				fill="none"
				stroke="#c97a8e"
				stroke-width="2"
				stroke-linecap="round"
				opacity="0.6"
			/>
		</g>
	{:else if scene === 'teddy'}
		<rect width="120" height="120" rx="18" fill="#f8eedf" />
		<ellipse cx="60" cy="108" rx="38" ry="6" fill="#ead9bf" />
		<g class="soft-bob">
			<circle cx="38" cy="27" r="11" fill="#b47c4c" stroke="#5c3b22" stroke-width="3" />
			<circle cx="82" cy="27" r="11" fill="#b47c4c" stroke="#5c3b22" stroke-width="3" />
			<circle cx="38" cy="27" r="5.5" fill="#e8bf94" />
			<circle cx="82" cy="27" r="5.5" fill="#e8bf94" />
			<ellipse
				cx="33"
				cy="82"
				rx="10"
				ry="16"
				fill="#b47c4c"
				stroke="#5c3b22"
				stroke-width="3"
				transform="rotate(24 33 82)"
			/>
			<ellipse
				cx="87"
				cy="82"
				rx="10"
				ry="16"
				fill="#b47c4c"
				stroke="#5c3b22"
				stroke-width="3"
				transform="rotate(-24 87 82)"
			/>
			<ellipse cx="60" cy="86" rx="24" ry="22" fill="#b47c4c" stroke="#5c3b22" stroke-width="3" />
			<ellipse cx="60" cy="88" rx="14" ry="14" fill="#e8c39a" />
			<path
				d="M54,87 Q60,91 66,87 M56,92 Q60,94 64,92"
				fill="none"
				stroke="#c79a6a"
				stroke-width="1.6"
				stroke-linecap="round"
			/>
			<ellipse cx="43" cy="103" rx="12" ry="9" fill="#b47c4c" stroke="#5c3b22" stroke-width="3" />
			<ellipse cx="77" cy="103" rx="12" ry="9" fill="#b47c4c" stroke="#5c3b22" stroke-width="3" />
			<ellipse cx="43" cy="103" rx="6" ry="4.5" fill="#e8c39a" />
			<ellipse cx="77" cy="103" rx="6" ry="4.5" fill="#e8c39a" />
			<circle cx="60" cy="45" r="23" fill="#b47c4c" stroke="#5c3b22" stroke-width="3" />
			<path
				d="M45,33 Q52,25 62,25"
				fill="none"
				stroke="#e5b587"
				stroke-width="2.5"
				stroke-linecap="round"
				opacity="0.8"
			/>
			<ellipse cx="60" cy="52" rx="12" ry="9" fill="#e8c39a" />
			<circle cx="50" cy="42" r="3" fill="#3a2416" />
			<circle cx="70" cy="42" r="3" fill="#3a2416" />
			<circle cx="51" cy="41" r="1" fill="#ffffff" />
			<circle cx="71" cy="41" r="1" fill="#ffffff" />
			<circle cx="43" cy="50" r="4.5" fill="#e8928a" opacity="0.45" />
			<circle cx="77" cy="50" r="4.5" fill="#e8928a" opacity="0.45" />
			<ellipse cx="60" cy="48" rx="4.5" ry="3.4" fill="#4a2e1c" />
			<path
				d="M60,51 V54 M54,54 Q60,60 66,54"
				fill="none"
				stroke="#4a2e1c"
				stroke-width="2"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
			<path
				d="M60,66 L48,60 Q45,66 48,73 Z"
				fill="#e07070"
				stroke="#8f3a3a"
				stroke-width="2.4"
				stroke-linejoin="round"
			/>
			<path
				d="M60,66 L72,60 Q75,66 72,73 Z"
				fill="#e07070"
				stroke="#8f3a3a"
				stroke-width="2.4"
				stroke-linejoin="round"
			/>
			<circle cx="60" cy="66.5" r="3.6" fill="#f08a8a" stroke="#8f3a3a" stroke-width="2.2" />
		</g>
	{:else}
		<rect width="120" height="120" rx="18" fill="#e6f2f8" />
		<ellipse cx="58" cy="100" rx="36" ry="7" fill="#c9dde8" />
		<g class="soft-bob">
			<circle cx="34" cy="62" r="15" fill="#eef5f9" stroke="#9fb4c2" stroke-width="3" />
			<circle cx="52" cy="46" r="18" fill="#eef5f9" stroke="#9fb4c2" stroke-width="3" />
			<circle cx="74" cy="50" r="17" fill="#eef5f9" stroke="#9fb4c2" stroke-width="3" />
			<circle cx="46" cy="76" r="16" fill="#eef5f9" stroke="#9fb4c2" stroke-width="3" />
			<circle cx="68" cy="74" r="16" fill="#eef5f9" stroke="#9fb4c2" stroke-width="3" />
			<circle cx="86" cy="62" r="10" fill="#eef5f9" stroke="#9fb4c2" stroke-width="3" />
			<circle cx="34" cy="62" r="13.5" fill="#fdfeff" />
			<circle cx="52" cy="46" r="16.5" fill="#fdfeff" />
			<circle cx="74" cy="50" r="15.5" fill="#fdfeff" />
			<circle cx="46" cy="76" r="14.5" fill="#fdfeff" />
			<circle cx="68" cy="74" r="14.5" fill="#fdfeff" />
			<circle cx="86" cy="62" r="8.5" fill="#fdfeff" />
			<path
				d="M42,38 Q50,32 60,33"
				fill="none"
				stroke="#ffffff"
				stroke-width="3"
				stroke-linecap="round"
			/>
			<path
				d="M46,58 Q52,48 64,50 M62,64 Q72,64 76,56 M34,84 Q58,94 82,80"
				fill="none"
				stroke="#d3e2ec"
				stroke-width="2.4"
				stroke-linecap="round"
			/>
			<path
				d="M86,53 Q101,50 114,42 Q108,56 88,65 Z"
				fill="#fdfeff"
				stroke="#9fb4c2"
				stroke-width="2.4"
				stroke-linejoin="round"
			/>
			<path
				d="M92,58 Q102,56 110,48"
				fill="none"
				stroke="#c9dbe6"
				stroke-width="2"
				stroke-linecap="round"
			/>
			<circle cx="114" cy="42" r="4" fill="#fdfeff" stroke="#9fb4c2" stroke-width="2.2" />
			<circle cx="106" cy="68" r="2.6" fill="#fdfeff" stroke="#9fb4c2" stroke-width="1.8" />
			<circle cx="112" cy="59" r="2" fill="#fdfeff" stroke="#9fb4c2" stroke-width="1.5" />
		</g>
	{/if}
</svg>

<style>
	.hard-soft-art {
		width: 11rem;
		height: 11rem;
		display: block;
		margin: 0.35rem auto;
	}
	.soft-bob {
		animation: hs-bob 2.6s ease-in-out infinite;
		transform-box: fill-box;
		transform-origin: center;
	}
	@keyframes hs-bob {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-2.5px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.soft-bob {
			animation: none;
		}
	}
</style>
