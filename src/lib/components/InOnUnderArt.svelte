<script lang="ts">
	let { scene }: { scene: string } = $props();
</script>

<svg class="batch-scene-art in-on-under-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
	{#if scene === 'ball-in'}
		<rect width="120" height="120" rx="18" fill="#fbeed7" />
		<path d="M0,97 H120 V102 Q120,120 102,120 H18 Q0,120 0,102 Z" fill="#ead2a8" />
		<ellipse cx="60" cy="105" rx="38" ry="5.5" fill="#d8ba88" opacity="0.7" />

		<!-- open box flaps -->
		<path
			d="M25,65 L9,52 L23,40 L37,49 Z"
			fill="#d99a52"
			stroke="#4a3428"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M95,65 L111,52 L97,40 L83,49 Z"
			fill="#d99a52"
			stroke="#4a3428"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<!-- box interior -->
		<path
			d="M25,65 L37,48 H83 L95,65 Z"
			fill="#8f6134"
			stroke="#4a3428"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>

		<!-- beach ball tucked inside -->
		<g class="iou-bob">
			<circle cx="60" cy="61" r="16.5" fill="#fffdf6" />
			<path d="M60,61 L48.3,49.3 A16.5,16.5 0 0 1 71.7,49.3 Z" fill="#e85d4c" />
			<path d="M60,61 L71.7,49.3 A16.5,16.5 0 0 1 71.7,72.7 Z" fill="#f5b83d" />
			<path d="M60,61 L71.7,72.7 A16.5,16.5 0 0 1 48.3,72.7 Z" fill="#3fa7bd" />
			<path d="M60,61 L48.3,72.7 A16.5,16.5 0 0 1 48.3,49.3 Z" fill="#8b7bd0" />
			<circle cx="60" cy="61" r="4.6" fill="#fffdf6" stroke="#4a3428" stroke-width="2" />
			<circle cx="60" cy="61" r="16.5" fill="none" stroke="#4a3428" stroke-width="2.5" />
			<path
				d="M48,54 Q50,48 56,45"
				fill="none"
				stroke="#fff"
				stroke-width="2.4"
				stroke-linecap="round"
				opacity="0.75"
			/>
		</g>

		<!-- box front panel -->
		<rect
			x="25"
			y="64"
			width="70"
			height="39"
			rx="4"
			fill="#e8b06a"
			stroke="#4a3428"
			stroke-width="2.5"
		/>
		<path
			d="M33,65 V102 M87,65 V102"
			fill="none"
			stroke="#cf9850"
			stroke-width="2.5"
			opacity="0.8"
		/>
		<polygon
			points="60,78 62.4,83.8 68.6,84.3 63.9,88.4 65.3,94.5 60,91.4 54.7,94.5 56.1,88.4 51.4,84.3 57.6,83.8"
			fill="#fff3d9"
			stroke="#c98e4a"
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
	{:else if scene === 'apple-in'}
		<rect width="120" height="120" rx="18" fill="#fbeed7" />
		<path d="M0,97 H120 V102 Q120,120 102,120 H18 Q0,120 0,102 Z" fill="#ead2a8" />
		<ellipse cx="60" cy="105" rx="38" ry="5.5" fill="#d8ba88" opacity="0.7" />

		<!-- basket handle -->
		<path
			d="M31,58 Q60,6 89,58"
			fill="none"
			stroke="#4a3428"
			stroke-width="9"
			stroke-linecap="round"
		/>
		<path
			d="M31,58 Q60,6 89,58"
			fill="none"
			stroke="#c98e4a"
			stroke-width="4.5"
			stroke-linecap="round"
		/>
		<!-- basket opening -->
		<ellipse cx="60" cy="58" rx="33" ry="10" fill="#8f6134" stroke="#4a3428" stroke-width="2.5" />

		<!-- red apple -->
		<g class="iou-bob">
			<path
				d="M60,42 Q48,35 41,47 Q35,61 45,70 Q52,75 60,71 Q68,75 75,70 Q85,61 79,47 Q72,35 60,42 Z"
				fill="#e5484d"
				stroke="#4a3428"
				stroke-width="2.5"
				stroke-linejoin="round"
			/>
			<path
				d="M60,42 Q61,36 64,33"
				fill="none"
				stroke="#6b4a2f"
				stroke-width="3"
				stroke-linecap="round"
			/>
			<path
				d="M63,36 Q72,28 79,34 Q73,42 63,38 Z"
				fill="#5da85f"
				stroke="#4a3428"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<path
				d="M67,36 Q72,34 76,34"
				fill="none"
				stroke="#3e8444"
				stroke-width="1.4"
				stroke-linecap="round"
			/>
			<path
				d="M47,50 Q44,56 47,63"
				fill="none"
				stroke="#ff9c9c"
				stroke-width="3.4"
				stroke-linecap="round"
				opacity="0.85"
			/>
		</g>

		<!-- basket body -->
		<path
			d="M27,58 A33,10 0 0 0 93,58 L86,97 Q84,103 76,103 H44 Q36,103 34,97 Z"
			fill="#d99a52"
			stroke="#4a3428"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<g fill="none" stroke="#b97c3e" stroke-width="2" stroke-linecap="round" opacity="0.75">
			<path d="M34,78 Q60,87 86,78" />
			<path d="M36,89 Q60,98 84,89" />
			<path d="M46,73 V100" />
			<path d="M60,75 V102" />
			<path d="M74,73 V100" />
		</g>
		<!-- front rim of basket -->
		<path
			d="M27,58 A33,10 0 0 0 93,58"
			fill="none"
			stroke="#4a3428"
			stroke-width="9"
			stroke-linecap="round"
		/>
		<path
			d="M27,58 A33,10 0 0 0 93,58"
			fill="none"
			stroke="#e8b570"
			stroke-width="4.5"
			stroke-linecap="round"
		/>
	{:else if scene === 'cup-on'}
		<rect width="120" height="120" rx="18" fill="#fbeed7" />
		<path d="M0,97 H120 V102 Q120,120 102,120 H18 Q0,120 0,102 Z" fill="#ead2a8" />
		<ellipse cx="60" cy="106" rx="42" ry="5.5" fill="#d8ba88" opacity="0.7" />

		<!-- table legs -->
		<rect
			x="26"
			y="72"
			width="9"
			height="33"
			rx="4"
			fill="#b97c3e"
			stroke="#4a3428"
			stroke-width="2.5"
		/>
		<rect
			x="85"
			y="72"
			width="9"
			height="33"
			rx="4"
			fill="#b97c3e"
			stroke="#4a3428"
			stroke-width="2.5"
		/>
		<!-- table top thickness -->
		<path
			d="M18,64 V72 A42,11 0 0 0 102,72 V64 Z"
			fill="#b97c3e"
			stroke="#4a3428"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<!-- table top surface -->
		<ellipse cx="60" cy="64" rx="42" ry="11" fill="#e2ab64" stroke="#4a3428" stroke-width="2.5" />
		<ellipse cx="60" cy="64" rx="30" ry="7" fill="#eab877" opacity="0.6" />

		<!-- contact shadow of the cup -->
		<ellipse cx="60" cy="63.2" rx="16" ry="4.2" fill="#9a6a36" opacity="0.4" />

		<!-- steam -->
		<g class="iou-steam" fill="none" stroke="#a9c0d0" stroke-width="2.6" stroke-linecap="round">
			<path d="M53,25 Q49,19 53,13" />
			<path d="M67,25 Q71,19 67,13" />
		</g>

		<!-- mug handle -->
		<path
			d="M74,40 Q90,39 90,50 Q90,61 73,59"
			fill="none"
			stroke="#4a3428"
			stroke-width="8.5"
			stroke-linecap="round"
		/>
		<path
			d="M74,40 Q90,39 90,50 Q90,61 73,59"
			fill="none"
			stroke="#53adc2"
			stroke-width="4"
			stroke-linecap="round"
		/>
		<!-- mug body -->
		<path
			d="M43,33 H77 L74,58 Q73,64 67,64 H53 Q47,64 46,58 Z"
			fill="#5bb6c9"
			stroke="#4a3428"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path
			d="M49,44 Q48,52 50,58"
			fill="none"
			stroke="#a6e0eb"
			stroke-width="3.5"
			stroke-linecap="round"
			opacity="0.8"
		/>
		<!-- rim and cocoa -->
		<ellipse cx="60" cy="33" rx="17" ry="5.5" fill="#fff6e6" stroke="#4a3428" stroke-width="2.5" />
		<ellipse cx="60" cy="34" rx="12.5" ry="3.5" fill="#b5713e" />
	{:else if scene === 'book-on'}
		<rect width="120" height="120" rx="18" fill="#fbeed7" />
		<path d="M0,97 H120 V102 Q120,120 102,120 H18 Q0,120 0,102 Z" fill="#ead2a8" />
		<ellipse cx="60" cy="106" rx="38" ry="5.5" fill="#d8ba88" opacity="0.7" />

		<!-- toy chest -->
		<rect
			x="28"
			y="74"
			width="64"
			height="30"
			rx="4"
			fill="#d99a52"
			stroke="#4a3428"
			stroke-width="2.5"
		/>
		<path
			d="M28,88 H92 M60,74 V104"
			fill="none"
			stroke="#b97c3e"
			stroke-width="2.5"
			opacity="0.8"
		/>
		<rect
			x="24"
			y="64"
			width="72"
			height="12"
			rx="5"
			fill="#e8b570"
			stroke="#4a3428"
			stroke-width="2.5"
		/>
		<path
			d="M30,67 H90"
			fill="none"
			stroke="#f7d59c"
			stroke-width="2"
			stroke-linecap="round"
			opacity="0.8"
		/>
		<ellipse cx="60" cy="64" rx="30" ry="3.2" fill="#b97c3e" opacity="0.45" />

		<!-- picture book resting on top -->
		<g class="iou-bob">
			<polygon
				points="34,54 46,38 88,38 76,54"
				fill="#4f8fc0"
				stroke="#4a3428"
				stroke-width="2.5"
				stroke-linejoin="round"
			/>
			<polygon
				points="38,52 47.5,40.5 84.5,40.5 75,52"
				fill="none"
				stroke="#8fc0e0"
				stroke-width="1.8"
				stroke-linejoin="round"
				opacity="0.8"
			/>
			<polygon
				points="60,41 61.6,44.8 65.7,45.2 62.6,47.8 63.5,51.9 60,49.7 56.5,51.9 57.4,47.8 54.3,45.2 58.4,44.8"
				fill="#ffd166"
				stroke="#f0a93a"
				stroke-width="1.2"
				stroke-linejoin="round"
			/>
			<rect
				x="34"
				y="54"
				width="42"
				height="7"
				rx="1.5"
				fill="#fff8e8"
				stroke="#4a3428"
				stroke-width="2.2"
			/>
			<path
				d="M41,56.5 V60.5 M47,56.5 V60.5 M53,56.5 V60.5 M59,56.5 V60.5 M65,56.5 V60.5 M71,56.5 V60.5"
				fill="none"
				stroke="#cdbb9d"
				stroke-width="1.4"
			/>
			<rect
				x="33"
				y="60"
				width="44"
				height="4"
				rx="2"
				fill="#3d76a3"
				stroke="#4a3428"
				stroke-width="2"
			/>
			<path
				d="M66,62.5 V75 L69,72.5 L72,75 V62.5 Z"
				fill="#e5484d"
				stroke="#4a3428"
				stroke-width="1.8"
				stroke-linejoin="round"
			/>
		</g>
	{:else if scene === 'cat-under'}
		<rect width="120" height="120" rx="18" fill="#fbeed7" />
		<path d="M0,97 H120 V102 Q120,120 102,120 H18 Q0,120 0,102 Z" fill="#ead2a8" />
		<ellipse cx="60" cy="108" rx="48" ry="5.5" fill="#d8ba88" opacity="0.7" />

		<!-- flower pot on the table -->
		<g stroke="#4a3428" stroke-linejoin="round">
			<path d="M93,21 V12" fill="none" stroke-width="3" stroke-linecap="round" />
			<ellipse
				cx="88"
				cy="14"
				rx="4.5"
				ry="2.6"
				transform="rotate(-25 88 14)"
				fill="#6fbf73"
				stroke-width="1.8"
			/>
			<ellipse
				cx="98"
				cy="14"
				rx="4.5"
				ry="2.6"
				transform="rotate(25 98 14)"
				fill="#6fbf73"
				stroke-width="1.8"
			/>
			<ellipse cx="93" cy="9" rx="3" ry="4" fill="#6fbf73" stroke-width="1.8" />
			<path d="M86,21 H100 L97,34 H89 Z" fill="#e07a5f" stroke-width="2.5" />
			<rect x="84.5" y="19" width="17" height="4.5" rx="2" fill="#f09075" stroke-width="2.2" />
		</g>

		<!-- table legs and apron -->
		<rect
			x="20"
			y="42"
			width="10"
			height="64"
			rx="4"
			fill="#c98e4a"
			stroke="#4a3428"
			stroke-width="2.5"
		/>
		<rect
			x="90"
			y="42"
			width="10"
			height="64"
			rx="4"
			fill="#c98e4a"
			stroke="#4a3428"
			stroke-width="2.5"
		/>
		<rect x="24" y="42" width="72" height="8" fill="#c98e4a" stroke="#4a3428" stroke-width="2.5" />
		<!-- table top -->
		<rect
			x="10"
			y="33"
			width="100"
			height="10"
			rx="4"
			fill="#e8b570"
			stroke="#4a3428"
			stroke-width="2.5"
		/>
		<path
			d="M16,36 H104"
			fill="none"
			stroke="#f7d59c"
			stroke-width="2"
			stroke-linecap="round"
			opacity="0.7"
		/>

		<!-- cat sitting under the table -->
		<g class="iou-bob">
			<!-- tail -->
			<path
				d="M73,99 Q86,103 88,93 Q89,86 83,85"
				fill="none"
				stroke="#4a3428"
				stroke-width="8"
				stroke-linecap="round"
			/>
			<path
				d="M73,99 Q86,103 88,93 Q89,86 83,85"
				fill="none"
				stroke="#f2a65a"
				stroke-width="4.2"
				stroke-linecap="round"
			/>
			<!-- body -->
			<path
				d="M46,101 Q42,93 46,85 Q50,78 60,78 Q70,78 74,85 Q78,93 74,101 Q68,105 60,105 Q52,105 46,101 Z"
				fill="#f2a65a"
				stroke="#4a3428"
				stroke-width="2.5"
				stroke-linejoin="round"
			/>
			<!-- ears -->
			<path
				d="M49,65 L47,52 L59,61 Z"
				fill="#f2a65a"
				stroke="#4a3428"
				stroke-width="2.5"
				stroke-linejoin="round"
			/>
			<path
				d="M71,65 L73,52 L61,61 Z"
				fill="#f2a65a"
				stroke="#4a3428"
				stroke-width="2.5"
				stroke-linejoin="round"
			/>
			<path d="M50.8,62.5 L49.6,56 L56,60.8 Z" fill="#f7b6b6" />
			<path d="M69.2,62.5 L70.4,56 L64,60.8 Z" fill="#f7b6b6" />
			<!-- head -->
			<circle cx="60" cy="75" r="13.5" fill="#f2a65a" stroke="#4a3428" stroke-width="2.5" />
			<ellipse cx="60" cy="80" rx="7.5" ry="5.2" fill="#fbe3c4" />
			<circle cx="54.5" cy="74" r="2.9" fill="#4a3428" />
			<circle cx="65.5" cy="74" r="2.9" fill="#4a3428" />
			<circle cx="55.4" cy="73.1" r="1" fill="#fff" />
			<circle cx="66.4" cy="73.1" r="1" fill="#fff" />
			<polygon
				points="57.8,77.8 62.2,77.8 60,80.4"
				fill="#e57878"
				stroke="#4a3428"
				stroke-width="1.4"
				stroke-linejoin="round"
			/>
			<path
				d="M60,80.4 Q56.5,84 53.5,81.5 M60,80.4 Q63.5,84 66.5,81.5"
				fill="none"
				stroke="#4a3428"
				stroke-width="2"
				stroke-linecap="round"
			/>
			<circle cx="49" cy="79.5" r="2.6" fill="#f7a8a8" opacity="0.75" />
			<circle cx="71" cy="79.5" r="2.6" fill="#f7a8a8" opacity="0.75" />
			<path
				d="M48,78 L40,76.5 M48,81 L40.5,83 M72,78 L80,76.5 M72,81 L79.5,83"
				fill="none"
				stroke="#4a3428"
				stroke-width="1.8"
				stroke-linecap="round"
			/>
			<!-- paws -->
			<ellipse
				cx="53"
				cy="101"
				rx="5.2"
				ry="3.8"
				fill="#f7c98a"
				stroke="#4a3428"
				stroke-width="2.2"
			/>
			<ellipse
				cx="67"
				cy="101"
				rx="5.2"
				ry="3.8"
				fill="#f7c98a"
				stroke="#4a3428"
				stroke-width="2.2"
			/>
			<path
				d="M51.5,99.5 V102 M54.5,99.5 V102 M65.5,99.5 V102 M68.5,99.5 V102"
				fill="none"
				stroke="#4a3428"
				stroke-width="1.4"
				stroke-linecap="round"
			/>
		</g>
	{:else if scene === 'box-under'}
		<rect width="120" height="120" rx="18" fill="#fbeed7" />
		<path d="M0,97 H120 V102 Q120,120 102,120 H18 Q0,120 0,102 Z" fill="#ead2a8" />
		<ellipse cx="60" cy="108" rx="50" ry="5.5" fill="#d8ba88" opacity="0.7" />

		<!-- bed -->
		<rect
			x="8"
			y="26"
			width="12"
			height="80"
			rx="5"
			fill="#b97c3e"
			stroke="#4a3428"
			stroke-width="2.5"
		/>
		<circle cx="14" cy="24" r="5" fill="#e8b570" stroke="#4a3428" stroke-width="2.5" />
		<rect
			x="100"
			y="40"
			width="12"
			height="66"
			rx="5"
			fill="#b97c3e"
			stroke="#4a3428"
			stroke-width="2.5"
		/>
		<circle cx="106" cy="38" r="4.5" fill="#e8b570" stroke="#4a3428" stroke-width="2.5" />
		<rect
			x="19"
			y="63"
			width="82"
			height="8"
			rx="3"
			fill="#c98e4a"
			stroke="#4a3428"
			stroke-width="2.5"
		/>
		<rect
			x="19"
			y="46"
			width="82"
			height="18"
			rx="5"
			fill="#f4eddc"
			stroke="#4a3428"
			stroke-width="2.5"
		/>
		<rect
			x="21"
			y="38"
			width="28"
			height="13"
			rx="6.5"
			fill="#fff8ea"
			stroke="#4a3428"
			stroke-width="2.5"
		/>
		<path
			d="M28,43 Q35,46.5 42,43"
			fill="none"
			stroke="#d9c7a8"
			stroke-width="2"
			stroke-linecap="round"
		/>
		<rect
			x="49"
			y="42"
			width="52"
			height="24"
			rx="6"
			fill="#7fb7d9"
			stroke="#4a3428"
			stroke-width="2.5"
		/>
		<rect
			x="49"
			y="42"
			width="10"
			height="24"
			rx="4"
			fill="#a9d3ee"
			stroke="#4a3428"
			stroke-width="2.5"
		/>
		<g fill="#e6f3fb" opacity="0.9">
			<circle cx="68" cy="50" r="1.6" />
			<circle cx="78" cy="57" r="1.6" />
			<circle cx="88" cy="49" r="1.6" />
			<circle cx="94" cy="56" r="1.6" />
		</g>

		<!-- toy box tucked under the bed -->
		<ellipse cx="61" cy="107" rx="24" ry="4" fill="#c9a878" opacity="0.7" />
		<rect
			x="42"
			y="80"
			width="38"
			height="25"
			rx="4"
			fill="#4fa9bf"
			stroke="#4a3428"
			stroke-width="2.5"
		/>
		<rect
			x="39"
			y="75"
			width="44"
			height="9"
			rx="4"
			fill="#7fd0dd"
			stroke="#4a3428"
			stroke-width="2.5"
		/>
		<rect
			x="56.5"
			y="78.5"
			width="9"
			height="8"
			rx="2"
			fill="#f5c84c"
			stroke="#4a3428"
			stroke-width="2.2"
		/>
		<polygon
			points="61,88.5 62.65,92.73 67.18,92.99 63.66,95.87 64.82,100.26 61,97.8 57.18,100.26 58.34,95.87 54.82,92.99 59.35,92.73"
			fill="#ffe8a8"
			stroke="#c98e4a"
			stroke-width="1.3"
			stroke-linejoin="round"
		/>

		<!-- toy block beside the box -->
		<rect
			x="85"
			y="96"
			width="9"
			height="9"
			rx="1.8"
			fill="#f5c84c"
			stroke="#4a3428"
			stroke-width="2.2"
		/>
		<rect x="88" y="99" width="3" height="3" fill="none" stroke="#c98e4a" stroke-width="1.3" />
	{/if}
</svg>

<style>
	.in-on-under-art .iou-bob {
		animation: iou-bob 2.4s ease-in-out infinite;
	}
	.in-on-under-art .iou-steam {
		animation: iou-steam 2.4s ease-in-out infinite;
	}
	@keyframes iou-bob {
		0%,
		100% {
			transform: translateY(0);
		}
		50% {
			transform: translateY(-1.6px);
		}
	}
	@keyframes iou-steam {
		0%,
		100% {
			opacity: 0.35;
		}
		50% {
			opacity: 0.9;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.in-on-under-art * {
			animation: none !important;
		}
	}
</style>
