<script lang="ts">
	import type { BathStepId } from '#lib/bath.js';

	interface Props {
		step: BathStepId;
		label?: string;
	}

	let { step, label = '' }: Props = $props();
</script>

<svg viewBox="0 0 64 64" role="img" aria-label={label}>
	{#if step === 'water'}
		<rect x="2" y="2" width="60" height="60" rx="11" fill="#dcedf8" />
		<ellipse cx="30" cy="58.6" rx="25" ry="2.4" fill="#bcdcee" />
		<!-- freestanding bath faucet -->
		<g fill="none" stroke-linecap="round" stroke-linejoin="round">
			<path
				d="M51.5 55 V14 Q51.5 9.6 47 9.6 H45 Q41.5 9.6 41.5 13.4 V16.8"
				stroke="#463a3c"
				stroke-width="8"
			/>
			<path
				d="M51.5 55 V14 Q51.5 9.6 47 9.6 H45 Q41.5 9.6 41.5 13.4 V16.8"
				stroke="#c7d6df"
				stroke-width="4.4"
			/>
			<path d="M49.8 29 V14.6" stroke="#eef5f9" stroke-width="1.3" />
		</g>
		<rect
			x="45.3"
			y="6.4"
			width="12.4"
			height="3.8"
			rx="1.9"
			fill="#f2b84b"
			stroke="#463a3c"
			stroke-width="2"
			stroke-linejoin="round"
		/>
		<rect
			x="37.6"
			y="15.2"
			width="7.8"
			height="3.8"
			rx="1.9"
			fill="#a9bcc8"
			stroke="#463a3c"
			stroke-width="2"
		/>
		<!-- tub feet -->
		<rect
			x="15"
			y="55.5"
			width="6"
			height="4.2"
			rx="2"
			fill="#f0b24a"
			stroke="#463a3c"
			stroke-width="2"
		/>
		<rect
			x="37.5"
			y="55.5"
			width="6"
			height="4.2"
			rx="2"
			fill="#f0b24a"
			stroke="#463a3c"
			stroke-width="2"
		/>
		<!-- tub body -->
		<path d="M9 39 H48 L45.8 51.5 Q44.8 56 39.5 56 H17.5 Q12.2 56 11.2 51.5 Z" fill="#f6fbfe" />
		<path d="M41.6 39 H48 L45.8 51.5 Q44.9 55.6 40.5 56 H35 Q40 53 41.2 47 Z" fill="#dcecf6" />
		<path
			d="M9 39 H48 L45.8 51.5 Q44.8 56 39.5 56 H17.5 Q12.2 56 11.2 51.5 Z"
			fill="none"
			stroke="#463a3c"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<path
			d="M15 42 Q15.5 48 18.5 52"
			fill="none"
			stroke="#ffffff"
			stroke-width="2"
			stroke-linecap="round"
		/>
		<!-- water surface -->
		<ellipse
			cx="28.5"
			cy="32.2"
			rx="20.5"
			ry="4.2"
			fill="#6ec2ef"
			stroke="#463a3c"
			stroke-width="2"
		/>
		<ellipse cx="22" cy="30.9" rx="4" ry="1.1" fill="#a9e0f9" />
		<ellipse cx="33.5" cy="30.7" rx="2.2" ry="0.8" fill="#a9e0f9" />
		<ellipse
			cx="41.5"
			cy="31.6"
			rx="3.6"
			ry="1.1"
			fill="none"
			stroke="#cdeefb"
			stroke-width="1.2"
		/>
		<!-- foam bubbles on the water -->
		<g fill="#ffffff" stroke="#5aa8cf" stroke-width="1.4">
			<circle cx="11.6" cy="29.8" r="2.8" />
			<circle cx="15.2" cy="28.2" r="2.2" />
			<circle cx="18.2" cy="29.8" r="1.6" />
			<circle cx="36.4" cy="29.2" r="1.8" />
		</g>
		<!-- pouring stream -->
		<path
			d="M41.5 19.4 V30.6"
			fill="none"
			stroke="#4aa6dc"
			stroke-width="5.4"
			stroke-linecap="round"
		/>
		<path
			d="M41.5 19.4 V30.6"
			fill="none"
			stroke="#8fd8f8"
			stroke-width="3"
			stroke-linecap="round"
		/>
		<circle cx="37.2" cy="27.8" r="1.3" fill="#bfe8fb" />
		<circle cx="45.8" cy="28.4" r="1.2" fill="#bfe8fb" />
		<!-- tub rim -->
		<rect
			x="6.5"
			y="33"
			width="44"
			height="6"
			rx="3"
			fill="#fdfefe"
			stroke="#463a3c"
			stroke-width="2.2"
		/>
		<path
			d="M11.5 35.4 H30"
			fill="none"
			stroke="#e3f0f8"
			stroke-width="1.4"
			stroke-linecap="round"
		/>
		<!-- droplets -->
		<path
			d="M27.5 14.2 C24.4 18.4 24.1 19.8 24.1 20.6 a3.4 3.4 0 0 0 6.8 0 C30.9 19.8 30.6 18.4 27.5 14.2 Z"
			fill="#9bdef9"
			stroke="#3f96c9"
			stroke-width="1.5"
			stroke-linejoin="round"
		/>
		<path
			d="M34.4 11.2 C32.3 14.1 32.1 15 32.1 15.6 a2.3 2.3 0 0 0 4.6 0 C36.7 15 36.5 14.1 34.4 11.2 Z"
			fill="#9bdef9"
			stroke="#3f96c9"
			stroke-width="1.4"
			stroke-linejoin="round"
		/>
	{:else if step === 'undress'}
		<rect x="2" y="2" width="60" height="60" rx="11" fill="#fbeedb" />
		<ellipse cx="30.5" cy="57.8" rx="24.5" ry="2.3" fill="#eed9ba" />
		<!-- wooden stool -->
		<rect
			x="18"
			y="51"
			width="19"
			height="3.2"
			rx="1.2"
			fill="#b8753e"
			stroke="#463a3c"
			stroke-width="2"
		/>
		<rect
			x="13"
			y="45.5"
			width="6.5"
			height="11.7"
			rx="2"
			fill="#c98648"
			stroke="#463a3c"
			stroke-width="2.2"
		/>
		<rect
			x="35"
			y="45.5"
			width="6.5"
			height="11.7"
			rx="2"
			fill="#c98648"
			stroke="#463a3c"
			stroke-width="2.2"
		/>
		<rect
			x="6.5"
			y="40.5"
			width="45"
			height="5.5"
			rx="2.75"
			fill="#e3a965"
			stroke="#463a3c"
			stroke-width="2.2"
		/>
		<path d="M11 42.6 H35" fill="none" stroke="#f3c58e" stroke-width="1.5" stroke-linecap="round" />
		<!-- folded trousers -->
		<rect x="8" y="29" width="33.5" height="11.5" rx="2.5" fill="#5a93d8" />
		<path d="M10.5 29 H39 Q41.5 29 41.5 31.5 V32.6 H8 V31.5 Q8 29 10.5 29 Z" fill="#3f76bd" />
		<circle cx="24.75" cy="31" r="1.15" fill="#f8c94e" stroke="#463a3c" stroke-width="0.9" />
		<path
			d="M12.6 33.5 Q16 33.9 16.6 36.8 M37.4 33.5 Q34 33.9 33.4 36.8"
			fill="none"
			stroke="#a3c8ef"
			stroke-width="1.4"
			stroke-linecap="round"
		/>
		<path
			d="M24.75 33.5 V39.4"
			fill="none"
			stroke="#3f76bd"
			stroke-width="1.5"
			stroke-linecap="round"
		/>
		<path d="M8 37.4 H41.5 V38 Q41.5 40.5 39 40.5 H10.5 Q8 40.5 8 38 Z" fill="#7aa9e4" />
		<path
			d="M10.8 37.9 H38.7"
			fill="none"
			stroke="#eaf3fd"
			stroke-width="1"
			stroke-linecap="round"
			stroke-dasharray="2 2.4"
		/>
		<rect
			x="8"
			y="29"
			width="33.5"
			height="11.5"
			rx="2.5"
			fill="none"
			stroke="#463a3c"
			stroke-width="2.2"
		/>
		<!-- folded shirt -->
		<path
			d="M12 29.5 Q9 29.5 9 26.5 V20.5 Q9 16 13.5 16 H21.25 L24.75 19.6 L28.25 16 H36 Q40.5 16 40.5 20.5 V26.5 Q40.5 29.5 37.5 29.5 Z"
			fill="#af8fe9"
		/>
		<path
			d="M12.8 18 L19.4 23.6 M36.7 18 L30.1 23.6"
			fill="none"
			stroke="#8b6dcb"
			stroke-width="1.7"
			stroke-linecap="round"
		/>
		<path
			d="M24.75 19.8 V29"
			fill="none"
			stroke="#8b6dcb"
			stroke-width="1.3"
			stroke-linecap="round"
		/>
		<circle cx="24.75" cy="22.8" r="1.05" fill="#fffaf0" stroke="#8b6dcb" stroke-width="0.9" />
		<circle cx="24.75" cy="26.2" r="1.05" fill="#fffaf0" stroke="#8b6dcb" stroke-width="0.9" />
		<path
			d="M21.25 16 L24.75 19.6 L21.95 21.6 L18.55 17.3 Z"
			fill="#e7d9fb"
			stroke="#463a3c"
			stroke-width="1.4"
			stroke-linejoin="round"
		/>
		<path
			d="M28.25 16 L24.75 19.6 L27.55 21.6 L30.95 17.3 Z"
			fill="#e7d9fb"
			stroke="#463a3c"
			stroke-width="1.4"
			stroke-linejoin="round"
		/>
		<path
			d="M12 29.5 Q9 29.5 9 26.5 V20.5 Q9 16 13.5 16 H21.25 L24.75 19.6 L28.25 16 H36 Q40.5 16 40.5 20.5 V26.5 Q40.5 29.5 37.5 29.5 Z"
			fill="none"
			stroke="#463a3c"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<!-- pair of socks draped over the stool -->
		<path
			d="M42.7 54.2 V34.2 H50.7 V46.2 Q56 46.6 56 50.2 Q56 54.2 51.4 54.2 H45.2 Q42.7 54.2 42.7 51.5 Z"
			fill="#f39b6c"
		/>
		<rect x="42.7" y="34.2" width="8" height="3.6" fill="#fff6e6" />
		<path
			d="M42.7 54.2 V34.2 H50.7 V46.2 Q56 46.6 56 50.2 Q56 54.2 51.4 54.2 H45.2 Q42.7 54.2 42.7 51.5 Z"
			fill="none"
			stroke="#463a3c"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<path
			d="M46.7 55.8 V35.8 H54.7 V47.8 Q60 48.2 60 51.8 Q60 55.8 55.4 55.8 H49.2 Q46.7 55.8 46.7 53.1 Z"
			fill="#f9c84f"
		/>
		<rect x="46.7" y="35.8" width="8" height="3.9" fill="#fff6e6" />
		<rect x="46.7" y="39.2" width="8" height="1.3" fill="#f08d6c" />
		<rect x="46.7" y="42.7" width="8" height="1.5" fill="#fff6e6" />
		<path
			d="M57.2 48.5 Q60 48.6 60 51.8 Q60 55.8 55.4 55.8 H54.6 Q58 53 57.2 48.5 Z"
			fill="#fff6e6"
		/>
		<path d="M46.7 51.4 Q46.7 55.8 49.2 55.8 H51.2 Q48.7 53.8 49.1 51.4 Z" fill="#fff6e6" />
		<path
			d="M46.7 55.8 V35.8 H54.7 V47.8 Q60 48.2 60 51.8 Q60 55.8 55.4 55.8 H49.2 Q46.7 55.8 46.7 53.1 Z"
			fill="none"
			stroke="#463a3c"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
	{:else if step === 'soap'}
		<rect x="2" y="2" width="60" height="60" rx="11" fill="#dff4ee" />
		<ellipse cx="32" cy="55.6" rx="24" ry="3" fill="#bfe3da" />
		<!-- bar of soap -->
		<path
			d="M10.5 31 V40.5 Q10.5 49.5 19.5 49.5 H40.5 Q49.5 49.5 49.5 40.5 V31 Z"
			fill="#f6c750"
			stroke="#463a3c"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<path
			d="M15.6 43.6 Q15.8 45.8 18.4 46.4"
			fill="none"
			stroke="#ffe08a"
			stroke-width="1.8"
			stroke-linecap="round"
		/>
		<ellipse
			cx="30"
			cy="31"
			rx="19.5"
			ry="8.5"
			fill="#ffe68f"
			stroke="#463a3c"
			stroke-width="2.2"
		/>
		<path
			d="M16.8 28.4 Q20.4 25 25.4 24.4"
			fill="none"
			stroke="#fff9dd"
			stroke-width="2"
			stroke-linecap="round"
		/>
		<g fill="#f8d56d" stroke="#d39d31" stroke-width="1.2">
			<circle cx="22.5" cy="31.6" r="2.9" />
			<circle cx="29.2" cy="30.3" r="2.1" />
			<circle cx="27.2" cy="33.9" r="1.7" />
		</g>
		<!-- foam lather resting on the soap -->
		<g fill="#fffdf8" stroke="#463a3c" stroke-width="4.4">
			<circle cx="35" cy="22.6" r="2.9" />
			<circle cx="39.8" cy="21.6" r="3.8" />
			<circle cx="44.6" cy="24.2" r="3.6" />
			<circle cx="48.4" cy="27.8" r="3" />
			<circle cx="38.6" cy="25.6" r="3.2" />
			<circle cx="51.2" cy="31.6" r="2.4" />
		</g>
		<g fill="#fffdf8">
			<circle cx="35" cy="22.6" r="2.9" />
			<circle cx="39.8" cy="21.6" r="3.8" />
			<circle cx="44.6" cy="24.2" r="3.6" />
			<circle cx="48.4" cy="27.8" r="3" />
			<circle cx="38.6" cy="25.6" r="3.2" />
			<circle cx="51.2" cy="31.6" r="2.4" />
		</g>
		<circle cx="41" cy="23.4" r="1.5" fill="#d6edf3" />
		<!-- foam base -->
		<g fill="#fffdf8" stroke="#463a3c" stroke-width="4.4">
			<circle cx="9.8" cy="47.4" r="4.2" />
			<circle cx="14.2" cy="51.6" r="5" />
			<circle cx="21" cy="53.6" r="5.2" />
			<circle cx="29" cy="54.2" r="5.4" />
			<circle cx="37.5" cy="53.8" r="5.2" />
			<circle cx="45" cy="52.2" r="5" />
			<circle cx="51.5" cy="49.4" r="4.6" />
			<circle cx="55.4" cy="45.2" r="3.6" />
		</g>
		<g fill="#fffdf8">
			<circle cx="9.8" cy="47.4" r="4.2" />
			<circle cx="14.2" cy="51.6" r="5" />
			<circle cx="21" cy="53.6" r="5.2" />
			<circle cx="29" cy="54.2" r="5.4" />
			<circle cx="37.5" cy="53.8" r="5.2" />
			<circle cx="45" cy="52.2" r="5" />
			<circle cx="51.5" cy="49.4" r="4.6" />
			<circle cx="55.4" cy="45.2" r="3.6" />
		</g>
		<g fill="#d6edf3">
			<circle cx="17.5" cy="52.5" r="1.7" />
			<circle cx="25.5" cy="53.2" r="1.9" />
			<circle cx="33.5" cy="53.6" r="1.6" />
			<circle cx="42" cy="52.4" r="1.8" />
			<circle cx="49.5" cy="50" r="1.5" />
		</g>
		<circle cx="12" cy="44.6" r="2.2" fill="#ffffff" stroke="#4a9cc2" stroke-width="1.6" />
		<circle cx="22.5" cy="48.6" r="1.8" fill="#ffffff" stroke="#4a9cc2" stroke-width="1.6" />
		<!-- floating bubbles -->
		<g fill="#f2fbfe" stroke="#4a9cc2" stroke-width="1.8">
			<circle cx="51" cy="13.6" r="5" />
			<circle cx="41.5" cy="8.8" r="3.1" />
			<circle cx="56.6" cy="24.6" r="2.2" />
			<circle cx="31.5" cy="10.4" r="2.1" />
		</g>
		<g fill="none" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round">
			<path d="M47.3 12.5 Q47.9 10.5 49.9 9.8" />
			<path d="M39.2 8 Q39.6 6.4 41 6.1" />
			<path d="M54.9 24 Q55.1 23.1 55.9 22.8" />
			<path d="M30 9.8 Q30.2 9 30.9 8.7" />
		</g>
		<!-- sparkles -->
		<g fill="#ffd166" stroke="#c48f2c" stroke-width="1.1" stroke-linejoin="round">
			<path
				d="M13.2 10 Q13.2 13.4 16.6 13.4 Q13.2 13.4 13.2 16.8 Q13.2 13.4 9.8 13.4 Q13.2 13.4 13.2 10 Z"
			/>
			<path
				d="M23.4 6.2 Q23.4 8.2 25.4 8.2 Q23.4 8.2 23.4 10.2 Q23.4 8.2 21.4 8.2 Q23.4 8.2 23.4 6.2 Z"
			/>
			<path
				d="M57.4 6 Q57.4 8.2 59.6 8.2 Q57.4 8.2 57.4 10.4 Q57.4 8.2 55.2 8.2 Q57.4 8.2 57.4 6 Z"
			/>
		</g>
	{:else if step === 'hair'}
		<rect x="2" y="2" width="60" height="60" rx="11" fill="#fde7dc" />
		<!-- hair at the back -->
		<path
			d="M15.8 44 Q12 29 19.5 21.5 Q27 14.2 36.5 15.6 Q47 17.2 48.6 30 Q49.2 37 48 44 Q47.6 46 45 46 H19 Q16.2 46 15.8 44 Z"
			fill="#7b4b30"
			stroke="#463a3c"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<path
			d="M17.6 38.6 Q17.4 35.4 18.8 32.6"
			fill="none"
			stroke="#a56c46"
			stroke-width="1.5"
			stroke-linecap="round"
		/>
		<!-- ears -->
		<circle cx="16.8" cy="41.5" r="3.3" fill="#f9d6b6" stroke="#463a3c" stroke-width="2.2" />
		<circle cx="47.2" cy="41.5" r="3.3" fill="#f9d6b6" stroke="#463a3c" stroke-width="2.2" />
		<!-- face -->
		<ellipse cx="32" cy="40" rx="13.8" ry="13" fill="#f9d6b6" stroke="#463a3c" stroke-width="2.2" />
		<path
			d="M16.2 40.4 q-1.3 1.1 0 2.3 M47.8 40.4 q1.3 1.1 0 2.3"
			fill="none"
			stroke="#d99b77"
			stroke-width="1.4"
			stroke-linecap="round"
		/>
		<!-- fringe -->
		<path
			d="M18.6 35 Q17.4 28 22.6 24.6 Q28.5 21 35 23 Q42.6 23.6 45.4 34.5 Q41.2 31.2 37.6 33.8 Q34.4 29.8 30.4 33.4 Q26 30.2 21.8 33.6 Q20 33.8 18.6 35 Z"
			fill="#7b4b30"
			stroke="#463a3c"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<!-- shampoo foam piled on the hair -->
		<g fill="#fffdf8" stroke="#463a3c" stroke-width="4.4">
			<circle cx="17.2" cy="23.2" r="4.3" />
			<circle cx="20.6" cy="18.4" r="4.8" />
			<circle cx="26.6" cy="14.8" r="5.2" />
			<circle cx="33.4" cy="12.6" r="5.6" />
			<circle cx="40.2" cy="14.4" r="5.2" />
			<circle cx="46" cy="18.2" r="4.8" />
			<circle cx="49.8" cy="22.8" r="4.2" />
			<circle cx="43.2" cy="22.2" r="4" />
			<circle cx="36.4" cy="21.4" r="4.2" />
			<circle cx="28.8" cy="22.2" r="4.2" />
			<circle cx="22.2" cy="23.6" r="3.4" />
			<circle cx="25.2" cy="20" r="2.2" />
			<circle cx="32" cy="18.8" r="2.6" />
		</g>
		<g fill="#fffdf8">
			<circle cx="17.2" cy="23.2" r="4.3" />
			<circle cx="20.6" cy="18.4" r="4.8" />
			<circle cx="26.6" cy="14.8" r="5.2" />
			<circle cx="33.4" cy="12.6" r="5.6" />
			<circle cx="40.2" cy="14.4" r="5.2" />
			<circle cx="46" cy="18.2" r="4.8" />
			<circle cx="49.8" cy="22.8" r="4.2" />
			<circle cx="43.2" cy="22.2" r="4" />
			<circle cx="36.4" cy="21.4" r="4.2" />
			<circle cx="28.8" cy="22.2" r="4.2" />
			<circle cx="22.2" cy="23.6" r="3.4" />
			<circle cx="25.2" cy="20" r="2.2" />
			<circle cx="32" cy="18.8" r="2.6" />
		</g>
		<g fill="#d9eef6">
			<circle cx="25.6" cy="17.4" r="1.8" />
			<circle cx="35" cy="15.4" r="2" />
			<circle cx="44.4" cy="20.2" r="1.6" />
		</g>
		<circle cx="19.4" cy="29.4" r="2.5" fill="#fffdf8" stroke="#463a3c" stroke-width="1.9" />
		<circle cx="44.8" cy="29" r="2.2" fill="#fffdf8" stroke="#463a3c" stroke-width="1.9" />
		<!-- rosy cheeks and happy face -->
		<circle cx="22.6" cy="45" r="2.7" fill="#f4a0a0" opacity="0.7" />
		<circle cx="41.4" cy="45" r="2.7" fill="#f4a0a0" opacity="0.7" />
		<path
			d="M24.6 40.4 Q27 38 29.4 40.4 M34.6 40.4 Q37 38 39.4 40.4"
			fill="none"
			stroke="#463a3c"
			stroke-width="2.2"
			stroke-linecap="round"
		/>
		<path
			d="M24.2 41.2 l-1.4 0.7 M39.8 41.2 l1.4 0.7"
			fill="none"
			stroke="#463a3c"
			stroke-width="1.6"
			stroke-linecap="round"
		/>
		<path
			d="M31.2 43.2 Q32.4 44.2 33.4 43.2"
			fill="none"
			stroke="#c98c64"
			stroke-width="1.5"
			stroke-linecap="round"
		/>
		<path
			d="M27.6 46.2 Q32 49.8 36.4 46.2"
			fill="none"
			stroke="#463a3c"
			stroke-width="2.2"
			stroke-linecap="round"
		/>
		<!-- bath towel -->
		<path
			d="M13.4 59.8 Q14 54.8 20.2 53.6 Q26.4 57.2 32 57.2 Q37.6 57.2 43.8 53.6 Q50 54.8 50.6 59.8 Q50.7 60.8 49.6 60.8 H14.4 Q13.3 60.8 13.4 59.8 Z"
			fill="#f5a0a0"
			stroke="#463a3c"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<path
			d="M21.4 55.4 Q27 59 32 59 Q37 59 42.6 55.4"
			fill="none"
			stroke="#fff3ec"
			stroke-width="1.8"
			stroke-linecap="round"
		/>
		<!-- bubbles -->
		<g fill="#f2fbfe" stroke="#4a9cc2" stroke-width="1.7">
			<circle cx="8.6" cy="15.8" r="4" />
			<circle cx="8.9" cy="30.4" r="2.3" />
			<circle cx="54.6" cy="29.6" r="3.4" />
			<circle cx="55.8" cy="14" r="2.5" />
			<circle cx="53.8" cy="44.5" r="2" />
			<circle cx="8.8" cy="44.6" r="2" />
		</g>
		<g fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round">
			<path d="M5.6 14.8 Q6 13 7.6 12.6" />
			<path d="M7.3 29.8 Q7.5 29 8.3 28.7" />
			<path d="M52.2 28.6 Q52.6 27.2 53.8 26.8" />
			<path d="M54 13.2 Q54.3 12.2 55.2 11.9" />
			<path d="M52.4 43.9 Q52.6 43.1 53.4 42.9" />
			<path d="M7.4 44 Q7.6 43.2 8.4 43" />
		</g>
		<!-- sparkles -->
		<g fill="#ffd166" stroke="#c48f2c" stroke-width="1" stroke-linejoin="round">
			<path
				d="M57.2 5.2 Q57.2 7.4 59.4 7.4 Q57.2 7.4 57.2 9.6 Q57.2 7.4 55 7.4 Q57.2 7.4 57.2 5.2 Z"
			/>
			<path
				d="M5.8 22.4 Q5.8 24.2 7.6 24.2 Q5.8 24.2 5.8 26 Q5.8 24.2 4 24.2 Q5.8 24.2 5.8 22.4 Z"
			/>
		</g>
	{:else if step === 'rinse'}
		<rect x="2" y="2" width="60" height="60" rx="11" fill="#e2e9fb" />
		<ellipse cx="32" cy="59.2" rx="23" ry="2.2" fill="#cbd4f1" />
		<!-- shower pipe and head -->
		<rect
			x="29.2"
			y="4"
			width="5.6"
			height="11"
			rx="2.4"
			fill="#c5d5de"
			stroke="#463a3c"
			stroke-width="2.2"
		/>
		<path
			d="M30.7 6 V13.4"
			fill="none"
			stroke="#eef5f8"
			stroke-width="1.3"
			stroke-linecap="round"
		/>
		<path
			d="M23.5 16.5 H40.5 Q46.5 16.5 48.2 22.4 L49.5 25.5 H14.5 L15.8 22.4 Q17.5 16.5 23.5 16.5 Z"
			fill="#72bfc7"
			stroke="#463a3c"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<path
			d="M21 19 Q18.2 21 17.2 24"
			fill="none"
			stroke="#b3e2e6"
			stroke-width="1.6"
			stroke-linecap="round"
		/>
		<rect
			x="25.5"
			y="12.5"
			width="13"
			height="4.5"
			rx="2"
			fill="#aebfca"
			stroke="#463a3c"
			stroke-width="2.2"
		/>
		<rect
			x="12.5"
			y="24.8"
			width="39"
			height="5.4"
			rx="2.7"
			fill="#f2fafb"
			stroke="#463a3c"
			stroke-width="2.2"
		/>
		<g fill="#8fb3c0">
			<circle cx="19" cy="27.5" r="1.1" />
			<circle cx="25.6" cy="27.5" r="1.1" />
			<circle cx="32" cy="27.5" r="1.1" />
			<circle cx="38.4" cy="27.5" r="1.1" />
			<circle cx="45" cy="27.5" r="1.1" />
		</g>
		<!-- water streams -->
		<g fill="none" stroke="#4aa6dc" stroke-width="3.6" stroke-linecap="round">
			<path d="M19 30.5 L13.5 51" />
			<path d="M25.6 30.5 L22 53" />
			<path d="M32 30.5 V53.5" />
			<path d="M38.4 30.5 L42 53" />
			<path d="M45 30.5 L50.5 50.5" />
		</g>
		<g fill="none" stroke="#9bdcf8" stroke-width="1.9" stroke-linecap="round">
			<path d="M19 30.5 L13.5 51" />
			<path d="M25.6 30.5 L22 53" />
			<path d="M32 30.5 V53.5" />
			<path d="M38.4 30.5 L42 53" />
			<path d="M45 30.5 L50.5 50.5" />
		</g>
		<!-- flying droplets -->
		<g fill="#8fd8f8" stroke="#4a9fce" stroke-width="1.1">
			<circle cx="20.4" cy="41.4" r="1.6" />
			<circle cx="27.9" cy="39.4" r="1.8" />
			<circle cx="36.2" cy="42.8" r="1.6" />
			<circle cx="43.6" cy="38.6" r="1.5" />
		</g>
		<!-- foam and bubbles being rinsed -->
		<g fill="#fffdf8" stroke="#463a3c" stroke-width="4.4">
			<circle cx="13.5" cy="53.6" r="3.8" />
			<circle cx="19.5" cy="54.8" r="4.2" />
			<circle cx="27" cy="55.2" r="4.2" />
			<circle cx="34.5" cy="55.4" r="4.3" />
			<circle cx="42" cy="54.9" r="4.2" />
			<circle cx="48.5" cy="53.4" r="3.9" />
			<circle cx="53" cy="50.8" r="3.2" />
		</g>
		<g fill="#fffdf8">
			<circle cx="13.5" cy="53.6" r="3.8" />
			<circle cx="19.5" cy="54.8" r="4.2" />
			<circle cx="27" cy="55.2" r="4.2" />
			<circle cx="34.5" cy="55.4" r="4.3" />
			<circle cx="42" cy="54.9" r="4.2" />
			<circle cx="48.5" cy="53.4" r="3.9" />
			<circle cx="53" cy="50.8" r="3.2" />
		</g>
		<g fill="#d6ecf4">
			<circle cx="21.5" cy="55.3" r="1.6" />
			<circle cx="30.5" cy="56.2" r="1.9" />
			<circle cx="39.5" cy="55.8" r="1.7" />
			<circle cx="47" cy="53.6" r="1.3" />
		</g>
		<g fill="#ffffff" stroke="#4a9cc2" stroke-width="1.6">
			<circle cx="16.8" cy="49" r="2.2" />
			<circle cx="36.8" cy="48.4" r="1.7" />
			<circle cx="48.6" cy="47.6" r="2.3" />
			<circle cx="53.4" cy="44.6" r="1.6" />
		</g>
		<!-- floating bubbles -->
		<g fill="#f2fbfe" stroke="#4a9cc2" stroke-width="1.7">
			<circle cx="7.8" cy="36.6" r="3" />
			<circle cx="56.6" cy="37.6" r="3.4" />
			<circle cx="57.2" cy="25.4" r="2.2" />
			<circle cx="6.8" cy="24.2" r="2.3" />
		</g>
		<g fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round">
			<path d="M5.6 35.8 Q5.9 34.6 6.9 34.3" />
			<path d="M54.2 36.6 Q54.6 35.2 55.8 34.8" />
			<path d="M55.6 24.8 Q55.8 24 56.6 23.7" />
			<path d="M5.2 23.6 Q5.4 22.8 6.2 22.5" />
		</g>
	{:else if step === 'dry'}
		<rect x="2" y="2" width="60" height="60" rx="11" fill="#e9f3df" />
		<!-- towel loop behind the rail -->
		<path
			d="M18 14.2 Q17.5 8.6 23 8.6 H41 Q46.5 8.6 46 14.2 Z"
			fill="#f7a3a3"
			stroke="#463a3c"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<!-- towel rail -->
		<rect
			x="8"
			y="12.8"
			width="48"
			height="5.4"
			rx="2.7"
			fill="#c9d6de"
			stroke="#463a3c"
			stroke-width="2.2"
		/>
		<circle cx="8" cy="15.5" r="3.2" fill="#aebfca" stroke="#463a3c" stroke-width="2.2" />
		<circle cx="56" cy="15.5" r="3.2" fill="#aebfca" stroke="#463a3c" stroke-width="2.2" />
		<path
			d="M11.4 14.6 H15.6 M48.4 14.6 H52.6"
			fill="none"
			stroke="#eef5f8"
			stroke-width="1.2"
			stroke-linecap="round"
		/>
		<!-- hanging towel -->
		<path
			d="M19.4 12.6 H44.6 Q46.6 12.6 46.7 14.6 L48.2 50.4 Q48.3 52.2 46.4 52.4 Q44.6 52.6 44.3 54.4 Q44 56.2 42.1 56.2 Q40.2 56.2 39.8 54.3 Q39.4 52.5 37.5 52.5 Q35.6 52.5 35.2 54.5 Q34.8 56.4 32.4 56.4 Q30 56.4 29.6 54.5 Q29.2 52.5 27.3 52.5 Q25.4 52.5 25 54.3 Q24.6 56.2 22.7 56.2 Q20.8 56.2 20.5 54.4 Q20.2 52.6 18.4 52.4 Q16.5 52.2 16.6 50.4 Z"
			fill="#f79595"
		/>
		<rect x="17.5" y="42.8" width="30.5" height="3.4" fill="#fff7ef" />
		<rect x="17.4" y="48.6" width="30.8" height="1.7" fill="#fff7ef" />
		<path
			d="M21.2 18.6 Q20.4 29 20.8 39.6"
			fill="none"
			stroke="#ffc6c2"
			stroke-width="2"
			stroke-linecap="round"
		/>
		<path
			d="M43.4 18.6 Q44.4 29 44.2 39.6"
			fill="none"
			stroke="#ea8383"
			stroke-width="2"
			stroke-linecap="round"
		/>
		<path
			d="M32 15.8 V22.6"
			fill="none"
			stroke="#ea8383"
			stroke-width="1.6"
			stroke-linecap="round"
		/>
		<path
			d="M32 39.2 C29.4 37.2 27.2 35.4 27.2 33.2 A2.6 2.6 0 0 1 32 32.1 A2.6 2.6 0 0 1 36.8 33.2 C36.8 35.4 34.6 37.2 32 39.2 Z"
			fill="#fff3ea"
		/>
		<path
			d="M19.4 12.6 H44.6 Q46.6 12.6 46.7 14.6 L48.2 50.4 Q48.3 52.2 46.4 52.4 Q44.6 52.6 44.3 54.4 Q44 56.2 42.1 56.2 Q40.2 56.2 39.8 54.3 Q39.4 52.5 37.5 52.5 Q35.6 52.5 35.2 54.5 Q34.8 56.4 32.4 56.4 Q30 56.4 29.6 54.5 Q29.2 52.5 27.3 52.5 Q25.4 52.5 25 54.3 Q24.6 56.2 22.7 56.2 Q20.8 56.2 20.5 54.4 Q20.2 52.6 18.4 52.4 Q16.5 52.2 16.6 50.4 Z"
			fill="none"
			stroke="#463a3c"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<!-- soft fluff sparkles -->
		<g fill="#ffd166" stroke="#c48f2c" stroke-width="1.1" stroke-linejoin="round">
			<path d="M10 17.6 Q10 20.6 13 20.6 Q10 20.6 10 23.6 Q10 20.6 7 20.6 Q10 20.6 10 17.6 Z" />
			<path
				d="M54.8 25.2 Q54.8 28.8 58.4 28.8 Q54.8 28.8 54.8 32.4 Q54.8 28.8 51.2 28.8 Q54.8 28.8 54.8 25.2 Z"
			/>
			<path
				d="M11.6 36.4 Q11.6 38.6 13.8 38.6 Q11.6 38.6 11.6 40.8 Q11.6 38.6 9.4 38.6 Q11.6 38.6 11.6 36.4 Z"
			/>
			<path
				d="M55.4 41.6 Q55.4 44 57.8 44 Q55.4 44 55.4 46.4 Q55.4 44 53 44 Q55.4 44 55.4 41.6 Z"
			/>
		</g>
	{/if}
</svg>
