// using node:assert/strict would make sense
// TODO: check runtime support

/**
 * Create an array of histogram buckets with equal spacing.
 * @param start The first value in the array
 * @param width The spacing between the elements
 * @param count The number of buckets
 * @returns An array of histogram buckets
 *
 * @remarks
 * The returned array's length is one less than `count`, due to the implied +Inf bucket
 */
export function linearBuckets(start: number, width: number, count: number) {
	// assert(count >= 1, "Linear buckets needs a positive count");
	if (count < 1) {
		throw new Error("Linear buckets needs a positive count");
	}

	return Array.from({ length: count - 1  }, (_, i) => start + i * width);
}

/**
 * Create an array of histogram buckets that grow exponentially.
 * @param start The first value in the array
 * @param factor The exponential factor
 * @param count The number of items in array
 * @returns An array of histogram buckets
 *
 * @remarks
 * The returned array's length is one less than `count`, due to the implied +Inf bucket
 */
export function exponentialBuckets(
	start: number,
	factor: number,
	count: number,
) {
	// assert(start > 0, "Exponential buckets needs a positive start");
	// assert(count >= 1, "Exponential buckets needs a positive count");
	// assert(factor > 1, "Exponential buckets needs a factor greater than 1");
	if (start <= 0) {
		throw new Error("Exponential buckets needs a positive start");
	}
	if (count < 1) {
		throw new Error("Exponential buckets needs a positive count");
	}
	if (factor <= 1) {
		throw new Error("Exponential buckets needs a factor greater than 1");
	}
	return Array.from({ length: count - 1 }, (_, i) => start * factor ** i);
}
