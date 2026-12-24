// WCAG 2.x relative luminance and contrast ratio of two computed `rgb(...)` colors.
const CHANNEL_MAX = 255;
const LINEAR_THRESHOLD = 0.03928;
const LINEAR_DIVISOR = 12.92;
const GAMMA_OFFSET = 0.055;
const GAMMA_DIVISOR = 1.055;
const GAMMA = 2.4;
const RED_WEIGHT = 0.2126;
const GREEN_WEIGHT = 0.7152;
const BLUE_WEIGHT = 0.0722;
const FLARE = 0.05;

/** WCAG 1.4.11: minimum contrast of user interface components against adjacent colors. */
export const NON_TEXT_MIN_CONTRAST = 3;

const linear = (channel: number) => {
	const value = channel / CHANNEL_MAX;
	return value <= LINEAR_THRESHOLD ? value / LINEAR_DIVISOR : ((value + GAMMA_OFFSET) / GAMMA_DIVISOR) ** GAMMA;
};

const luminance = (rgb: string) => {
	const [red = 0, green = 0, blue = 0] = (rgb.match(/[\d.]+/g) ?? []).map(Number);
	return RED_WEIGHT * linear(red) + GREEN_WEIGHT * linear(green) + BLUE_WEIGHT * linear(blue);
};

/** Contrast ratio (1–21) of two computed colors. */
export const contrastRatio = (first: string, second: string) => {
	const [a, b] = [luminance(first), luminance(second)];
	return (Math.max(a, b) + FLARE) / (Math.min(a, b) + FLARE);
};