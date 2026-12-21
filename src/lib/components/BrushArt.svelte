<script lang="ts">
	import type { ToothStepId } from '#lib/brush-teeth.js';

	interface Props {
		step: ToothStepId;
		label?: string;
	}

	let { step, label = '' }: Props = $props();
</script>

<svg class="idle-wiggle" viewBox="0 0 64 64" role="img" aria-label={label}>
	{#if step === 'wet'}
		<!-- faucet -->
		<rect x="32" y="2" width="10" height="5" rx="2.5" fill="#8fb3cc" />
		<path
			d="M36,4 H51 Q56,4 56,9 V15 H49 V10 Q49,8 47,8 H36 Z"
			fill="#b8c4cc"
			stroke="#8d9ba5"
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
		<!-- running water -->
		<path
			d="M52.5,15 Q51,24 46,30"
			stroke="#7ec0f0"
			stroke-width="3"
			fill="none"
			stroke-linecap="round"
		/>
		<circle cx="41" cy="34" r="2.2" fill="#7ec0f0" />
		<circle cx="56" cy="25" r="1.8" fill="#bfe4fa" />
		<!-- wet toothbrush -->
		<g transform="rotate(18 42 40)">
			<rect x="39" y="34" width="6" height="27" rx="3" fill="#4a90d9" />
			<rect x="41.5" y="43" width="1.6" height="12" rx="0.8" fill="#8cc7ea" />
			<rect
				x="33"
				y="23"
				width="18"
				height="12"
				rx="5"
				fill="#fff8e8"
				stroke="#d7cdbb"
				stroke-width="1.5"
			/>
			<rect
				x="35"
				y="17"
				width="4"
				height="8"
				rx="1.5"
				fill="#cdeafa"
				stroke="#8cc7ea"
				stroke-width="1"
			/>
			<rect
				x="40"
				y="16"
				width="4"
				height="9"
				rx="1.5"
				fill="#cdeafa"
				stroke="#8cc7ea"
				stroke-width="1"
			/>
			<rect
				x="45"
				y="17"
				width="4"
				height="8"
				rx="1.5"
				fill="#cdeafa"
				stroke="#8cc7ea"
				stroke-width="1"
			/>
		</g>
		<circle cx="36" cy="14" r="1.6" fill="#bfe4fa" />
		<circle cx="47" cy="12" r="1.4" fill="#7ec0f0" />
	{:else if step === 'paste'}
		<!-- toothpaste tube -->
		<g transform="rotate(24 48 18)">
			<rect
				x="35"
				y="8"
				width="27"
				height="16"
				rx="5"
				fill="#fff8e8"
				stroke="#e0d5c2"
				stroke-width="2"
			/>
			<rect x="41" y="8" width="9" height="16" fill="#f7d154" />
			<rect x="60" y="8" width="4" height="16" rx="1.5" fill="#e8dcc8" />
			<rect
				x="29"
				y="12"
				width="8"
				height="8"
				rx="2"
				fill="#7ec8f0"
				stroke="#5aa9e6"
				stroke-width="1.5"
			/>
		</g>
		<!-- paste swirl on bristles -->
		<path
			d="M35,34 Q39,27 44,32 Q48,36 53,30"
			stroke="#7ec8f0"
			stroke-width="4"
			fill="none"
			stroke-linecap="round"
		/>
		<path
			d="M46,31 Q48,28 51,30"
			stroke="#cdeafa"
			stroke-width="2"
			fill="none"
			stroke-linecap="round"
		/>
		<!-- toothbrush -->
		<rect x="4" y="43" width="31" height="7" rx="3.5" fill="#4a90d9" />
		<rect
			x="31"
			y="38"
			width="22"
			height="16"
			rx="5"
			fill="#fff8e8"
			stroke="#d7cdbb"
			stroke-width="1.5"
		/>
		<rect
			x="33"
			y="32"
			width="18"
			height="8"
			rx="2"
			fill="#eaf6ff"
			stroke="#c5e3f5"
			stroke-width="1"
		/>
		<path
			d="M37,33 V39 M41,33 V39 M45,33 V39 M49,33 V39"
			stroke="#bfe4fa"
			stroke-width="1.4"
			stroke-linecap="round"
		/>
		<circle cx="58" cy="27" r="2.2" fill="#7ec8f0" />
	{:else if step === 'top'}
		<!-- open mouth -->
		<path
			d="M6,27 Q32,9 58,27 Q56,57 32,58 Q8,57 6,27 Z"
			fill="#a94858"
			stroke="#e07d7d"
			stroke-width="2.5"
		/>
		<!-- upper teeth row -->
		<path
			d="M11,27 Q32,16 53,27 L50,36 Q32,27 14,36 Z"
			fill="#fff8e8"
			stroke="#e4d8c4"
			stroke-width="1.3"
		/>
		<path
			d="M22,21.5 V32 M32,19.5 V30 M42,21.5 V32"
			stroke="#e4d8c4"
			stroke-width="1.3"
			stroke-linecap="round"
		/>
		<!-- tongue peeking below -->
		<path d="M20,48 Q32,39 44,48 Q39,54 32,54 Q25,54 20,48 Z" fill="#f4a3a3" />
		<!-- toothbrush on upper teeth -->
		<rect x="40" y="7" width="22" height="6" rx="3" fill="#4a90d9" transform="rotate(-14 51 10)" />
		<rect
			x="22"
			y="11"
			width="21"
			height="8"
			rx="3"
			fill="#fff8e8"
			stroke="#d7cdbb"
			stroke-width="1.5"
		/>
		<rect
			x="24"
			y="17"
			width="17"
			height="6"
			rx="2"
			fill="#bfe4fa"
			stroke="#8cc7ea"
			stroke-width="1"
		/>
		<path
			d="M28,18 V22 M33,18 V22 M38,18 V22"
			stroke="#fff"
			stroke-width="1.3"
			stroke-linecap="round"
		/>
		<!-- foam bubbles -->
		<circle cx="16" cy="20" r="3" fill="#fff" opacity="0.9" />
		<circle cx="52" cy="17" r="2.4" fill="#fff" opacity="0.85" />
		<circle cx="10" cy="32" r="2" fill="#fff" opacity="0.8" />
	{:else if step === 'bottom'}
		<!-- open mouth -->
		<path
			d="M6,24 Q32,9 58,24 Q56,57 32,59 Q8,57 6,24 Z"
			fill="#a94858"
			stroke="#e07d7d"
			stroke-width="2.5"
		/>
		<!-- upper teeth -->
		<path
			d="M11,24 Q32,15 53,24 L50,31 Q32,23 14,31 Z"
			fill="#fff8e8"
			stroke="#e4d8c4"
			stroke-width="1.3"
		/>
		<path
			d="M22,19 V28 M32,17 V27 M42,19 V28"
			stroke="#e4d8c4"
			stroke-width="1.3"
			stroke-linecap="round"
		/>
		<!-- lower teeth row -->
		<path
			d="M12,45 Q32,55 52,45 L55,50 Q32,62 9,50 Z"
			fill="#fff8e8"
			stroke="#e4d8c4"
			stroke-width="1.3"
		/>
		<path
			d="M22,50 V55 M32,52 V58 M42,50 V55"
			stroke="#e4d8c4"
			stroke-width="1.3"
			stroke-linecap="round"
		/>
		<!-- toothbrush on lower teeth -->
		<rect x="40" y="54" width="22" height="6" rx="3" fill="#4a90d9" transform="rotate(-8 51 57)" />
		<rect
			x="20"
			y="48"
			width="22"
			height="8"
			rx="3"
			fill="#fff8e8"
			stroke="#d7cdbb"
			stroke-width="1.5"
		/>
		<rect
			x="22"
			y="42"
			width="18"
			height="7"
			rx="2"
			fill="#bfe4fa"
			stroke="#8cc7ea"
			stroke-width="1"
		/>
		<path
			d="M26,43 V47 M31,43 V47 M36,43 V47"
			stroke="#fff"
			stroke-width="1.3"
			stroke-linecap="round"
		/>
		<!-- foam bubbles -->
		<circle cx="52" cy="42" r="3" fill="#fff" opacity="0.9" />
		<circle cx="10" cy="37" r="2.2" fill="#fff" opacity="0.8" />
		<circle cx="17" cy="44" r="1.8" fill="#fff" opacity="0.85" />
	{:else if step === 'tongue'}
		<!-- open mouth -->
		<path
			d="M8,22 Q32,8 56,22 Q55,50 32,53 Q9,50 8,22 Z"
			fill="#a94858"
			stroke="#e07d7d"
			stroke-width="2.5"
		/>
		<!-- upper teeth -->
		<path
			d="M12,22 Q32,13 52,22 L49,29 Q32,21 15,29 Z"
			fill="#fff8e8"
			stroke="#e4d8c4"
			stroke-width="1.3"
		/>
		<path
			d="M22,17.5 V26 M32,15.5 V25 M42,17.5 V26"
			stroke="#e4d8c4"
			stroke-width="1.3"
			stroke-linecap="round"
		/>
		<!-- tongue out -->
		<path
			d="M18,34 Q32,26 46,34 Q51,53 32,58 Q13,53 18,34 Z"
			fill="#f48f9b"
			stroke="#e07d8d"
			stroke-width="2"
			stroke-linejoin="round"
		/>
		<path d="M32,36 V53" stroke="#e07d8d" stroke-width="1.8" stroke-linecap="round" />
		<!-- toothbrush across tongue -->
		<rect x="38" y="36" width="24" height="6" rx="3" fill="#4a90d9" transform="rotate(-10 50 39)" />
		<rect
			x="15"
			y="32"
			width="22"
			height="9"
			rx="3.5"
			fill="#fff8e8"
			stroke="#d7cdbb"
			stroke-width="1.5"
		/>
		<rect
			x="17"
			y="40"
			width="18"
			height="6"
			rx="2"
			fill="#bfe4fa"
			stroke="#8cc7ea"
			stroke-width="1"
		/>
		<path
			d="M21,41 V45 M26,41 V45 M31,41 V45"
			stroke="#fff"
			stroke-width="1.3"
			stroke-linecap="round"
		/>
		<!-- foam bubbles -->
		<circle cx="49" cy="29" r="2.6" fill="#fff" opacity="0.9" />
		<circle cx="10" cy="30" r="2" fill="#fff" opacity="0.8" />
		<circle cx="54" cy="48" r="2.2" fill="#fff" opacity="0.8" />
	{:else}
		<!-- rinse cup with water -->
		<path
			d="M15,20 H49 L44,52 Q32,59 20,52 Z"
			fill="#e6f5fc"
			stroke="#5aa9e6"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path d="M18,31 H46 L42.5,50 Q32,55 21.5,50 Z" fill="#7ec8f0" opacity="0.75" />
		<path
			d="M18,31 Q23,27 28,31 T38,31 T47,30"
			fill="none"
			stroke="#fff"
			stroke-width="2"
			stroke-linecap="round"
		/>
		<circle cx="27" cy="42" r="2.6" fill="#fff" opacity="0.85" />
		<circle cx="36" cy="45" r="2" fill="#fff" opacity="0.8" />
		<circle cx="33" cy="38" r="1.6" fill="#fff" opacity="0.75" />
		<!-- swish swirls -->
		<path
			d="M8,32 Q4,42 11,50"
			fill="none"
			stroke="#7ec0f0"
			stroke-width="2.5"
			stroke-linecap="round"
		/>
		<path
			d="M56,32 Q60,42 53,50"
			fill="none"
			stroke="#7ec0f0"
			stroke-width="2.5"
			stroke-linecap="round"
		/>
		<!-- sparkle -->
		<path d="M50,10 L52,15 L57,17 L52,19 L50,24 L48,19 L43,17 L48,15 Z" fill="#f5c84c" />
		<circle cx="16" cy="15" r="2.2" fill="#bfe4fa" />
		<circle cx="43" cy="8" r="1.8" fill="#7ec0f0" />
	{/if}
</svg>
