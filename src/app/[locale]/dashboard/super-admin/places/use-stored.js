import { useCallback, useEffect, useState } from 'react';

/** A view choice remembered on this device. Starts from the default, so server and browser render the same. */
export default function useStored(key, initial) {
	const [value, setValue] = useState(initial);
	useEffect(() => {
		try {
			const saved = JSON.parse(localStorage.getItem(key));
			if (typeof saved === typeof initial) setValue(saved);
		} catch {}
		// eslint-disable-next-line react-hooks/exhaustive-deps -- read once
	}, []);
	const change = useCallback(next => {
		setValue(next);
		try {
			localStorage.setItem(key, JSON.stringify(next));
		} catch {}
	}, [key]);
	return [value, change];
}
