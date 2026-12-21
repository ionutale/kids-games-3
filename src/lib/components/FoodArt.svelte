<script lang="ts">
	import type { FoodId } from '#lib/healthy-choice.js';

	interface Props {
		food: FoodId;
		/** Stagger index for the idle motion phase. */
		i?: number;
	}

	let { food, i = 0 }: Props = $props();
</script>

{#if food === 'apple'}
	<svg
		class="food-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke-linejoin="round" stroke-linecap="round">
			<path
				d="M45,21 Q53,9 64,13 Q58,24 45,21 Z"
				fill="#6fbf73"
				stroke="#4a3728"
				stroke-width="2.2"
			/>
			<path d="M49,19 Q54,15 59,14" stroke="#3f8f4f" stroke-width="1.6" fill="none" />
			<path d="M40,31 Q40,22 45,17" stroke="#7a4a2a" stroke-width="3.4" fill="none" />
			<path
				d="M40,31 C33,23 19,25 17,40 C15,55 26,67 36,66 C38,66 39,65 40,65 C41,65 42,66 44,66 C54,67 65,55 63,40 C61,25 47,23 40,31 Z"
				fill="#e85656"
				stroke="#4a3728"
				stroke-width="2.6"
			/>
			<path
				d="M54,34 C60,44 56,58 45,63"
				stroke="#c53b3b"
				stroke-width="3"
				fill="none"
				opacity="0.55"
			/>
			<path d="M24,40 Q24,33 30,30" stroke="#ffb0b0" stroke-width="3.2" fill="none" />
			<circle cx="27" cy="45" r="2" fill="#ffb0b0" opacity="0.8" />
		</g>
	</svg>
{:else if food === 'banana'}
	<svg
		class="food-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke-linejoin="round" stroke-linecap="round">
			<path
				d="M22,24 C12,46 22,66 44,66 C62,66 72,48 66,26 C64,42 56,52 44,54 C32,56 26,44 28,24 Z"
				fill="#f7d24c"
				stroke="#4a3728"
				stroke-width="2.6"
			/>
			<path
				d="M29,36 C31,48 39,57 52,57 C58,57 62,53 64,49"
				stroke="#d9a62e"
				stroke-width="2"
				fill="none"
			/>
			<path
				d="M24,38 C24,50 32,60 44,62"
				stroke="#fff3b0"
				stroke-width="2.6"
				fill="none"
				opacity="0.85"
			/>
			<path
				d="M19,20 Q24,15 31,20 L28,28 Q24,30 21,27 Z"
				fill="#7a4f24"
				stroke="#4a3728"
				stroke-width="2"
			/>
			<path
				d="M59,22 Q65,16 71,22 L68,30 Q65,32 62,29 Z"
				fill="#7a4f24"
				stroke="#4a3728"
				stroke-width="2"
			/>
		</g>
	</svg>
{:else if food === 'carrot'}
	<svg
		class="food-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke-linejoin="round" stroke-linecap="round">
			<path
				d="M40,29 Q38,15 41,9 Q45,17 43,29 Z"
				fill="#6fbf73"
				stroke="#4a3728"
				stroke-width="2.2"
			/>
			<path
				d="M38,29 Q28,20 23,20 Q26,28 36,31 Z"
				fill="#5fb064"
				stroke="#4a3728"
				stroke-width="2.2"
			/>
			<path
				d="M42,29 Q52,20 57,20 Q54,28 44,31 Z"
				fill="#7ccf7f"
				stroke="#4a3728"
				stroke-width="2.2"
			/>
			<path d="M40,25 Q40,17 41,12" stroke="#3f8f4f" stroke-width="1.5" fill="none" />
			<path
				d="M40,72 C36,60 24,48 22,36 C21,28 30,24 40,26 C50,24 59,28 58,36 C56,48 44,60 40,72 Z"
				fill="#f58a3c"
				stroke="#4a3728"
				stroke-width="2.6"
			/>
			<path d="M30,36 Q33,39 31,43" stroke="#c9661f" stroke-width="2" fill="none" />
			<path d="M50,37 Q47,40 49,44" stroke="#c9661f" stroke-width="2" fill="none" />
			<path d="M38,49 Q41,52 39,56" stroke="#c9661f" stroke-width="2" fill="none" />
			<path d="M28,34 Q26,40 29,46" stroke="#ffbf8a" stroke-width="2.6" fill="none" />
		</g>
	</svg>
{:else if food === 'water'}
	<svg
		class="food-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke-linejoin="round" stroke-linecap="round">
			<path
				d="M22,20 L27,64 Q28,70 34,70 L46,70 Q52,70 53,64 L58,20 Z"
				fill="#eef9ff"
				stroke="#4a3728"
				stroke-width="2.6"
			/>
			<path d="M24,32 L27.5,63 Q27.8,67 31,67 L49,67 Q52.2,67 52.5,63 L56,32 Z" fill="#63c1f0" />
			<ellipse cx="40" cy="32" rx="16" ry="3.2" fill="#a5defa" stroke="#3d8fc4" stroke-width="2" />
			<circle cx="33" cy="46" r="2.6" fill="#e3f5ff" stroke="#3d8fc4" stroke-width="1.2" />
			<circle cx="46" cy="52" r="2.1" fill="#e3f5ff" stroke="#3d8fc4" stroke-width="1.2" />
			<circle cx="37" cy="58" r="1.8" fill="#e3f5ff" stroke="#3d8fc4" stroke-width="1.2" />
			<circle cx="48" cy="40" r="1.6" fill="#e3f5ff" stroke="#3d8fc4" stroke-width="1.2" />
			<path
				d="M22,20 L27,64 Q28,70 34,70 L46,70 Q52,70 53,64 L58,20 Z"
				fill="none"
				stroke="#4a3728"
				stroke-width="2.6"
			/>
			<ellipse
				cx="40"
				cy="20"
				rx="18"
				ry="3.8"
				fill="#f4fbff"
				stroke="#4a3728"
				stroke-width="2.6"
			/>
			<path d="M29,26 Q31,44 33,58" stroke="#ffffff" stroke-width="3" fill="none" />
		</g>
	</svg>
{:else if food === 'milk'}
	<svg
		class="food-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke-linejoin="round" stroke-linecap="round">
			<path d="M24,32 L32,16 L48,16 L56,32 Z" fill="#fffdf8" stroke="#4a3728" stroke-width="2.4" />
			<rect
				x="24"
				y="32"
				width="32"
				height="38"
				rx="3"
				fill="#fffdf8"
				stroke="#4a3728"
				stroke-width="2.5"
			/>
			<rect
				x="31"
				y="10"
				width="18"
				height="7"
				rx="2"
				fill="#6fb6e8"
				stroke="#4a3728"
				stroke-width="2.4"
			/>
			<path d="M29,35 L29,42" stroke="#d3e6f2" stroke-width="2.4" fill="none" />
			<path d="M51,35 L51,43" stroke="#d3e6f2" stroke-width="2.4" fill="none" />
			<rect x="25.2" y="45" width="29.6" height="15" fill="#62b0e6" />
			<path d="M32,51 C35,48 40,48 42,51 C44,54 42,57 38,58 C34,58 30,55 32,51 Z" fill="#fffdf8" />
			<circle cx="47.5" cy="52.5" r="2.4" fill="#fffdf8" />
			<rect
				x="24"
				y="32"
				width="32"
				height="38"
				rx="3"
				fill="none"
				stroke="#4a3728"
				stroke-width="2.5"
			/>
		</g>
	</svg>
{:else if food === 'broccoli'}
	<svg
		class="food-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke-linejoin="round" stroke-linecap="round">
			<path
				d="M34,42 L32,64 Q32,70 38,70 L42,70 Q48,70 48,64 L46,42 Z"
				fill="#a5d46f"
				stroke="#4a3728"
				stroke-width="2.6"
			/>
			<path d="M37,46 Q37,54 36,62" stroke="#7fb54a" stroke-width="2" fill="none" />
			<path d="M43,48 Q43,54 44,60" stroke="#d3efa8" stroke-width="2" fill="none" />
			<circle cx="25" cy="37" r="12" fill="#4fae57" stroke="#4a3728" stroke-width="2.5" />
			<circle cx="55" cy="37" r="12" fill="#4fae57" stroke="#4a3728" stroke-width="2.5" />
			<circle cx="40" cy="34" r="14" fill="#55b65d" stroke="#4a3728" stroke-width="2.5" />
			<circle cx="29" cy="25" r="10.5" fill="#6fc96b" stroke="#4a3728" stroke-width="2.5" />
			<circle cx="51" cy="25" r="10.5" fill="#6fc96b" stroke="#4a3728" stroke-width="2.5" />
			<circle cx="40" cy="20" r="11" fill="#7dd672" stroke="#4a3728" stroke-width="2.5" />
			<circle cx="27" cy="22" r="2.2" fill="#b9efaa" opacity="0.85" />
			<circle cx="33" cy="28" r="1.8" fill="#b9efaa" opacity="0.85" />
			<circle cx="49" cy="21" r="2" fill="#b9efaa" opacity="0.85" />
			<circle cx="55" cy="28" r="1.8" fill="#b9efaa" opacity="0.85" />
			<circle cx="40" cy="16" r="2.2" fill="#c9f5ba" opacity="0.9" />
			<circle cx="40" cy="30" r="1.8" fill="#a8e89a" opacity="0.85" />
			<circle cx="20" cy="36" r="1.8" fill="#8fdd8a" opacity="0.9" />
			<circle cx="60" cy="37" r="1.8" fill="#8fdd8a" opacity="0.9" />
		</g>
	</svg>
{:else if food === 'grapes'}
	<svg
		class="food-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke-linejoin="round" stroke-linecap="round">
			<path d="M40,31 Q40,23 43,18" stroke="#4a3728" stroke-width="4.2" fill="none" />
			<path d="M40,31 Q40,23 43,18" stroke="#7a9a3a" stroke-width="2" fill="none" />
			<path
				d="M43,22 Q51,11 63,14 Q57,25 44,24 Z"
				fill="#6fbf73"
				stroke="#4a3728"
				stroke-width="2.2"
			/>
			<path d="M47,21 Q53,17 58,16" stroke="#3f8f4f" stroke-width="1.6" fill="none" />
			<circle cx="27" cy="36" r="7.4" fill="#8b5cc7" stroke="#4a3728" stroke-width="2.2" />
			<circle cx="40" cy="35" r="7.4" fill="#9b6ed6" stroke="#4a3728" stroke-width="2.2" />
			<circle cx="53" cy="36" r="7.4" fill="#8b5cc7" stroke="#4a3728" stroke-width="2.2" />
			<circle cx="33.5" cy="47" r="7.4" fill="#7d4eb8" stroke="#4a3728" stroke-width="2.2" />
			<circle cx="46.5" cy="47" r="7.4" fill="#9b6ed6" stroke="#4a3728" stroke-width="2.2" />
			<circle cx="40" cy="58" r="7.4" fill="#8b5cc7" stroke="#4a3728" stroke-width="2.2" />
			<circle cx="24.8" cy="33.8" r="1.7" fill="#e2d0f5" opacity="0.9" />
			<circle cx="37.8" cy="32.8" r="1.7" fill="#e2d0f5" opacity="0.9" />
			<circle cx="50.8" cy="33.8" r="1.7" fill="#e2d0f5" opacity="0.9" />
			<circle cx="31.3" cy="44.8" r="1.7" fill="#e2d0f5" opacity="0.9" />
			<circle cx="44.3" cy="44.8" r="1.7" fill="#e2d0f5" opacity="0.9" />
			<circle cx="37.8" cy="55.8" r="1.7" fill="#e2d0f5" opacity="0.9" />
		</g>
	</svg>
{:else if food === 'pear'}
	<svg
		class="food-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke-linejoin="round" stroke-linecap="round">
			<path
				d="M43,17 Q53,7 64,11 Q57,22 44,20 Z"
				fill="#6fbf73"
				stroke="#4a3728"
				stroke-width="2.2"
			/>
			<path d="M48,16 Q54,13 59,12" stroke="#3f8f4f" stroke-width="1.6" fill="none" />
			<path d="M40,24 Q39,15 43,10" stroke="#4a3728" stroke-width="4.2" fill="none" />
			<path d="M40,24 Q39,15 43,10" stroke="#8a5a34" stroke-width="2" fill="none" />
			<path
				d="M40,22 C34,22 31,28 31,34 C31,40 21,45 20,56 C19,65 28,71 40,71 C52,71 61,65 60,56 C59,45 49,40 49,34 C49,28 46,22 40,22 Z"
				fill="#cfe36a"
				stroke="#4a3728"
				stroke-width="2.6"
			/>
			<path
				d="M52,46 C57,52 56,62 47,67"
				stroke="#a6c64a"
				stroke-width="3.2"
				fill="none"
				opacity="0.8"
			/>
			<path d="M28,48 C25,54 27,61 31,64" stroke="#f1f8ac" stroke-width="3.2" fill="none" />
			<circle cx="27" cy="55" r="1.8" fill="#f1f8ac" />
			<circle cx="40" cy="26" r="1.2" fill="#8a6a2a" opacity="0.7" />
		</g>
	</svg>
{:else if food === 'candy'}
	<svg
		class="food-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke-linejoin="round" stroke-linecap="round">
			<path
				d="M28,35 L18,33 L7,25 L12,40 L7,55 L18,47 L28,45 Z"
				fill="#ffb3cd"
				stroke="#4a3728"
				stroke-width="2.4"
			/>
			<path d="M18,40 L10,32 M18,40 L10,48" stroke="#e07aa0" stroke-width="1.8" fill="none" />
			<path
				d="M52,35 L62,33 L73,25 L68,40 L73,55 L62,47 L52,45 Z"
				fill="#ffb3cd"
				stroke="#4a3728"
				stroke-width="2.4"
			/>
			<path d="M62,40 L70,32 M62,40 L70,48" stroke="#e07aa0" stroke-width="1.8" fill="none" />
			<ellipse cx="40" cy="40" rx="15" ry="13" fill="#f2648f" stroke="#4a3728" stroke-width="2.6" />
			<path d="M33,29 Q39,40 33,51" stroke="#ffe1ec" stroke-width="3.4" fill="none" />
			<path d="M42,28 Q49,40 42,52" stroke="#ffe1ec" stroke-width="3.4" fill="none" />
			<path d="M27.5,34 Q24,40 27.5,46" stroke="#ffc2d8" stroke-width="2.6" fill="none" />
			<path d="M48,31 Q51,35 51,39" stroke="#ffc2d8" stroke-width="2.4" fill="none" />
			<ellipse cx="40" cy="40" rx="15" ry="13" fill="none" stroke="#4a3728" stroke-width="2.6" />
			<path
				d="M32,32 Q35,29 39,29"
				stroke="#ffffff"
				stroke-width="2.2"
				fill="none"
				opacity="0.75"
			/>
		</g>
	</svg>
{:else if food === 'cookie'}
	<svg
		class="food-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke-linejoin="round" stroke-linecap="round">
			<circle cx="64" cy="60" r="2.4" fill="#e0a957" stroke="#4a3728" stroke-width="1.4" />
			<circle cx="69" cy="55" r="1.5" fill="#e0a957" stroke="#4a3728" stroke-width="1.2" />
			<circle cx="12" cy="60" r="2" fill="#e0a957" stroke="#4a3728" stroke-width="1.4" />
			<circle cx="15" cy="66" r="1.3" fill="#e0a957" stroke="#4a3728" stroke-width="1.2" />
			<circle cx="64" cy="20" r="1.5" fill="#e0a957" stroke="#4a3728" stroke-width="1.2" />
			<circle cx="38" cy="39" r="23" fill="#e3aa55" stroke="#4a3728" stroke-width="2.6" />
			<circle cx="38" cy="39" r="18.5" fill="#eebd6e" />
			<path
				d="M26,55 Q39,64 54,52"
				stroke="#c88e3e"
				stroke-width="2.8"
				fill="none"
				opacity="0.75"
			/>
			<path d="M22,33 Q25,25 33,21" stroke="#ffe3ac" stroke-width="2.6" fill="none" opacity="0.9" />
			<ellipse
				cx="30"
				cy="30"
				rx="3.8"
				ry="3.1"
				fill="#5b3418"
				stroke="#3a1f0e"
				stroke-width="1.2"
				transform="rotate(-20 30 30)"
			/>
			<ellipse
				cx="46"
				cy="28"
				rx="3.6"
				ry="3"
				fill="#5b3418"
				stroke="#3a1f0e"
				stroke-width="1.2"
				transform="rotate(15 46 28)"
			/>
			<ellipse
				cx="53"
				cy="41"
				rx="3.5"
				ry="2.9"
				fill="#5b3418"
				stroke="#3a1f0e"
				stroke-width="1.2"
				transform="rotate(-25 53 41)"
			/>
			<ellipse
				cx="38"
				cy="41"
				rx="4"
				ry="3.2"
				fill="#5b3418"
				stroke="#3a1f0e"
				stroke-width="1.2"
				transform="rotate(20 38 41)"
			/>
			<ellipse
				cx="27"
				cy="46"
				rx="3.4"
				ry="2.9"
				fill="#5b3418"
				stroke="#3a1f0e"
				stroke-width="1.2"
				transform="rotate(10 27 46)"
			/>
			<ellipse
				cx="43"
				cy="54"
				rx="3.6"
				ry="3"
				fill="#5b3418"
				stroke="#3a1f0e"
				stroke-width="1.2"
				transform="rotate(-15 43 54)"
			/>
			<circle cx="28.8" cy="28.8" r="1" fill="#9a6a42" />
			<circle cx="44.8" cy="27" r="1" fill="#9a6a42" />
			<circle cx="51.5" cy="39.6" r="0.9" fill="#9a6a42" />
			<circle cx="36.8" cy="39.8" r="1" fill="#9a6a42" />
			<circle cx="26" cy="44.8" r="0.9" fill="#9a6a42" />
			<circle cx="41.8" cy="52.6" r="1" fill="#9a6a42" />
		</g>
	</svg>
{:else if food === 'soda'}
	<svg
		class="food-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke-linejoin="round" stroke-linecap="round">
			<circle cx="61" cy="15" r="2.6" fill="#c9ecfb" stroke="#4a3728" stroke-width="1.4" />
			<circle cx="65" cy="22" r="1.6" fill="#c9ecfb" stroke="#4a3728" stroke-width="1.2" />
			<circle cx="57" cy="9" r="1.6" fill="#c9ecfb" stroke="#4a3728" stroke-width="1.2" />
			<circle cx="64" cy="31" r="2" fill="#c9ecfb" stroke="#4a3728" stroke-width="1.3" />
			<path
				d="M25,22 L25,64 Q25,70 32,70 L48,70 Q55,70 55,64 L55,22 Z"
				fill="#e64b4b"
				stroke="#4a3728"
				stroke-width="2.6"
			/>
			<path d="M25,44 Q32,39 40,44 T55,44 L55,51 Q48,56 40,51 T25,51 Z" fill="#fff6ef" />
			<path d="M51,28 L51,65" stroke="#b93232" stroke-width="3" fill="none" opacity="0.7" />
			<path
				d="M29.5,28 Q28.5,40 29.5,58"
				stroke="#ffffff"
				stroke-width="2.8"
				fill="none"
				opacity="0.6"
			/>
			<path
				d="M25,22 L25,64 Q25,70 32,70 L48,70 Q55,70 55,64 L55,22 Z"
				fill="none"
				stroke="#4a3728"
				stroke-width="2.6"
			/>
			<ellipse
				cx="40"
				cy="22"
				rx="15"
				ry="4.6"
				fill="#d3dae0"
				stroke="#4a3728"
				stroke-width="2.6"
			/>
			<ellipse cx="40" cy="22.3" rx="11.5" ry="2.8" fill="#b7c1ca" />
			<ellipse
				cx="42"
				cy="21.2"
				rx="4.6"
				ry="2"
				fill="#eef2f5"
				stroke="#4a3728"
				stroke-width="1.6"
			/>
			<circle cx="39.5" cy="21.2" r="1.1" fill="#6d7883" />
		</g>
	</svg>
{:else if food === 'chips'}
	<svg
		class="food-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke-linejoin="round" stroke-linecap="round">
			<rect
				x="24"
				y="17"
				width="32"
				height="42"
				rx="3"
				fill="#ef6a4f"
				stroke="#4a3728"
				stroke-width="2.5"
			/>
			<path
				d="M24,17 L24,9 L28,13 L32,9 L36,13 L40,9 L44,13 L48,9 L52,13 L56,9 L56,17 Z"
				fill="#ffd35c"
				stroke="#4a3728"
				stroke-width="2.4"
			/>
			<path
				d="M24,59 L56,59 L56,67 L52,63 L48,67 L44,63 L40,67 L36,63 L32,67 L28,63 L24,67 Z"
				fill="#ffd35c"
				stroke="#4a3728"
				stroke-width="2.4"
			/>
			<circle cx="40" cy="39" r="13" fill="#ffe08a" stroke="#4a3728" stroke-width="2.2" />
			<ellipse
				cx="40"
				cy="39"
				rx="7.8"
				ry="5.8"
				fill="#f2b544"
				stroke="#a8651e"
				stroke-width="1.8"
				transform="rotate(-12 40 39)"
			/>
			<path d="M34,40 Q40,37 46,39" stroke="#c98b2a" stroke-width="1.5" fill="none" />
			<path
				d="M28,23 Q27,29 27.5,35"
				stroke="#ffb09c"
				stroke-width="2.4"
				fill="none"
				opacity="0.85"
			/>
			<ellipse
				cx="27"
				cy="65"
				rx="14"
				ry="8.5"
				fill="#f7cf5e"
				stroke="#4a3728"
				stroke-width="2.4"
				transform="rotate(-18 27 65)"
			/>
			<path d="M18,67 Q26,61 36,63" stroke="#c9972e" stroke-width="1.8" fill="none" />
			<path d="M18,60 Q22,56 28,55" stroke="#fff0b8" stroke-width="2" fill="none" opacity="0.85" />
			<ellipse
				cx="46"
				cy="67.5"
				rx="12.5"
				ry="7.2"
				fill="#f2bd45"
				stroke="#4a3728"
				stroke-width="2.4"
				transform="rotate(12 46 67.5)"
			/>
			<path d="M39,69 Q46,65 54,67" stroke="#c9972e" stroke-width="1.8" fill="none" />
			<path
				d="M40,62 Q44,60 48,60"
				stroke="#ffe9a8"
				stroke-width="1.8"
				fill="none"
				opacity="0.85"
			/>
		</g>
	</svg>
{:else if food === 'donut'}
	<svg
		class="food-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke-linejoin="round" stroke-linecap="round">
			<path
				fill-rule="evenodd"
				d="M40,16 A26,26 0 1,0 40,68 A26,26 0 1,0 40,16 Z M40,32.5 A9.5,9.5 0 1,1 40,51.5 A9.5,9.5 0 1,1 40,32.5 Z"
				fill="#e4ab5c"
				stroke="#4a3728"
				stroke-width="2.6"
			/>
			<circle cx="40" cy="42" r="16" fill="none" stroke="#f77fae" stroke-width="10.5" />
			<circle cx="56" cy="51.3" r="3" fill="#f77fae" />
			<circle cx="49.3" cy="58" r="3.2" fill="#f77fae" />
			<circle cx="40" cy="60.5" r="3.4" fill="#f77fae" />
			<circle cx="30.7" cy="58" r="3.2" fill="#f77fae" />
			<circle cx="24" cy="51.3" r="3" fill="#f77fae" />
			<path d="M24.6,37.9 A16,16 0 0,1 33.2,27.5" stroke="#ffb6d3" stroke-width="3" fill="none" />
			<g stroke-width="2.5">
				<line
					x1="-2.4"
					y1="0"
					x2="2.4"
					y2="0"
					stroke="#ffd35c"
					transform="translate(26.4 35.7) rotate(-65)"
				/>
				<line
					x1="-2.4"
					y1="0"
					x2="2.4"
					y2="0"
					stroke="#7fd0f2"
					transform="translate(31.4 29.7) rotate(-35)"
				/>
				<line
					x1="-2.4"
					y1="0"
					x2="2.4"
					y2="0"
					stroke="#ffffff"
					transform="translate(38.7 27.1) rotate(-5)"
				/>
				<line
					x1="-2.4"
					y1="0"
					x2="2.4"
					y2="0"
					stroke="#8fe08f"
					transform="translate(46.3 28.4) rotate(25)"
				/>
				<line
					x1="-2.4"
					y1="0"
					x2="2.4"
					y2="0"
					stroke="#b89bea"
					transform="translate(52.3 33.4) rotate(55)"
				/>
				<line
					x1="-2.4"
					y1="0"
					x2="2.4"
					y2="0"
					stroke="#ffd35c"
					transform="translate(54.9 40.7) rotate(85)"
				/>
				<line
					x1="-2.4"
					y1="0"
					x2="2.4"
					y2="0"
					stroke="#7fd0f2"
					transform="translate(53.6 48.3) rotate(115)"
				/>
				<line
					x1="-2.4"
					y1="0"
					x2="2.4"
					y2="0"
					stroke="#ffffff"
					transform="translate(48.6 54.3) rotate(145)"
				/>
				<line
					x1="-2.4"
					y1="0"
					x2="2.4"
					y2="0"
					stroke="#8fe08f"
					transform="translate(41.3 56.9) rotate(175)"
				/>
				<line
					x1="-2.4"
					y1="0"
					x2="2.4"
					y2="0"
					stroke="#b89bea"
					transform="translate(33.7 55.6) rotate(205)"
				/>
				<line
					x1="-2.4"
					y1="0"
					x2="2.4"
					y2="0"
					stroke="#ffd35c"
					transform="translate(27.7 50.6) rotate(235)"
				/>
			</g>
		</g>
	</svg>
{:else if food === 'ice-cream'}
	<svg
		class="food-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke-linejoin="round" stroke-linecap="round">
			<path d="M26,42 L40,72 L54,42 Z" fill="#e8b46a" stroke="#4a3728" stroke-width="2.6" />
			<g stroke="#b97c3a" stroke-width="1.8" fill="none">
				<path d="M28,45 L45,60" />
				<path d="M52,45 L35,60" />
				<path d="M32,51 L43.5,62" />
				<path d="M48,51 L36.5,62" />
			</g>
			<path d="M26,42 L40,72 L54,42 Z" fill="none" stroke="#4a3728" stroke-width="2.6" />
			<circle cx="40" cy="35" r="15" fill="#9fe0a8" stroke="#4a3728" stroke-width="2.6" />
			<path
				d="M52,28 C56,34 55,43 48,48"
				stroke="#7cc98a"
				stroke-width="3"
				fill="none"
				opacity="0.85"
			/>
			<path d="M29,33 Q30,27 35,24" stroke="#e3f9e6" stroke-width="3" fill="none" />
			<line x1="28" y1="38" x2="30.5" y2="40" stroke="#ffd35c" stroke-width="2.2" />
			<line x1="50" y1="39" x2="49" y2="36" stroke="#6fc8ef" stroke-width="2.2" />
			<circle cx="40" cy="21.5" r="11.5" fill="#f58fb0" stroke="#4a3728" stroke-width="2.6" />
			<path
				d="M47,15 C50,19 50,26 46,30"
				stroke="#d96a92"
				stroke-width="2.8"
				fill="none"
				opacity="0.85"
			/>
			<path d="M32,20 Q33,16 37,14" stroke="#ffe1ec" stroke-width="2.8" fill="none" />
			<line x1="34" y1="24" x2="36" y2="22" stroke="#ffd35c" stroke-width="2.2" />
			<line x1="44" y1="25" x2="46" y2="27" stroke="#ffffff" stroke-width="2.2" />
			<circle cx="40" cy="8.5" r="4" fill="#e5484d" stroke="#4a3728" stroke-width="2" />
			<circle cx="38.8" cy="7.3" r="1.1" fill="#ffb3b3" />
			<path d="M41,5 Q44,2 47,3" stroke="#4a3728" stroke-width="2" fill="none" />
		</g>
	</svg>
{:else if food === 'cake'}
	<svg
		class="food-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke-linejoin="round" stroke-linecap="round">
			<ellipse cx="40" cy="69" rx="32" ry="5" fill="#e7f0f6" stroke="#4a3728" stroke-width="2.4" />
			<path d="M22,72 Q40,75 58,72" stroke="#c5d9e6" stroke-width="1.8" fill="none" />
			<rect
				x="17"
				y="38"
				width="46"
				height="29"
				rx="4"
				fill="#f6d18b"
				stroke="#4a3728"
				stroke-width="2.6"
			/>
			<rect x="18" y="51" width="44" height="5.5" fill="#fff3dd" />
			<path d="M23,60 Q28,62 34,61" stroke="#d2a352" stroke-width="2" fill="none" opacity="0.8" />
			<circle cx="52" cy="61" r="1.3" fill="#d2a352" />
			<circle cx="34.5" cy="63" r="1.2" fill="#d2a352" />
			<rect
				x="17"
				y="38"
				width="46"
				height="29"
				rx="4"
				fill="none"
				stroke="#4a3728"
				stroke-width="2.6"
			/>
			<path
				d="M16,42 Q16,31 28,31 L52,31 Q64,31 64,42 L64,43 Q64,48 59,48 Q54,48 54,43 L54,41 Q54,39 52,39 L48,39 Q44,39 44,43 L44,47 Q44,52 39,52 Q34,52 34,47 L34,43 Q34,40 31,40 L29,40 Q26,40 26,44 Q26,49 21,49 Q16,49 16,44 Z"
				fill="#f78fb0"
				stroke="#4a3728"
				stroke-width="2.5"
			/>
			<path d="M21,37 Q22,34 26,33" stroke="#ffd0e0" stroke-width="2.2" fill="none" opacity="0.9" />
			<circle cx="23" cy="35" r="1.8" fill="#ffd35c" />
			<circle cx="56" cy="35" r="1.8" fill="#7fd0f2" />
			<circle cx="40" cy="34" r="1.7" fill="#ffffff" />
			<circle cx="48" cy="35" r="1.5" fill="#8fe08f" />
			<circle cx="40" cy="24.5" r="5.5" fill="#e5484d" stroke="#4a3728" stroke-width="2.2" />
			<circle cx="38.2" cy="22.8" r="1.5" fill="#ffb3b3" />
			<path d="M40,19.5 Q42,12 48,12" stroke="#4a3728" stroke-width="2.4" fill="none" />
			<path
				d="M43,15.5 Q48,10.5 54,13.5 Q49,19 43,16 Z"
				fill="#6fbf73"
				stroke="#4a3728"
				stroke-width="1.8"
			/>
		</g>
	</svg>
{:else}
	<svg
		class="food-art idle-bob"
		style="--mn-d:{(i % 6) * 140}ms"
		viewBox="0 0 80 80"
		role="img"
		aria-hidden="true"
	>
		<g stroke-linejoin="round" stroke-linecap="round">
			<rect
				x="37.8"
				y="45"
				width="4.4"
				height="29"
				rx="2.2"
				fill="#fff6e6"
				stroke="#4a3728"
				stroke-width="2.2"
			/>
			<circle cx="40" cy="29" r="20" fill="#f2648f" stroke="#4a3728" stroke-width="2.6" />
			<path
				d="M40,29 C36,27 36,22 41,21 C48,20 52,26 49,33 C45,42 34,42 29,34 C24,25 30,14 42,13 C50,13 57,21 55,32"
				fill="none"
				stroke="#fff1f6"
				stroke-width="3.6"
			/>
			<path
				d="M24,24 Q27,16 35,12.5"
				stroke="#ffffff"
				stroke-width="2.2"
				fill="none"
				opacity="0.75"
			/>
			<path
				d="M37,51 C30,44 20,45 19,51.5 C19,58 29,59 37,55 Z"
				fill="#58c4d6"
				stroke="#4a3728"
				stroke-width="2.2"
			/>
			<path
				d="M43,51 C50,44 60,45 61,51.5 C61,58 51,59 43,55 Z"
				fill="#58c4d6"
				stroke="#4a3728"
				stroke-width="2.2"
			/>
			<path d="M37,56 L30,65 L36,63 L40,57 Z" fill="#7ad4e3" stroke="#4a3728" stroke-width="2" />
			<path d="M43,56 L50,65 L44,63 L40,57 Z" fill="#7ad4e3" stroke="#4a3728" stroke-width="2" />
			<circle cx="40" cy="53.5" r="4" fill="#7ad4e3" stroke="#4a3728" stroke-width="2.2" />
		</g>
	</svg>
{/if}
