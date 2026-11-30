import { useEffect, useState } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

export function usePrefersReducedMotion(): boolean {
	const [reduced, setReduced] = useState(() =>
		typeof window === 'undefined' || !window.matchMedia ? false : window.matchMedia(QUERY).matches,
	);

	useEffect(() => {
		if (!window.matchMedia) {
			return undefined;
		}
		const media = window.matchMedia(QUERY);
		const onChange = () => setReduced(media.matches);
		onChange();
		// Safari < 14 only supports addListener.
		if (media.addEventListener) {
			media.addEventListener('change', onChange);
			return () => media.removeEventListener('change', onChange);
		}
		media.addListener(onChange);
		return () => media.removeListener(onChange);
	}, []);

	return reduced;
}
