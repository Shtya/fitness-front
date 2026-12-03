'use client';

import { useEffect, useState } from 'react';
import { cutoutUrl } from '../wardrobe/cutout.js';
import { ItemImage } from './primitives.jsx';

/** A piece's photo with its background removed (the normal photo while it is made / if it cannot be). */
export default function CutoutImage({ item, colorBlind }) {
	const [url, setUrl] = useState(null);
	useEffect(() => {
		let alive = true;
		setUrl(null);
		cutoutUrl(item).then(value => alive && setUrl(value || 'none'));
		return () => {
			alive = false;
		};
	}, [item]);
	if (url && url !== 'none') return <img className="wa-of-cutout" src={url} alt="" draggable={false} />;
	return <ItemImage item={item} size="medium" colorBlind={colorBlind} className={url === 'none' ? 'is-plain' : 'is-loading'} />;
}
