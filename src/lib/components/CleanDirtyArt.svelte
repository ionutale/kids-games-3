<script lang="ts">
	let { scene }: { scene: string } = $props();
</script>

<svg class="batch-scene-art clean-dirty-art" viewBox="0 0 120 120" role="img" aria-hidden="true">
	{#if scene === 'clean-plate'}
		<rect width="120" height="120" rx="18" fill="#e6f5f1" />
		<ellipse cx="60" cy="101" rx="46" ry="7" fill="#c4ded8" />

		<!-- fork -->
		<g transform="rotate(-8 18 70)">
			<path
				d="M14.5,42 V55 M18,42 V55 M21.5,42 V55"
				fill="none"
				stroke="#6c7c88"
				stroke-width="2.2"
				stroke-linecap="round"
			/>
			<path
				d="M12.5,53 Q12.5,61 18,62 Q23.5,61 23.5,53 Z"
				fill="#d4dee5"
				stroke="#6c7c88"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<rect
				x="16"
				y="62"
				width="4"
				height="36"
				rx="2"
				fill="#d4dee5"
				stroke="#6c7c88"
				stroke-width="2"
			/>
			<path d="M17,68 V90" stroke="#f4f8fb" stroke-width="1.2" stroke-linecap="round" />
		</g>

		<!-- knife -->
		<g transform="rotate(8 102 70)">
			<path
				d="M100,42 Q108,52 106,66 L99,66 Q98,54 100,42 Z"
				fill="#e3ecf2"
				stroke="#6c7c88"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<path
				d="M102,48 Q104,54 103,62"
				fill="none"
				stroke="#ffffff"
				stroke-width="1.6"
				stroke-linecap="round"
			/>
			<rect
				x="99.5"
				y="66"
				width="5"
				height="32"
				rx="2.5"
				fill="#d4dee5"
				stroke="#6c7c88"
				stroke-width="2"
			/>
			<path d="M101,72 V92" stroke="#f4f8fb" stroke-width="1.2" stroke-linecap="round" />
		</g>

		<!-- spotless plate -->
		<circle cx="60" cy="62" r="34" fill="#ffffff" stroke="#6c7c88" stroke-width="3" />
		<circle cx="60" cy="62" r="25" fill="#f3f8fb" stroke="#b9cad5" stroke-width="2.5" />
		<path
			d="M42,73 A24,24 0 0 0 78,73"
			fill="none"
			stroke="#d3e1ea"
			stroke-width="3"
			stroke-linecap="round"
		/>
		<path
			d="M35,51 A29,29 0 0 1 50,36"
			fill="none"
			stroke="#c7e2f3"
			stroke-width="3"
			stroke-linecap="round"
		/>
		<ellipse cx="78" cy="52" rx="5" ry="2.4" transform="rotate(-35 78 52)" fill="#e8f3fa" />

		<!-- sparkles -->
		<path
			transform="translate(91 24) scale(0.95)"
			d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			fill="#ffd95a"
			stroke="#e0a820"
			stroke-width="1.8"
			stroke-linejoin="round"
		/>
		<path
			transform="translate(30 21) scale(0.6)"
			d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			fill="#ffd95a"
			stroke="#e0a820"
			stroke-width="1.8"
			stroke-linejoin="round"
		/>
		<path
			transform="translate(107 82) scale(0.45)"
			d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			fill="#ffffff"
			stroke="#9fc6dd"
			stroke-width="1.8"
			stroke-linejoin="round"
		/>
		<circle cx="104" cy="14" r="2" fill="#ffd95a" />
		<circle cx="19" cy="34" r="1.8" fill="#ffd95a" />
		<circle cx="48" cy="15" r="1.6" fill="#ffd95a" />
	{:else if scene === 'messy-plate'}
		<rect width="120" height="120" rx="18" fill="#f6e1c8" />
		<ellipse cx="60" cy="101" rx="48" ry="8" fill="#e2c4a2" />

		<!-- dirty fork -->
		<g transform="rotate(-22 17 68)">
			<path
				d="M13.5,42 V55 M17,42 V55 M20.5,42 V55"
				fill="none"
				stroke="#6c7c88"
				stroke-width="2.2"
				stroke-linecap="round"
			/>
			<path
				d="M11.5,53 Q11.5,61 17,62 Q22.5,61 22.5,53 Z"
				fill="#cfd6da"
				stroke="#6c7c88"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<rect
				x="15"
				y="62"
				width="4"
				height="36"
				rx="2"
				fill="#cfd6da"
				stroke="#6c7c88"
				stroke-width="2"
			/>
			<ellipse cx="17" cy="59" rx="4" ry="2.4" fill="#d9643a" />
		</g>

		<!-- dirty knife -->
		<g transform="rotate(20 103 68)">
			<path
				d="M101,42 Q109,52 107,66 L100,66 Q99,54 101,42 Z"
				fill="#dbe2e6"
				stroke="#6c7c88"
				stroke-width="2"
				stroke-linejoin="round"
			/>
			<path
				d="M102,52 Q106,58 104,63"
				fill="none"
				stroke="#d9643a"
				stroke-width="3"
				stroke-linecap="round"
			/>
			<rect
				x="100.5"
				y="66"
				width="5"
				height="32"
				rx="2.5"
				fill="#cfd6da"
				stroke="#6c7c88"
				stroke-width="2"
			/>
			<ellipse cx="103" cy="78" rx="2.4" ry="4" fill="#c24e2c" />
		</g>

		<!-- messy plate -->
		<circle cx="60" cy="62" r="34" fill="#f4f0e7" stroke="#6c7c88" stroke-width="3" />
		<circle cx="60" cy="62" r="25" fill="#ede6d6" stroke="#c9beaa" stroke-width="2.5" />

		<!-- sauce smears on the plate -->
		<path
			d="M43,50 Q49,42 57,47 Q65,42 70,49 Q71,58 62,58 Q56,55 50,59 Q42,58 43,50 Z"
			fill="#d9643a"
			opacity="0.92"
		/>
		<path d="M64,76 Q72,70 80,75 Q82,83 74,85 Q66,86 64,76 Z" fill="#c24e2c" opacity="0.9" />
		<path
			d="M44,68 Q50,64 56,68"
			fill="none"
			stroke="#e08a4a"
			stroke-width="3"
			stroke-linecap="round"
			opacity="0.9"
		/>

		<!-- chicken leg -->
		<g transform="rotate(28 78 47)">
			<path d="M78,46 H92" stroke="#b99a78" stroke-width="6.5" stroke-linecap="round" />
			<path d="M78,46 H92" stroke="#fff7e6" stroke-width="4" stroke-linecap="round" />
			<circle cx="93" cy="42.5" r="3.6" fill="#fff7e6" stroke="#b99a78" stroke-width="1.8" />
			<circle cx="93" cy="49.5" r="3.6" fill="#fff7e6" stroke="#b99a78" stroke-width="1.8" />
			<ellipse
				cx="71"
				cy="46"
				rx="10.5"
				ry="8.5"
				fill="#c9803e"
				stroke="#7a4a22"
				stroke-width="2.5"
			/>
			<path
				d="M65,42 Q69,38.5 75,40"
				fill="none"
				stroke="#e8b06a"
				stroke-width="2"
				stroke-linecap="round"
			/>
		</g>

		<!-- apple core -->
		<path
			d="M37,72 Q42,70 47,72 Q45,78 47,84 Q42,86 37,84 Q39,78 37,72 Z"
			fill="#f3e4ac"
			stroke="#b89a4a"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<path
			d="M37,72 Q42,69 47,72 M37,84 Q42,87 47,84"
			fill="none"
			stroke="#d94f3a"
			stroke-width="3"
			stroke-linecap="round"
		/>
		<path d="M42,71 V67" stroke="#7a5230" stroke-width="2.2" stroke-linecap="round" />
		<circle cx="42" cy="76" r="1" fill="#6a4a22" />
		<circle cx="43" cy="80" r="1" fill="#6a4a22" />

		<!-- lettuce scrap -->
		<path
			d="M58,86 Q62,78 70,80 Q76,78 78,84 Q74,92 66,90 Q60,92 58,86 Z"
			fill="#7cbf5a"
			stroke="#3f7a2f"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<path
			d="M62,86 Q68,86 74,84"
			fill="none"
			stroke="#3f7a2f"
			stroke-width="1.8"
			stroke-linecap="round"
		/>

		<!-- crumbs in the plate -->
		<circle cx="51" cy="63" r="1.6" fill="#b98a4a" />
		<circle cx="68" cy="62" r="1.5" fill="#b98a4a" />
		<circle cx="57" cy="84" r="1.4" fill="#b98a4a" />
		<circle cx="38" cy="62" r="1.3" fill="#b98a4a" />

		<!-- crumbs and spills on the table -->
		<circle cx="22" cy="96" r="2.4" fill="#b98a4a" />
		<circle cx="30" cy="104" r="1.8" fill="#b98a4a" />
		<circle cx="15" cy="92" r="1.6" fill="#b98a4a" />
		<circle cx="100" cy="106" r="2.4" fill="#b98a4a" />
		<circle cx="108" cy="94" r="2" fill="#b98a4a" />
		<circle cx="104" cy="102" r="1.5" fill="#b98a4a" />
		<path d="M104,84 Q110,86 108,92 Q103,90 104,84 Z" fill="#d9643a" opacity="0.85" />
		<ellipse cx="24" cy="86" rx="4" ry="2.6" fill="#c24e2c" opacity="0.8" />

		<!-- flies -->
		<g>
			<ellipse
				cx="25"
				cy="15"
				rx="3.8"
				ry="2.1"
				transform="rotate(-28 25 15)"
				fill="#ffffff"
				stroke="#8a8a8a"
				stroke-width="1.2"
			/>
			<ellipse
				cx="33"
				cy="15"
				rx="3.8"
				ry="2.1"
				transform="rotate(28 33 15)"
				fill="#ffffff"
				stroke="#8a8a8a"
				stroke-width="1.2"
			/>
			<circle cx="29" cy="20" r="2.5" fill="#3a2a2a" />
			<path
				d="M22,24 Q18,28 20,32"
				fill="none"
				stroke="#b98a6a"
				stroke-width="1.4"
				stroke-dasharray="2 3"
				stroke-linecap="round"
			/>
		</g>
		<g>
			<ellipse
				cx="87"
				cy="15"
				rx="3.8"
				ry="2.1"
				transform="rotate(-28 87 15)"
				fill="#ffffff"
				stroke="#8a8a8a"
				stroke-width="1.2"
			/>
			<ellipse
				cx="95"
				cy="15"
				rx="3.8"
				ry="2.1"
				transform="rotate(28 95 15)"
				fill="#ffffff"
				stroke="#8a8a8a"
				stroke-width="1.2"
			/>
			<circle cx="91" cy="20" r="2.5" fill="#3a2a2a" />
			<path
				d="M98,24 Q102,28 100,32"
				fill="none"
				stroke="#b98a6a"
				stroke-width="1.4"
				stroke-dasharray="2 3"
				stroke-linecap="round"
			/>
		</g>
	{:else if scene === 'clean-shirt'}
		<rect width="120" height="120" rx="18" fill="#dff1ff" />
		<ellipse cx="60" cy="109" rx="34" ry="4.5" fill="#b9d8ef" />

		<!-- hanger -->
		<path
			d="M60,29 V19 C60,12 69,12 69,19"
			fill="none"
			stroke="#8a6a4a"
			stroke-width="3"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<path
			d="M60,29 L36,43 L84,43 Z"
			fill="#cf9a66"
			stroke="#7a5230"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>

		<!-- crisp t-shirt -->
		<path
			d="M44,38 L52,33 Q60,40 68,33 L76,38 L94,48 L88,60 L80,54 V102 Q80,106 76,106 H44 Q40,106 40,102 V54 L32,60 L26,48 Z"
			fill="#f26b5e"
		/>
		<path d="M72,54 V104 H76 Q78,104 78,102 V52 Z" fill="#d8574d" opacity="0.6" />
		<rect x="42" y="72" width="36" height="9" fill="#fff2e0" />
		<path
			d="M45,47 Q45,45 47,43"
			fill="none"
			stroke="#ffb3a6"
			stroke-width="2.5"
			stroke-linecap="round"
		/>
		<path
			d="M44,38 L52,33 Q60,40 68,33 L76,38 L94,48 L88,60 L80,54 V102 Q80,106 76,106 H44 Q40,106 40,102 V54 L32,60 L26,48 Z"
			fill="none"
			stroke="#5a2a2a"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M52,34 Q60,43 68,34"
			fill="none"
			stroke="#ffd9cc"
			stroke-width="2.2"
			stroke-linecap="round"
		/>

		<!-- sparkles -->
		<path
			transform="translate(20 32) scale(0.75)"
			d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			fill="#ffd95a"
			stroke="#e0a820"
			stroke-width="1.8"
			stroke-linejoin="round"
		/>
		<path
			transform="translate(101 27) scale(0.9)"
			d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			fill="#ffd95a"
			stroke="#e0a820"
			stroke-width="1.8"
			stroke-linejoin="round"
		/>
		<path
			transform="translate(106 80) scale(0.55)"
			d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			fill="#ffffff"
			stroke="#7fb4d8"
			stroke-width="1.8"
			stroke-linejoin="round"
		/>
		<path
			transform="translate(14 80) scale(0.55)"
			d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			fill="#ffd95a"
			stroke="#e0a820"
			stroke-width="1.8"
			stroke-linejoin="round"
		/>
		<circle cx="84" cy="16" r="2.2" fill="#ffd95a" />
		<circle cx="36" cy="16" r="1.8" fill="#ffffff" />
		<circle cx="14" cy="58" r="1.8" fill="#ffd95a" />
	{:else if scene === 'stain'}
		<rect width="120" height="120" rx="18" fill="#e3edf2" />
		<ellipse cx="60" cy="109" rx="34" ry="4.5" fill="#bdd2df" />

		<!-- hanger -->
		<path
			d="M60,29 V19 C60,12 69,12 69,19"
			fill="none"
			stroke="#8a6a4a"
			stroke-width="3"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
		<path
			d="M60,29 L36,43 L84,43 Z"
			fill="#cf9a66"
			stroke="#7a5230"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>

		<!-- stained t-shirt -->
		<path
			d="M44,38 L52,33 Q60,40 68,33 L76,38 L94,48 L88,60 L80,54 V102 Q80,106 76,106 H44 Q40,106 40,102 V54 L32,60 L26,48 Z"
			fill="#f26b5e"
		/>
		<path d="M72,54 V104 H76 Q78,104 78,102 V52 Z" fill="#d8574d" opacity="0.6" />
		<rect x="42" y="72" width="36" height="9" fill="#fff2e0" />
		<path
			d="M45,47 Q45,45 47,43"
			fill="none"
			stroke="#ffb3a6"
			stroke-width="2.5"
			stroke-linecap="round"
		/>
		<path
			d="M44,38 L52,33 Q60,40 68,33 L76,38 L94,48 L88,60 L80,54 V102 Q80,106 76,106 H44 Q40,106 40,102 V54 L32,60 L26,48 Z"
			fill="none"
			stroke="#5a2a2a"
			stroke-width="3"
			stroke-linejoin="round"
		/>
		<path
			d="M52,34 Q60,43 68,34"
			fill="none"
			stroke="#ffd9cc"
			stroke-width="2.2"
			stroke-linecap="round"
		/>

		<!-- big food stain -->
		<path
			d="M45,58 Q51,49 60,53 Q69,47 75,56 Q81,64 76,74 Q72,84 63,82 Q55,86 49,80 Q39,75 45,58 Z"
			fill="#8a4a22"
			stroke="#5a2e12"
			stroke-width="2.5"
			stroke-linejoin="round"
		/>
		<path d="M52,62 Q58,56 65,60 Q72,66 67,73 Q62,80 55,76 Q47,72 52,62 Z" fill="#6d3817" />
		<ellipse cx="71" cy="64" rx="5.5" ry="4" fill="#b5482a" />
		<ellipse cx="50" cy="74" rx="4.5" ry="3.5" fill="#c05a2e" />
		<ellipse
			cx="55"
			cy="59"
			rx="3"
			ry="1.8"
			transform="rotate(-30 55 59)"
			fill="#b8764a"
			opacity="0.8"
		/>
		<!-- drips -->
		<path
			d="M56,82 Q55,93 59,96 Q64,93 62,81 Z"
			fill="#8a4a22"
			stroke="#5a2e12"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<path
			d="M45,79 Q44,88 47,90 Q50,88 49,79 Z"
			fill="#8a4a22"
			stroke="#5a2e12"
			stroke-width="2.2"
			stroke-linejoin="round"
		/>
		<!-- splatter droplets -->
		<circle cx="36" cy="50" r="2.6" fill="#8a4a22" />
		<circle cx="88" cy="52" r="3" fill="#8a4a22" />
		<circle cx="90" cy="72" r="2.2" fill="#8a4a22" />
		<circle cx="34" cy="78" r="2.2" fill="#8a4a22" />
		<circle cx="60" cy="45" r="2.4" fill="#8a4a22" />
		<circle cx="72" cy="93" r="2.2" fill="#8a4a22" />
		<circle cx="33" cy="40" r="1.8" fill="#8a4a22" />
		<ellipse
			cx="33"
			cy="53"
			rx="4.5"
			ry="3.2"
			transform="rotate(-20 33 53)"
			fill="#8a4a22"
			stroke="#5a2e12"
			stroke-width="1.8"
		/>
	{:else if scene === 'soap'}
		<rect width="120" height="120" rx="18" fill="#d9f2f4" />
		<path d="M0,111 Q20,105 40,111 T80,111 T120,111 V120 H0 Z" fill="#bfe7eb" />

		<!-- foam lather base -->
		<g fill="#ffffff" stroke="#8fc4cf" stroke-width="2.5">
			<circle cx="16" cy="84" r="5.5" />
			<circle cx="26" cy="90" r="9" />
			<circle cx="38" cy="95" r="10" />
			<circle cx="54" cy="97" r="11" />
			<circle cx="72" cy="97" r="10" />
			<circle cx="88" cy="93" r="9" />
			<circle cx="99" cy="87" r="7" />
			<circle cx="105" cy="79" r="5.5" />
		</g>

		<!-- soap bar -->
		<g transform="rotate(-6 60 72)">
			<rect x="22" y="54" width="76" height="36" rx="14" fill="#f7a1b6" />
			<path d="M22,74 H98 V78 A12,12 0 0 1 86,90 H34 A12,12 0 0 1 22,78 Z" fill="#e57f9b" />
			<ellipse cx="60" cy="70" rx="17" ry="9" fill="#fbc0cf" stroke="#d77a98" stroke-width="2" />
			<path
				d="M32,60 Q38,57 46,57"
				fill="none"
				stroke="#ffffff"
				stroke-width="3"
				stroke-linecap="round"
				opacity="0.75"
			/>
			<ellipse cx="35" cy="69" rx="3.5" ry="2" fill="#ffffff" opacity="0.7" />
			<rect
				x="22"
				y="54"
				width="76"
				height="36"
				rx="14"
				fill="none"
				stroke="#6b3550"
				stroke-width="3"
			/>
		</g>

		<!-- rich foam on top of the soap -->
		<g fill="#ffffff" stroke="#7fb6c4" stroke-width="2.5">
			<circle cx="26" cy="58" r="5.5" />
			<circle cx="34" cy="53" r="7.5" />
			<circle cx="45" cy="47" r="10" />
			<circle cx="58" cy="41" r="12" />
			<circle cx="72" cy="46" r="10" />
			<circle cx="85" cy="51" r="8" />
			<circle cx="94" cy="56" r="6" />
			<circle cx="38" cy="62" r="6" />
			<circle cx="86" cy="63" r="5" />
		</g>
		<g fill="none" stroke="#c5e3ea" stroke-width="2">
			<circle cx="56" cy="37" r="3.4" />
			<circle cx="66" cy="42" r="3" />
			<circle cx="77" cy="48" r="2.6" />
			<circle cx="40" cy="49" r="2.6" />
			<circle cx="88" cy="54" r="2.2" />
			<circle cx="47" cy="43" r="2.2" />
		</g>

		<!-- floating bubbles -->
		<g fill="#eafbff" fill-opacity="0.82" stroke="#5fa8bd" stroke-width="2.3">
			<circle cx="22" cy="30" r="8" />
			<circle cx="86" cy="22" r="9" />
			<circle cx="38" cy="15" r="4.5" />
			<circle cx="103" cy="40" r="5" />
			<circle cx="100" cy="62" r="3.2" />
			<circle cx="68" cy="14" r="3" />
		</g>
		<g fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round">
			<path d="M18,31 A4.8,4.8 0 0 1 25,25" />
			<path d="M80.5,23 A5.4,5.4 0 0 1 89,18" />
			<path d="M35.5,16.5 A2.7,2.7 0 0 1 39.5,13" />
			<path d="M100.3,40.5 A3,3 0 0 1 104.7,37" />
			<path d="M98.3,62.3 A1.9,1.9 0 0 1 101,59.9" />
		</g>
		<circle cx="12" cy="48" r="2.4" fill="#eafbff" stroke="#5fa8bd" stroke-width="1.8" />
		<circle cx="94" cy="8" r="2" fill="#eafbff" stroke="#5fa8bd" stroke-width="1.6" />

		<!-- sparkles -->
		<path
			transform="translate(71 33) scale(0.42)"
			d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			fill="#ffffff"
			stroke="#7fb6c4"
			stroke-width="1.8"
			stroke-linejoin="round"
		/>
		<path
			transform="translate(110 24) scale(0.5)"
			d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			fill="#ffd95a"
			stroke="#e0a820"
			stroke-width="1.8"
			stroke-linejoin="round"
		/>
		<path
			transform="translate(10 66) scale(0.45)"
			d="M0,-10 Q1.8,-2.4 10,0 Q1.8,2.4 0,10 Q-1.8,2.4 -10,0 Q-1.8,-2.4 0,-10 Z"
			fill="#ffd95a"
			stroke="#e0a820"
			stroke-width="1.8"
			stroke-linejoin="round"
		/>
	{:else}
		<!-- muddy-shoes -->
		<rect width="120" height="120" rx="18" fill="#d6ecc2" />

		<!-- grass tufts -->
		<path
			d="M6,100 Q7,92 10,88 M10,101 Q12,93 15,90 M114,100 Q113,92 110,88 M110,101 Q108,93 105,90"
			fill="none"
			stroke="#5da85f"
			stroke-width="3"
			stroke-linecap="round"
		/>

		<!-- muddy puddle -->
		<ellipse cx="60" cy="101" rx="46" ry="10" fill="#9a683a" stroke="#6e4824" stroke-width="2.5" />
		<ellipse cx="52" cy="99" rx="18" ry="4" fill="#b37c4a" opacity="0.75" />
		<ellipse cx="82" cy="102" rx="8" ry="2.2" fill="#b37c4a" opacity="0.6" />

		<!-- left boot -->
		<g transform="translate(-10 0)">
			<path
				d="M42,36 Q42,34 44,34 H64 Q66,34 66,36 V100 Q66,107 59,107 H31 Q20,107 20,98 Q20,89 33,88 H42 Z"
				fill="#ffd44d"
			/>
			<rect x="42" y="40" width="24" height="7" fill="#f0ad22" stroke="#6b4420" stroke-width="2" />
			<ellipse
				cx="54"
				cy="36"
				rx="11"
				ry="4.5"
				fill="#7a4a1a"
				stroke="#6b4420"
				stroke-width="2.5"
			/>
			<path
				d="M47,54 V72"
				stroke="#ffffff"
				stroke-width="2.5"
				stroke-linecap="round"
				opacity="0.4"
			/>
			<path
				d="M42,36 Q42,34 44,34 H64 Q66,34 66,36 V100 Q66,107 59,107 H31 Q20,107 20,98 Q20,89 33,88 H42 Z"
				fill="none"
				stroke="#6b4420"
				stroke-width="3"
				stroke-linejoin="round"
			/>
			<!-- mud splatters -->
			<path
				d="M24,93 Q30,86 40,89 Q48,90 47,97 Q42,104 31,104 Q21,102 24,93 Z"
				fill="#8b5a2b"
				stroke="#5c3a18"
				stroke-width="2.2"
				stroke-linejoin="round"
			/>
			<ellipse cx="32" cy="94" rx="3.2" ry="1.8" fill="#b07a48" />
			<ellipse
				cx="54"
				cy="58"
				rx="6"
				ry="5"
				transform="rotate(-15 54 58)"
				fill="#8b5a2b"
				stroke="#5c3a18"
				stroke-width="2"
			/>
			<circle cx="38" cy="70" r="3.2" fill="#8b5a2b" />
			<circle cx="58" cy="78" r="2.6" fill="#8b5a2b" />
			<ellipse cx="42" cy="80" rx="4.5" ry="3.2" fill="#8b5a2b" />
			<circle cx="60" cy="48" r="2.4" fill="#8b5a2b" />
			<path d="M57,62 V69" stroke="#8b5a2b" stroke-width="3" stroke-linecap="round" />
		</g>

		<!-- right boot -->
		<g transform="translate(10 0)">
			<path
				d="M54,36 Q54,34 56,34 H76 Q78,34 78,36 V88 H87 Q100,89 100,98 Q100,107 89,107 H61 Q54,107 54,100 Z"
				fill="#ffd44d"
			/>
			<rect x="54" y="40" width="24" height="7" fill="#f0ad22" stroke="#6b4420" stroke-width="2" />
			<ellipse
				cx="66"
				cy="36"
				rx="11"
				ry="4.5"
				fill="#7a4a1a"
				stroke="#6b4420"
				stroke-width="2.5"
			/>
			<path
				d="M73,54 V72"
				stroke="#ffffff"
				stroke-width="2.5"
				stroke-linecap="round"
				opacity="0.4"
			/>
			<path
				d="M54,36 Q54,34 56,34 H76 Q78,34 78,36 V88 H87 Q100,89 100,98 Q100,107 89,107 H61 Q54,107 54,100 Z"
				fill="none"
				stroke="#6b4420"
				stroke-width="3"
				stroke-linejoin="round"
			/>
			<!-- mud splatters -->
			<path
				d="M96,93 Q90,86 80,89 Q72,90 73,97 Q78,104 89,104 Q99,102 96,93 Z"
				fill="#8b5a2b"
				stroke="#5c3a18"
				stroke-width="2.2"
				stroke-linejoin="round"
			/>
			<ellipse cx="88" cy="94" rx="3.2" ry="1.8" fill="#b07a48" />
			<ellipse
				cx="66"
				cy="58"
				rx="6"
				ry="5"
				transform="rotate(15 66 58)"
				fill="#8b5a2b"
				stroke="#5c3a18"
				stroke-width="2"
			/>
			<circle cx="82" cy="70" r="3.2" fill="#8b5a2b" />
			<circle cx="62" cy="78" r="2.6" fill="#8b5a2b" />
			<ellipse cx="78" cy="80" rx="4.5" ry="3.2" fill="#8b5a2b" />
			<circle cx="60" cy="48" r="2.4" fill="#8b5a2b" />
			<path d="M63,62 V69" stroke="#8b5a2b" stroke-width="3" stroke-linecap="round" />
		</g>

		<!-- mud in front of the boots -->
		<ellipse cx="60" cy="105" rx="42" ry="6" fill="#8b5a2e" stroke="#5c3a18" stroke-width="2" />
		<path
			d="M30,106 Q40,109 52,108 M70,107 Q80,108 90,106"
			fill="none"
			stroke="#b07a48"
			stroke-width="2.2"
			stroke-linecap="round"
		/>

		<!-- mud splashes -->
		<path
			d="M12,78 Q17,84 12,88 Q7,84 12,78 Z"
			fill="#9a683a"
			stroke="#6e4824"
			stroke-width="2"
			stroke-linejoin="round"
		/>
		<path
			d="M108,76 Q113,82 108,86 Q103,82 108,76 Z"
			fill="#9a683a"
			stroke="#6e4824"
			stroke-width="2"
			stroke-linejoin="round"
		/>
		<circle cx="19" cy="70" r="2.2" fill="#9a683a" />
		<circle cx="101" cy="68" r="2.2" fill="#9a683a" />
		<circle cx="60" cy="92" r="2" fill="#9a683a" />

		<!-- grass in the corners -->
		<path
			d="M5,112 Q7,104 11,100 M9,114 Q11,106 14,102 M115,112 Q113,104 109,100 M111,114 Q109,106 106,102"
			fill="none"
			stroke="#4f9a55"
			stroke-width="3"
			stroke-linecap="round"
		/>
	{/if}
</svg>
