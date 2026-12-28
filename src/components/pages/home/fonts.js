import { Archivo, Aref_Ruqaa, El_Messiri, Readex_Pro } from "next/font/google";

// Archivo's width axis covers both the wide headlines and the normal-width body.
export const archivo = Archivo({
	subsets: ["latin"],
	axes: ["wdth"],
	variable: "--font-archivo",
	display: "swap",
});

// Arabic on the landing page: headlines in a calligrapher's hand, with stacked letters like
// hand lettering; text, buttons and labels in a simpler face drawn from the same pen.
export const arefRuqaa = Aref_Ruqaa({
	subsets: ["arabic"],
	weight: "700",
	variable: "--font-ruqaa",
	display: "swap",
});

export const elMessiri = El_Messiri({
	subsets: ["arabic"],
	variable: "--font-messiri",
	display: "swap",
});

// The face of the client's app, for the phones that show it.
export const readex = Readex_Pro({
	subsets: ["arabic", "latin"],
	variable: "--font-readex",
	display: "swap",
	preload: false,
});
