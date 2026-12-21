<script lang="ts">
	import type { BinId, RecycleItem } from '#lib/recycle-sort.js';
	let { item, dropBin = null }: { item: RecycleItem; dropBin?: BinId | null } = $props();
</script>

<div class="recycle-art-wrap" aria-hidden="true">
	<div
		class="recycle-item"
		class:dropping={dropBin !== null}
		style={dropBin === 'paper'
			? '--tx:-4.2rem'
			: dropBin === 'plastic'
				? '--tx:0'
				: dropBin === 'trash'
					? '--tx:4.2rem'
					: '--tx:0'}
	>
		{#if item === 'newspaper'}
			<svg class="idle-bob" viewBox="0 0 40 40">
				<defs>
					<clipPath id="ra-np-pic">
						<rect x="9" y="15.6" width="11" height="8.6" rx="1.2" />
					</clipPath>
				</defs>
				<rect
					x="7.2"
					y="5.6"
					width="26"
					height="29"
					rx="2.2"
					transform="rotate(4.5 20 20)"
					fill="#e6d6b4"
					stroke="#7b6343"
					stroke-width="1.4"
				/>
				<g transform="rotate(-4 20 20)" stroke-linejoin="round" stroke-linecap="round">
					<rect
						x="6"
						y="6"
						width="28"
						height="28.5"
						rx="2.2"
						fill="#fcf7e9"
						stroke="#7b6343"
						stroke-width="1.5"
					/>
					<path d="M20 7.4 V33.2" stroke="#e2d4b2" stroke-width="0.9" fill="none" />
					<rect x="8.8" y="8.6" width="22.4" height="2.6" rx="1.3" fill="#d9644a" />
					<rect x="8.8" y="12.3" width="14" height="1.6" rx="0.8" fill="#4c4038" />
					<rect x="9" y="15.6" width="11" height="8.6" rx="1.2" fill="#bfe4f3" />
					<g clip-path="url(#ra-np-pic)">
						<circle cx="12.2" cy="18.4" r="1.5" fill="#f6c453" />
						<path
							d="M8.5 24.4 Q11.6 19.8 14.6 22.4 Q16.8 20.4 20.5 23.8 V25 H8.5 Z"
							fill="#7fbf8a"
						/>
						<path d="M8.5 24.6 Q13 22.8 17 24.2 T20.5 24 V25 H8.5 Z" fill="#5da573" />
					</g>
					<rect
						x="9"
						y="15.6"
						width="11"
						height="8.6"
						rx="1.2"
						fill="none"
						stroke="#7b6343"
						stroke-width="1.1"
					/>
					<path
						d="M21.8 17 H31 M21.8 19.6 H31 M21.8 22.2 H27.5"
						stroke="#8a7a64"
						stroke-width="1.25"
						fill="none"
					/>
					<path
						d="M9 26.8 H31 M9 29.2 H31 M9 31.6 H26.5"
						stroke="#8a7a64"
						stroke-width="1.25"
						fill="none"
					/>
				</g>
			</svg>
		{:else if item === 'cardboard'}
			<svg class="idle-bob" viewBox="0 0 40 40">
				<g stroke-linejoin="round" stroke-linecap="round">
					<path
						d="M11 14.6 L13.2 5.4 Q13.6 4.2 14.8 4.4 H25.4 Q26.6 4.2 27 5.4 L29 14.6 Z"
						fill="#e8b779"
						stroke="#6b4222"
						stroke-width="1.5"
					/>
					<path
						d="M15.6 7.7 Q16.8 6.8 18 7.7 T20.4 7.7 T22.8 7.7 T25 7.7"
						stroke="#b27c45"
						stroke-width="0.95"
						fill="none"
					/>
					<path
						d="M8.6 19.5 L11 14.6 H29 L31.4 19.5 Z"
						fill="#96643a"
						stroke="#6b4222"
						stroke-width="1.5"
					/>
					<path
						d="M8.6 19.5 L11 14.6 L4.6 10.2 L1.6 15.4 Z"
						fill="#e2ac6b"
						stroke="#6b4222"
						stroke-width="1.5"
					/>
					<path
						d="M31.4 19.5 L29 14.6 L35.4 10.2 L38.4 15.4 Z"
						fill="#e2ac6b"
						stroke="#6b4222"
						stroke-width="1.5"
					/>
					<path
						d="M8.6 19.5 H31.4 L30.1 35 Q30 36.4 28.6 36.4 H11.4 Q10 36.4 9.9 35 Z"
						fill="#d99c5c"
						stroke="#6b4222"
						stroke-width="1.5"
					/>
					<path
						d="M31.1 20.2 L29.9 34.8 Q29.8 35.8 28.7 35.8 H27.4 L28.6 20.2 Z"
						fill="#c2854b"
						opacity="0.7"
					/>
					<path
						d="M11.5 22 Q11 28 11.8 33.4"
						stroke="#f0c793"
						stroke-width="1.5"
						fill="none"
						opacity="0.8"
					/>
					<path
						d="M8.6 19.5 H31.4 L30.2 24.6 Q29.9 25.8 28.6 25.8 H11.4 Q10.1 25.8 9.8 24.6 Z"
						fill="#e6b578"
						stroke="#6b4222"
						stroke-width="1.5"
					/>
					<path
						d="M18.2 19.5 H21.8 V34.8 Q20 35.7 18.2 34.8 Z"
						fill="#f5e6bd"
						stroke="#9c7b48"
						stroke-width="1.1"
					/>
					<path d="M19.4 21 V33.2" stroke="#ffffff" stroke-width="0.9" opacity="0.6" fill="none" />
					<path
						d="M13.4 29 L15.2 27.5 M25.6 32.4 L27.3 30.8 M24.6 28 L26.2 26.6"
						stroke="#b98248"
						stroke-width="0.95"
						fill="none"
						opacity="0.75"
					/>
				</g>
			</svg>
		{:else if item === 'bottle'}
			<svg class="idle-bob" viewBox="0 0 40 40">
				<defs>
					<clipPath id="ra-bt-clip">
						<path
							d="M15.6 10.6 Q10 12 10 16.8 V32.6 Q10 36.4 13.8 36.4 H26.2 Q30 36.4 30 32.6 V16.8 Q30 12 24.4 10.6 Z"
						/>
					</clipPath>
				</defs>
				<g stroke-linejoin="round" stroke-linecap="round">
					<rect
						x="14.6"
						y="2.8"
						width="10.8"
						height="4.8"
						rx="1.6"
						fill="#3f8fd0"
						stroke="#234f7d"
						stroke-width="1.5"
					/>
					<path
						d="M17.6 3.7 V6.8 M20 3.7 V6.8 M22.4 3.7 V6.8"
						stroke="#7db9ea"
						stroke-width="1.1"
						fill="none"
					/>
					<path
						d="M16.6 7.2 H23.4 V11.4 H16.6 Z"
						fill="#c9ecfa"
						stroke="#2a5f86"
						stroke-width="1.4"
					/>
					<path
						d="M15.6 10.6 Q10 12 10 16.8 V32.6 Q10 36.4 13.8 36.4 H26.2 Q30 36.4 30 32.6 V16.8 Q30 12 24.4 10.6 Z"
						fill="#d6f0fb"
					/>
					<g clip-path="url(#ra-bt-clip)">
						<path d="M9 21 Q13 19.2 16.5 21 T23.5 21 T31 21 V37 H9 Z" fill="#7cc8ec" />
						<path
							d="M14.2 23.6 Q15.4 23.2 16.6 23.6 M25 23.7 Q26.2 23.3 27.4 23.7"
							stroke="#c3e9f9"
							stroke-width="1.1"
							fill="none"
						/>
						<rect
							x="9.2"
							y="25.4"
							width="21.6"
							height="5.6"
							fill="#fff6dd"
							stroke="#2a5f86"
							stroke-width="1.2"
						/>
						<path d="M20 26.8 Q22.6 28.9 20 30.2 Q17.4 28.9 20 26.8 Z" fill="#4fa8dc" />
						<path
							d="M14.2 28.2 H16.6 M23.4 28.2 H25.8"
							stroke="#e2b55a"
							stroke-width="1.1"
							fill="none"
						/>
					</g>
					<path
						d="M15.6 10.6 Q10 12 10 16.8 V32.6 Q10 36.4 13.8 36.4 H26.2 Q30 36.4 30 32.6 V16.8 Q30 12 24.4 10.6 Z"
						fill="none"
						stroke="#2a5f86"
						stroke-width="1.5"
					/>
					<path
						d="M13.2 14.6 Q12.5 17.6 12.6 21.4"
						stroke="#ffffff"
						stroke-width="1.6"
						opacity="0.85"
						fill="none"
					/>
					<path
						d="M13.4 32.6 Q13.1 33.8 14 34.8"
						stroke="#ffffff"
						stroke-width="1.3"
						opacity="0.7"
						fill="none"
					/>
					<path
						d="M16.4 33.9 Q20 35.1 23.6 33.9"
						stroke="#4f9cc4"
						stroke-width="1.1"
						opacity="0.75"
						fill="none"
					/>
				</g>
			</svg>
		{:else if item === 'cup'}
			<svg class="idle-bob" viewBox="0 0 40 40">
				<defs>
					<clipPath id="ra-cp-clip">
						<path d="M6.8 16.8 H33.2 L30 34.9 Q29.7 36.5 28 36.5 H12 Q10.3 36.5 10 34.9 Z" />
					</clipPath>
				</defs>
				<g stroke-linejoin="round" stroke-linecap="round">
					<path
						d="M6.8 16.8 H33.2 L30 34.9 Q29.7 36.5 28 36.5 H12 Q10.3 36.5 10 34.9 Z"
						fill="#e9f6fc"
					/>
					<g clip-path="url(#ra-cp-clip)">
						<path d="M8 23 Q12 21.2 16 23 T24 23 T33 23 V38 H8 Z" fill="#ffb347" />
						<path
							d="M8 23 Q12 21.2 16 23 T24 23 T33 23"
							stroke="#ffd28a"
							stroke-width="1.2"
							fill="none"
						/>
						<circle cx="14.2" cy="29" r="1.3" fill="#ffe0ab" />
						<circle cx="24.6" cy="26.8" r="1" fill="#ffe0ab" />
						<circle cx="21.4" cy="32" r="0.8" fill="#ffe0ab" />
						<path
							d="M11.2 19.6 L13.8 33.8"
							stroke="#ffffff"
							stroke-width="1.7"
							opacity="0.8"
							fill="none"
						/>
						<path
							d="M29.6 21 L28.4 27.5"
							stroke="#ffffff"
							stroke-width="1.1"
							opacity="0.55"
							fill="none"
						/>
					</g>
					<path
						d="M6.8 16.8 H33.2 L30 34.9 Q29.7 36.5 28 36.5 H12 Q10.3 36.5 10 34.9 Z"
						fill="none"
						stroke="#356b86"
						stroke-width="1.5"
					/>
					<path
						d="M9.2 13.4 Q10.8 6 20 6 Q29.2 6 30.8 13.4 Z"
						fill="#e2f4fc"
						stroke="#356b86"
						stroke-width="1.5"
					/>
					<path d="M13 10.6 Q15.6 8.2 19.2 7.8" stroke="#ffffff" stroke-width="1.3" fill="none" />
					<path d="M21.2 14 L29.4 3.2" stroke="#9c4a5e" stroke-width="3.8" fill="none" />
					<path d="M21.2 14 L29.4 3.2" stroke="#f48fa0" stroke-width="2.2" fill="none" />
					<path
						d="M24 8.5 L25.8 9.8 M25.4 6.6 L27.2 8 M26.8 4.8 L28.6 6.2"
						stroke="#ffd7de"
						stroke-width="0.8"
						fill="none"
					/>
					<rect
						x="5.6"
						y="12.8"
						width="28.8"
						height="4"
						rx="2"
						fill="#f6fcff"
						stroke="#356b86"
						stroke-width="1.5"
					/>
					<path
						d="M10.4 14.8 H16.6"
						stroke="#ffffff"
						stroke-width="1.1"
						opacity="0.9"
						fill="none"
					/>
				</g>
			</svg>
		{:else if item === 'banana'}
			<svg class="idle-bob" viewBox="0 0 40 40">
				<g transform="rotate(-5 20 20)" stroke-linejoin="round" stroke-linecap="round">
					<rect
						x="16.6"
						y="6.8"
						width="6.8"
						height="16.4"
						rx="3.3"
						fill="#fdf4cf"
						stroke="#6b5a2e"
						stroke-width="1.4"
					/>
					<path
						d="M18.4 10.6 V18.4"
						stroke="#ffffff"
						stroke-width="1.2"
						opacity="0.8"
						fill="none"
					/>
					<path
						d="M18.8 7 L19 4.9 Q20 3.8 21 4.9 L21.2 7 Z"
						fill="#96602e"
						stroke="#4f3018"
						stroke-width="1.2"
					/>
					<path
						d="M17 18.6 Q10.6 18.8 6.2 24.4 Q5.2 27.9 7.8 31.8 Q12.4 29.2 15.6 25.8 Q18.7 22.7 19.4 20 Z"
						fill="#f7cf4e"
						stroke="#5c4717"
						stroke-width="1.5"
					/>
					<path
						d="M16.2 21.8 Q10.8 23.8 8.4 28.8"
						stroke="#fbe9a6"
						stroke-width="1.7"
						fill="none"
					/>
					<path
						d="M23 18.6 Q29.4 18.8 33.8 24.4 Q34.8 27.9 32.2 31.8 Q27.6 29.2 24.4 25.8 Q21.3 22.7 20.6 20 Z"
						fill="#f7cf4e"
						stroke="#5c4717"
						stroke-width="1.5"
					/>
					<path
						d="M23.8 21.8 Q29.2 23.8 31.6 28.8"
						stroke="#fbe9a6"
						stroke-width="1.7"
						fill="none"
					/>
					<path
						d="M16.8 19.4 Q20 20.8 23.2 19.4 Q25.4 24.4 24.4 30.4 Q23.4 34.6 20 37.4 Q16.6 34.6 15.6 30.4 Q14.6 24.4 16.8 19.4 Z"
						fill="#f8d35a"
						stroke="#5c4717"
						stroke-width="1.5"
					/>
					<path d="M20 22.6 V35" stroke="#d9a92e" stroke-width="1.1" fill="none" />
					<path d="M18 22.6 Q17.6 28 18.7 32.4" stroke="#fceaa4" stroke-width="1.2" fill="none" />
					<g fill="#c9962f">
						<ellipse cx="10.2" cy="23.2" rx="0.55" ry="0.4" />
						<ellipse cx="30.4" cy="24.4" rx="0.55" ry="0.4" />
						<ellipse cx="21.4" cy="28.4" rx="0.5" ry="0.38" />
					</g>
				</g>
			</svg>
		{:else}
			<svg class="idle-bob" viewBox="0 0 40 40">
				<g transform="rotate(-6 20 20)" stroke-linejoin="round" stroke-linecap="round">
					<path
						d="M10.5 12.6 L3.6 10.2 L6.4 13.9 L3.2 17.1 L6.2 20.4 L3.2 24 L6.4 27.1 L3.8 30.2 L10.5 28.2 Z"
						fill="#d94b52"
						stroke="#7a2f33"
						stroke-width="1.5"
					/>
					<path
						d="M9.2 16.4 L5.6 14.1 M9.2 21 L5.4 20.4 M9.2 25.4 L5.6 26.8"
						stroke="#9c353c"
						stroke-width="1"
						fill="none"
					/>
					<path
						d="M29.5 12.6 L36.4 10.2 L33.6 13.9 L36.8 17.1 L33.8 20.4 L36.8 24 L33.6 27.1 L36.2 30.2 L29.5 28.2 Z"
						fill="#d94b52"
						stroke="#7a2f33"
						stroke-width="1.5"
					/>
					<path
						d="M30.8 16.4 L34.4 14.1 M30.8 21 L34.6 20.4 M30.8 25.4 L34.4 26.8"
						stroke="#9c353c"
						stroke-width="1"
						fill="none"
					/>
					<rect
						x="8.6"
						y="9.6"
						width="22.8"
						height="21"
						rx="4"
						fill="#ef5f5f"
						stroke="#7a2f33"
						stroke-width="1.5"
					/>
					<path
						d="M10.6 27.4 Q20 30.2 29.4 27.4"
						stroke="#c93f47"
						stroke-width="1.6"
						fill="none"
						opacity="0.85"
					/>
					<path
						d="M12.6 13.4 Q12 20 12.8 26.2"
						stroke="#ffffff"
						stroke-width="1.7"
						fill="none"
						opacity="0.38"
					/>
					<path
						d="M26.4 11.8 L29.2 14.8 M27 26.2 L29.6 28.6"
						stroke="#b8353e"
						stroke-width="1.1"
						fill="none"
						opacity="0.8"
					/>
					<path
						d="M8.8 17.2 Q14.4 15.6 20 17.2 T31.2 17.2 V22.8 Q25.6 24.4 20 22.8 T8.8 22.8 Z"
						fill="#ffe08a"
						stroke="#b5762a"
						stroke-width="1.1"
					/>
					<path
						d="M20 18.1 L20.7 19.8 L22.4 20 L21.1 21.1 L21.5 22.7 L20 21.9 L18.5 22.7 L18.9 21.1 L17.6 20 L19.3 19.8 Z"
						fill="#fff7e0"
						stroke="#b5762a"
						stroke-width="0.9"
					/>
				</g>
			</svg>
		{/if}
	</div>
	<div class="recycle-bins">
		<div class="bin paper" class:target={dropBin === 'paper'}>
			<span class="lid"></span>
			<span class="label">
				<svg viewBox="0 0 40 40">
					<rect
						x="13.6"
						y="7.6"
						width="16.6"
						height="21.6"
						rx="2"
						transform="rotate(9 22 18.4)"
						fill="#ffffff"
						opacity="0.55"
					/>
					<g transform="rotate(-6 20 20)">
						<path
							d="M11.4 8.2 Q11.4 7 12.6 7 H23.2 L28.6 12.4 V30.8 Q28.6 32 27.4 32 H12.6 Q11.4 32 11.4 30.8 Z"
							fill="#ffffff"
						/>
						<path d="M23.2 7 L28.6 12.4 H24.8 Q23.2 12.4 23.2 10.8 Z" fill="#b9d8f0" />
						<path
							d="M14.8 16.6 H25.2 M14.8 20.6 H25.2 M14.8 24.6 H25.2 M14.8 28.6 H21.2"
							stroke="#3d7cba"
							stroke-width="1.9"
							stroke-linecap="round"
							fill="none"
						/>
					</g>
				</svg>
			</span>
		</div>
		<div class="bin plastic" class:target={dropBin === 'plastic'}>
			<span class="lid"></span>
			<span class="label">
				<svg viewBox="0 0 40 40">
					<g transform="rotate(14 20 20)">
						<rect x="15.6" y="2.6" width="8.8" height="4.2" rx="1.4" fill="#ffffff" />
						<rect x="16.8" y="6.2" width="6.4" height="3.8" fill="#ffffff" />
						<path
							d="M16.8 9.6 Q11.2 10.8 11.2 15.4 V31 Q11.2 36.4 15.6 36.4 H24.4 Q28.8 36.4 28.8 31 V15.4 Q28.8 10.8 23.2 9.6 Z"
							fill="#ffffff"
						/>
						<rect x="11.2" y="18.4" width="17.6" height="6.6" fill="#e3a52f" />
						<path d="M20 19.9 Q22.7 22.3 20 24.2 Q17.3 22.3 20 19.9 Z" fill="#ffffff" />
					</g>
				</svg>
			</span>
		</div>
		<div class="bin trash" class:target={dropBin === 'trash'}>
			<span class="lid"></span>
			<span class="label">
				<svg viewBox="0 0 40 40">
					<rect x="16.4" y="5.4" width="7.2" height="3.2" rx="1.6" fill="#ffffff" />
					<rect x="8.6" y="8.4" width="22.8" height="4.2" rx="2.1" fill="#ffffff" />
					<path
						d="M10.8 14.4 H29.2 L27.3 32.6 Q27.1 35.2 24.4 35.2 H15.6 Q12.9 35.2 12.7 32.6 Z"
						fill="#ffffff"
					/>
					<path
						d="M16 19 V30.4 M20 19 V30.4 M24 19 V30.4"
						stroke="#5a675d"
						stroke-width="2"
						stroke-linecap="round"
						fill="none"
					/>
				</svg>
			</span>
		</div>
	</div>
</div>

<style>
	.recycle-art-wrap {
		position: relative;
		width: 13rem;
		height: 13.6rem;
		margin: 0.35rem auto;
	}
	.recycle-item {
		position: absolute;
		left: 50%;
		top: 0.2rem;
		width: 7rem;
		height: 7rem;
		transform: translateX(-50%);
		z-index: 3;
		transition:
			transform 0.75s cubic-bezier(0.45, 0.05, 0.2, 1),
			top 0.75s cubic-bezier(0.45, 0.05, 0.2, 1),
			opacity 0.35s ease 0.45s;
	}
	.recycle-item svg {
		width: 100%;
		height: 100%;
		display: block;
		filter: drop-shadow(0 3px 3px rgba(48, 36, 24, 0.18));
	}
	.recycle-item.dropping {
		top: 7.9rem;
		transform: translateX(calc(-50% + var(--tx))) scale(0.45) rotate(20deg);
		opacity: 0.15;
	}
	.recycle-bins {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0.15rem;
		display: flex;
		justify-content: center;
		gap: 0.45rem;
	}
	.recycle-bins::before {
		content: '';
		position: absolute;
		left: 5%;
		right: 5%;
		bottom: -0.28rem;
		height: 0.7rem;
		border-radius: 50%;
		background: radial-gradient(ellipse at center, rgba(70, 50, 30, 0.22), transparent 72%);
		z-index: 0;
	}
	.bin {
		position: relative;
		z-index: 1;
		width: 3.75rem;
		height: 4.15rem;
		border-radius: 0.45rem 0.45rem 0.75rem 0.75rem;
		display: grid;
		place-items: center;
		border: 0.17rem solid var(--edge);
		background: linear-gradient(180deg, var(--top), var(--bottom));
		box-shadow:
			inset 0 0.55rem 0.5rem -0.35rem rgba(255, 255, 255, 0.5),
			inset 0 -0.6rem 0.6rem -0.35rem rgba(0, 0, 0, 0.24),
			0 0.28rem 0.35rem rgba(48, 36, 24, 0.18);
		transition:
			transform 0.35s ease,
			filter 0.35s ease;
	}
	.bin::before {
		content: '';
		position: absolute;
		z-index: 0;
		top: -0.08rem;
		left: 13%;
		right: 13%;
		height: 0.28rem;
		border-radius: 0.15rem;
		background: rgba(25, 20, 15, 0.35);
	}
	.bin .lid {
		position: absolute;
		z-index: 2;
		top: -0.44rem;
		left: -0.2rem;
		right: -0.2rem;
		height: 0.64rem;
		border-radius: 0.34rem;
		background: var(--lid);
		border: 0.15rem solid var(--edge);
		box-shadow: inset 0 0.12rem 0 rgba(255, 255, 255, 0.65);
		transform-origin: left center;
		transition: transform 0.35s ease;
	}
	.bin .label {
		position: relative;
		z-index: 1;
		width: 2.4rem;
		height: 2.4rem;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: rgba(0, 0, 0, 0.15);
		box-shadow: inset 0 0 0 0.13rem rgba(255, 255, 255, 0.24);
	}
	.bin .label svg {
		width: 2rem;
		height: 2rem;
		display: block;
	}
	.bin.paper {
		--edge: #234f7d;
		--top: #5aa8ea;
		--bottom: #3579bf;
		--lid: #e8f4fd;
	}
	.bin.plastic {
		--edge: #7a5212;
		--top: #f9c851;
		--bottom: #e2a12d;
		--lid: #fff4d0;
	}
	.bin.trash {
		--edge: #2b342e;
		--top: #808e81;
		--bottom: #515d55;
		--lid: #b9c6b8;
	}
	.bin.target {
		transform: scale(1.12) translateY(-4px);
		filter: brightness(1.08);
	}
	.bin.target .lid {
		transform: rotate(-28deg);
	}

	/* Compact thumbnail context (home card + level picker). */
	:global(.recycle-thumb) .recycle-art-wrap {
		width: 100%;
		height: 100%;
		margin: 0;
	}
	:global(.recycle-thumb) .recycle-bins {
		display: none;
	}
	:global(.recycle-thumb) .recycle-item {
		left: 0;
		top: 0;
		width: 100%;
		height: 100%;
		transform: none;
	}
	:global(.recycle-thumb) .recycle-item svg {
		filter: drop-shadow(0 1px 1px rgba(48, 36, 24, 0.16));
	}

	@media (prefers-reduced-motion: reduce) {
		.recycle-item,
		.bin,
		.bin .lid {
			transition: none;
		}
	}
</style>
